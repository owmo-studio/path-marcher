import {explainCompileLog} from '../ts/shader-sources';

const createShader = (resources, type, source) => {
    const {gl} = resources;
    const shader = resources.shader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    const success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
    if (success) {
        return shader;
    }

    const shaderInfoLog = explainCompileLog(source, gl.getShaderInfoLog(shader) ?? '');

    throw new Error(`createShader: ${type === gl.VERTEX_SHADER ? 'VERTEX' : 'FRAGMENT'}: ${shaderInfoLog}`);
};

export const makeFloatTexture = (resources, resolution) => {
    const {gl} = resources;
    const t = resources.texture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, resolution.width, resolution.height, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return t;
};

export const makeFrameBuffer = (resources, textures) => {
    const {gl} = resources;
    const frameBuffer = resources.framebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer);
    textures.forEach((texture, i) => {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return frameBuffer;
};

export const makeProgram = (resources, vert, frag, attribs, unis, attachments, frameBuffer = null) => {
    const {gl} = resources;

    const vertexShader = createShader(resources, gl.VERTEX_SHADER, vert);
    const fragmentShader = createShader(resources, gl.FRAGMENT_SHADER, frag);

    const program = resources.program();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    const success = gl.getProgramParameter(program, gl.LINK_STATUS);
    if (!success) {
        const programInfoLog = gl.getProgramInfoLog(program);

        throw new Error(`createProgram: ${programInfoLog}`);
    }

    const useProgram = _ => gl.useProgram(program);
    useProgram();

    const attributes = {};
    attribs.forEach(a => {
        attributes[a] = gl.getAttribLocation(program, a);
    });

    const uniforms = {};
    unis.forEach(u => {
        uniforms[u] = gl.getUniformLocation(program, u);
    });

    const vertexArray = resources.vertexArray();
    gl.bindVertexArray(vertexArray);

    const vertexBuffer = resources.buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 1, 0, -1, -1, 0, 1, -1, 0, 1, 1, 0]), gl.STATIC_DRAW);

    gl.enableVertexAttribArray(attributes.aPosition);
    gl.vertexAttribPointer(attributes.aPosition, 3, gl.FLOAT, false, 0, 0);

    const texcoordBuffer = resources.buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, texcoordBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 1, 0, 0, 1, 0, 1, 1]), gl.STATIC_DRAW);
    if (attributes.aTexcoord >= 0) {
        gl.enableVertexAttribArray(attributes.aTexcoord);
        gl.vertexAttribPointer(attributes.aTexcoord, 2, gl.FLOAT, false, 0, 0);
    }

    const indexBuffer = resources.buffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);

    const prep = _ => {
        useProgram();
        gl.bindVertexArray(vertexArray);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer);
        if (frameBuffer) gl.drawBuffers(attachments ?? [gl.NONE]);
    };

    const draw = ({resolution, x = 0, y = 0}) => {
        gl.viewport(x, y, resolution.width, resolution.height);
        gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    };

    const post = _ => {
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    post();

    return {
        ...attributes,
        ...uniforms,
        prep,
        draw,
        post,
    };
};

export function makeTileHistory(resources, resolution) {
    let input = makeFloatTexture(resources, resolution);
    let output = makeFloatTexture(resources, resolution);
    return {
        get input() { return input; },
        get output() { return output; },
        swap() {
            const previous = input;
            input = output;
            output = previous;
        },
    };
}
