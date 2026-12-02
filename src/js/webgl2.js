const createShader = (gl, type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    const success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
    if (success) {
        return shader;
    }

    const shaderInfoLog = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);

    throw new Error(`createShader: ${type === gl.VERTEX_SHADER ? 'VERTEX' : 'FRAGMENT'}: ${shaderInfoLog}`);
};

export const makeFloatTexture = (gl, resolution) => {
    const t = gl.createTexture();
    if (!t) throw new Error('Could not create a float texture');
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, resolution.width, resolution.height, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return t;
};

export const makeFrameBuffer = (gl, textures) => {
    const frameBuffer = gl.createFramebuffer();
    if (!frameBuffer) throw new Error('Could not create a framebuffer');
    gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer);
    textures.forEach((texture, i) => {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return frameBuffer;
};

export const makeProgram = (gl, vert, frag, attribs, unis, attachments, fb = null) => {
    const frameBuffer = fb;

    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vert);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, frag);

    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    const success = gl.getProgramParameter(program, gl.LINK_STATUS);
    if (!success) {
        const programInfoLog = gl.getProgramInfoLog(program);

        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
        gl.deleteProgram(program);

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

    const vertexArray = gl.createVertexArray();
    gl.bindVertexArray(vertexArray);

    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 1, 0, -1, -1, 0, 1, -1, 0, 1, 1, 0]), gl.STATIC_DRAW);

    gl.enableVertexAttribArray(attributes.aPosition);
    gl.vertexAttribPointer(attributes.aPosition, 3, gl.FLOAT, false, 0, 0);

    const texcoordBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, texcoordBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 1, 0, 0, 1, 0, 1, 1]), gl.STATIC_DRAW);
    if (attributes.aTexcoord >= 0) {
        gl.enableVertexAttribArray(attributes.aTexcoord);
        gl.vertexAttribPointer(attributes.aTexcoord, 2, gl.FLOAT, false, 0, 0);
    }

    const indexBuffer = gl.createBuffer();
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
        gl.finish();
    };

    const post = _ => {
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    post();

    const dispose = _ => {
        post();
        gl.deleteVertexArray(vertexArray);
        gl.deleteFramebuffer(frameBuffer);
        gl.deleteBuffer(vertexBuffer);
        gl.deleteBuffer(texcoordBuffer);
        gl.deleteBuffer(indexBuffer);
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
        gl.deleteProgram(program);
    };

    return {
        ...attributes,
        ...uniforms,
        prep,
        draw,
        post,
        dispose,
    };
};

export function makeTileHistory(gl, resolution) {
    let input = makeFloatTexture(gl, resolution);
    let output = makeFloatTexture(gl, resolution);
    return {
        get input() { return input; },
        get output() { return output; },
        swap() {
            const previous = input;
            input = output;
            output = previous;
        },
        destroy() {
            gl.deleteTexture(input);
            gl.deleteTexture(output);
        },
    };
}
