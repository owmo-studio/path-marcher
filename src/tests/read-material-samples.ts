import {makeFrameBuffer, makeProgram, makeFloatTexture} from '../js/webgl2';

export function readMaterialSamples(gl: WebGL2RenderingContext, vertex: string, fragment: string, batches = 1) {
    const resolution = {width: gl.drawingBufferWidth, height: gl.drawingBufferHeight};
    const stride = resolution.width * resolution.height * 4;
    const pixels = new Float32Array(batches * stride);
    const texture = makeFloatTexture(gl, resolution);
    const framebuffer = makeFrameBuffer(gl, [texture]);
    const program = makeProgram(gl, vertex, fragment, ['aPosition', 'aTexcoord'], [], [gl.COLOR_ATTACHMENT0], framebuffer);
    try {
        program.prep();
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Incomplete test framebuffer');
        const batchIndex = gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'uSample');
        for (let batch = 0; batch < batches; batch++) {
            gl.uniform1i(batchIndex, batch);
            program.draw({resolution});
            gl.readPixels(0, 0, resolution.width, resolution.height, gl.RGBA, gl.FLOAT, pixels, batch * stride);
            if (gl.getError() !== gl.NO_ERROR) throw Error('Material test draw or readback failed');
        }
        return pixels;
    } finally {
        program.dispose();
        gl.deleteTexture(texture);
    }
}
