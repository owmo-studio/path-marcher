import {GLResources} from './gl-resources.js';
import {explainOldGLSL} from './old-names.js';
import {explainCompileLog} from './shader-sources.js';

export interface Size {
    width: number;
    height: number;
}

/** A viewport rectangle in pixels. x and y default to 0. */
export interface Region {
    resolution: Size;
    x?: number;
    y?: number;
}

/** A full-screen quad program. Each requested uniform is a property holding its location. */
export type Program<U extends string> = {
    /** Bind the program, its quad and its framebuffer. */
    prep(): void;
    /** Draw the quad into a viewport region. */
    draw(region: Region): void;
    /** For a vertex shader that reads aBlock: replace the blocks, four numbers each. */
    setBlocks(blocks: Float32Array): void;
    /** Draw some of the blocks into a viewport region. */
    drawBlocks(region: Region, first: number, count: number): void;
    /** Draw the blocks as the corners of one triangle. */
    drawTriangle(region: Region): void;
    /** Unbind the quad and framebuffer. */
    post(): void;
} & {readonly [name in U]: WebGLUniformLocation | null};

function createShader(resources: GLResources, type: number, source: string) {
    const {gl} = resources;
    const shader = resources.shader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    const log = gl.getShaderInfoLog(shader) ?? '';
    throw new Error([`createShader: ${type === gl.VERTEX_SHADER ? 'VERTEX' : 'FRAGMENT'}: ${explainCompileLog(source, log)}`, ...explainOldGLSL(source, log)].join('\n'));
}

export function makeFloatTexture(resources: GLResources, resolution: Size) {
    const {gl} = resources;
    const texture = resources.texture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, resolution.width, resolution.height, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return texture;
}

/**
 * Whether this GPU can write a number of float images at once. Its own limits aren't enough to tell: iPhones and
 * iPads allow eight images, but only 64 bytes a pixel in total, which is four of these.
 */
export function canWriteImages(gl: WebGL2RenderingContext, count: number) {
    if (count > Math.min(gl.getParameter(gl.MAX_DRAW_BUFFERS), gl.getParameter(gl.MAX_COLOR_ATTACHMENTS))) return false;
    const resources = new GLResources(gl);
    try {
        gl.bindFramebuffer(gl.FRAMEBUFFER, makeFrameBuffer(resources, Array.from({length: count}, () => makeFloatTexture(resources, {width: 1, height: 1}))));
        return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    } finally {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        resources.dispose();
    }
}

/** A framebuffer with each texture attached to consecutive color attachments. */
export function makeFrameBuffer(resources: GLResources, textures: WebGLTexture[]) {
    const {gl} = resources;
    const frameBuffer = resources.framebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer);
    textures.forEach((texture, i) => {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return frameBuffer;
}

/**
 * Compile and link a full-screen quad program. The vertex shader reads aPosition and,
 * when it declares it, aTexcoord. A null framebuffer draws to the canvas.
 */
export function makeProgram<const U extends string>(
    resources: GLResources,
    vert: string,
    frag: string,
    uniformNames: readonly U[],
    attachments?: number[],
    frameBuffer: WebGLFramebuffer | null = null,
): Program<U> {
    const {gl} = resources;
    const vertexShader = createShader(resources, gl.VERTEX_SHADER, vert);
    const fragmentShader = createShader(resources, gl.FRAGMENT_SHADER, frag);

    const program = resources.program();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(`createProgram: ${gl.getProgramInfoLog(program)}`);
    }
    gl.useProgram(program);

    const block = gl.getAttribLocation(program, 'aBlock');
    const position = gl.getAttribLocation(program, 'aPosition');
    const texcoord = gl.getAttribLocation(program, 'aTexcoord');
    const uniforms = {} as Record<U, WebGLUniformLocation | null>;
    for (const name of uniformNames) uniforms[name] = gl.getUniformLocation(program, name);

    const vertexArray = resources.vertexArray();
    gl.bindVertexArray(vertexArray);

    const vertexBuffer = resources.buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    if (block >= 0) {
        gl.enableVertexAttribArray(block);
        gl.vertexAttribPointer(block, 4, gl.FLOAT, false, 0, 0);
    } else {
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 1, 0, -1, -1, 0, 1, -1, 0, 1, 1, 0]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 0, 0);
    }

    const texcoordBuffer = resources.buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, texcoordBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 1, 0, 0, 1, 0, 1, 1]), gl.STATIC_DRAW);
    if (texcoord >= 0) {
        gl.enableVertexAttribArray(texcoord);
        gl.vertexAttribPointer(texcoord, 2, gl.FLOAT, false, 0, 0);
    }

    const indexBuffer = resources.buffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);

    const post = () => {
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    post();

    return {
        ...uniforms,
        prep() {
            gl.useProgram(program);
            gl.bindVertexArray(vertexArray);
            gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer);
            if (frameBuffer) gl.drawBuffers(attachments ?? [gl.NONE]);
        },
        draw({resolution, x = 0, y = 0}: Region) {
            gl.viewport(x, y, resolution.width, resolution.height);
            gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
        },
        setBlocks(blocks: Float32Array) {
            gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, blocks, gl.DYNAMIC_DRAW);
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
        },
        drawBlocks({resolution, x = 0, y = 0}: Region, first: number, count: number) {
            gl.viewport(x, y, resolution.width, resolution.height);
            gl.drawArrays(gl.POINTS, first, count);
        },
        drawTriangle({resolution, x = 0, y = 0}: Region) {
            gl.viewport(x, y, resolution.width, resolution.height);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        post,
    } as Program<U>;
}

/** Two float textures that alternate as the input and output of tile accumulation. */
export function makeTileHistory(resources: GLResources, resolution: Size) {
    let input = makeFloatTexture(resources, resolution);
    let output = makeFloatTexture(resources, resolution);
    return {
        get input() { return input; },
        get output() { return output; },
        swap() {
            [input, output] = [output, input];
        },
    };
}
