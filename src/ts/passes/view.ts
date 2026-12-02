import type {RenderTile} from '../render-buckets.js';
import type {Shaders} from '../shaders.js';
import {makeFrameBuffer, makeProgram} from '../../js/webgl2';

interface Params {
    GL: WebGL2RenderingContext;
    SHADERS: Shaders;
}

export const makeViewPass = ({GL, SHADERS}: Params) => {
    const resolution = {width: GL.drawingBufferWidth, height: GL.drawingBufferHeight};
    const image = GL.createTexture();
    if (!image) throw Error('Could not create the post-processing texture');
    GL.bindTexture(GL.TEXTURE_2D, image);
    GL.texStorage2D(GL.TEXTURE_2D, 1, GL.RGBA8, resolution.width, resolution.height);
    GL.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_MIN_FILTER, GL.LINEAR);
    GL.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_MAG_FILTER, GL.LINEAR);
    GL.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_WRAP_S, GL.CLAMP_TO_EDGE);
    GL.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_WRAP_T, GL.CLAMP_TO_EDGE);
    GL.bindTexture(GL.TEXTURE_2D, null);

    const framebuffer = makeFrameBuffer(GL, [image]);
    const attributes = ['aPosition', 'aTexcoord'];
    const program: any = makeProgram(GL, SHADERS.vert.quad, SHADERS.pass.view, attributes,
        ['uTexture', 'uCanvasResolution'], [GL.COLOR_ATTACHMENT0], framebuffer);
    program.prep();
    if (GL.checkFramebufferStatus(GL.FRAMEBUFFER) !== GL.FRAMEBUFFER_COMPLETE) {
        throw Error('Could not allocate the post-processing image');
    }
    GL.clearColor(0, 0, 0, 1);
    GL.clear(GL.COLOR_BUFFER_BIT);
    program.post();

    const post: any = makeProgram(GL, SHADERS.vert.quad, SHADERS.pass.post, attributes, ['uTexture']);
    const fullFrame = {resolution};
    const present = (region: {resolution: typeof resolution; x?: number; y?: number}) => {
        post.prep();
        GL.activeTexture(GL.TEXTURE0);
        GL.bindTexture(GL.TEXTURE_2D, image);
        GL.uniform1i(post.uTexture, 0);
        post.draw(region);
        post.post();
    };
    let needsFullRefresh = false;
    return {
        execute: (bucket: RenderTile, texture: WebGLTexture, sweepComplete: boolean) => {
            const tile = {
                x: bucket.x,
                y: bucket.y,
                resolution: {width: bucket.size, height: bucket.size},
            };
            program.prep();
            GL.activeTexture(GL.TEXTURE0);
            GL.bindTexture(GL.TEXTURE_2D, texture);
            GL.uniform1i(program.uTexture, 0);
            if (program.uCanvasResolution) GL.uniform2f(program.uCanvasResolution, GL.drawingBufferWidth, GL.drawingBufferHeight);
            // Preserve texel placement on clipped edge tiles.
            program.draw(tile);
            program.post();

            // A neighboring tile may depend on this update even when its own source is unchanged.
            needsFullRefresh = !sweepComplete;
            present(sweepComplete ? fullFrame : tile);
        },
        destroy: () => {
            // Escape retains the canvas, including effects that read across unfinished tiles.
            if (needsFullRefresh) present(fullFrame);
            post.dispose();
            program.dispose();
            GL.deleteTexture(image);
        },
    };
};
