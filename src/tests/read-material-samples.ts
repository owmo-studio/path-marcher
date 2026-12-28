import {bindSobolDirections} from '../ts/sobol';
import {GLResources} from '../ts/gl-resources';
import {loadTextures, type SceneTextures} from '../ts/textures';
import {makeFrameBuffer, makeProgram, makeFloatTexture} from '../ts/webgl';

export function readMaterialSamples(gl: WebGL2RenderingContext, vertex: string, fragment: string, batches = 1, textures?: SceneTextures, bind?: () => void) {
    const resolution = {width: gl.drawingBufferWidth, height: gl.drawingBufferHeight};
    const stride = resolution.width * resolution.height * 4;
    const pixels = new Float32Array(batches * stride);
    const resources = new GLResources(gl);
    try {
        const texture = makeFloatTexture(resources, resolution);
        const framebuffer = makeFrameBuffer(resources, [texture]);
        const program = makeProgram(resources, vertex, fragment, [], [gl.COLOR_ATTACHMENT0], framebuffer);
        program.prep();
        loadTextures(resources, textures).bind();
        bind?.();
        bindSobolDirections(resources, gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'uSobolDirections'));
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
        resources.dispose();
    }
}
