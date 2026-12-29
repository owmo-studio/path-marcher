import type {GLResources} from '../gl-resources';
import type {RenderTile} from '../render-buckets.js';
import type {RenderRegion} from '../region.js';
import type {PassRegion} from '../render-passes.js';
import type {Shaders} from '../shaders.js';
import {makeFloatTexture, makeFrameBuffer, makeProgram} from '../webgl.js';

interface Params {
    resources: GLResources;
    SHADERS: Shaders;
    /** What the canvas shows of the whole picture. */
    region: RenderRegion;
}

export const makeViewPass = ({resources, SHADERS, region: shown}: Params) => {
    const GL = resources.gl;
    const resolution = {width: GL.drawingBufferWidth, height: GL.drawingBufferHeight};
    const image = resources.texture();
    GL.bindTexture(GL.TEXTURE_2D, image);
    GL.texStorage2D(GL.TEXTURE_2D, 1, GL.RGBA8, resolution.width, resolution.height);
    GL.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_MIN_FILTER, GL.LINEAR);
    GL.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_MAG_FILTER, GL.LINEAR);
    GL.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_WRAP_S, GL.CLAMP_TO_EDGE);
    GL.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_WRAP_T, GL.CLAMP_TO_EDGE);
    GL.bindTexture(GL.TEXTURE_2D, null);

    const framebuffer = makeFrameBuffer(resources, [image]);
    const program = makeProgram(resources, SHADERS.vert.quad, SHADERS.pass.view,
        ['uTexture', 'uCanvasResolution', 'uCanvasCorner', 'uPictureSize'], [GL.COLOR_ATTACHMENT0], framebuffer);
    program.prep();
    if (GL.checkFramebufferStatus(GL.FRAMEBUFFER) !== GL.FRAMEBUFFER_COMPLETE) {
        throw Error('Could not allocate the post-processing image');
    }
    GL.clearColor(0, 0, 0, 1);
    GL.clear(GL.COLOR_BUFFER_BIT);
    program.post();

    const post = makeProgram(resources, SHADERS.vert.quad, SHADERS.pass.post, ['uTexture', 'uCanvasCorner', 'uPictureSize']);
    // Uniforms rather than constants, so that every region runs the same program and rounds in the same way.
    for (const shader of [program, post]) {
        shader.prep();
        GL.uniform2f(shader.uCanvasCorner, shown.x, shown.y);
        GL.uniform2f(shader.uPictureSize, shown.fullWidth, shown.fullHeight);
        shader.post();
    }
    const fullFrame = {resolution};
    const present = (region: {resolution: typeof resolution; x?: number; y?: number}) => {
        post.prep();
        GL.activeTexture(GL.TEXTURE0);
        GL.bindTexture(GL.TEXTURE_2D, image);
        GL.uniform1i(post.uTexture, 0);
        post.draw(region);
        post.post();
    };
    // Display-encode one tile of light into the image.
    const develop = (bucket: RenderTile, texture: WebGLTexture) => {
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
        return tile;
    };
    let needsFullRefresh = false;
    let supplied: WebGLTexture | undefined;
    return {
        /** Show a beauty pass that the host hands back, one tile at a time as in a render, then post-process it all. */
        showBeauty(beauty: Float32Array, region: PassRegion, buckets: RenderTile[]) {
            supplied ??= makeFloatTexture(resources, {width: buckets[0].size, height: buckets[0].size});
            GL.enable(GL.SCISSOR_TEST);
            GL.pixelStorei(GL.UNPACK_ROW_LENGTH, region.width);
            try {
                for (const bucket of buckets) {
                    const left = Math.max(region.x, bucket.x), right = Math.min(region.x + region.width, bucket.x + bucket.size);
                    const bottom = Math.max(region.y, bucket.y), top = Math.min(region.y + region.height, bucket.y + bucket.size);
                    if (left >= right || bottom >= top) continue;
                    GL.activeTexture(GL.TEXTURE0);
                    GL.bindTexture(GL.TEXTURE_2D, supplied);
                    GL.texSubImage2D(GL.TEXTURE_2D, 0, left - bucket.x, bottom - bucket.y, right - left, top - bottom, GL.RGBA, GL.FLOAT,
                        beauty, ((bottom - region.y) * region.width + left - region.x) * 4);
                    GL.scissor(left, bottom, right - left, top - bottom);
                    develop(bucket, supplied);
                }
            } finally {
                GL.pixelStorei(GL.UNPACK_ROW_LENGTH, 0);
                GL.disable(GL.SCISSOR_TEST);
            }
            present(fullFrame);
            needsFullRefresh = false;
        },
        /** Put a tile of light into the image without showing it yet. */
        develop,
        /** The same for the whole canvas. */
        developAll(light: WebGLTexture) {
            program.prep();
            GL.activeTexture(GL.TEXTURE0);
            GL.bindTexture(GL.TEXTURE_2D, light);
            GL.uniform1i(program.uTexture, 0);
            if (program.uCanvasResolution) GL.uniform2f(program.uCanvasResolution, resolution.width, resolution.height);
            program.draw(fullFrame);
            program.post();
        },
        /** Show the image as it is now. */
        showAll() {
            present(fullFrame);
            needsFullRefresh = false;
        },
        execute: (bucket: RenderTile, texture: WebGLTexture, sweepComplete: boolean) => {
            const tile = develop(bucket, texture);

            // A neighboring tile may depend on this update even when its own source is unchanged.
            needsFullRefresh = !sweepComplete;
            present(sweepComplete ? fullFrame : tile);
        },
        finishPreview: () => {
            // Escape retains the canvas, including effects that read across unfinished tiles.
            if (needsFullRefresh) present(fullFrame);
        },
    };
};
