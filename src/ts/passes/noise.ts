import type {GLResources} from '../gl-resources';
import type {RenderRegion} from '../region.js';
import type {RenderTile} from '../render-buckets.js';
import type {Shaders} from '../shaders.js';
import {makeFloatTexture, makeFrameBuffer, makeProgram} from '../webgl.js';

interface Params {
    resources: GLResources;
    SHADERS: Shaders;
    /** What the canvas shows of the whole picture. */
    region: RenderRegion;
    tileSize: number;
    blockSize: number;
}

/**
 * Measures how much each block of pixels changed since the last check, without making the GPU wait: the numbers go to a
 * buffer, and the page collects them once a fence shows that they are there.
 */
export function makeNoisePass({resources, SHADERS, region, tileSize, blockSize}: Params) {
    const GL = resources.gl, canvas = {width: region.width, height: region.height};
    const grid = {width: Math.ceil(canvas.width / blockSize), height: Math.ceil(canvas.height / blockSize)};
    const tile = {width: tileSize, height: tileSize}, tileBlocks = {width: tileSize / blockSize, height: tileSize / blockSize};
    const earlier = makeFloatTexture(resources, canvas), pixels = makeFloatTexture(resources, tile), blocks = makeFloatTexture(resources, grid);
    const pixelBuffer = makeFrameBuffer(resources, [pixels]), blockBuffer = makeFrameBuffer(resources, [blocks]), copyBuffer = makeFrameBuffer(resources, []);
    const compare = makeProgram(resources, SHADERS.vert.quad, SHADERS.pass.noise, ['uTexture', 'uEarlier', 'uTileCorner', 'uRegionCorner', 'uFullSize'], [GL.COLOR_ATTACHMENT0], pixelBuffer);
    const gather = makeProgram(resources, SHADERS.vert.quad, SHADERS.pass.noiseBlocks, ['uTexture', 'uFirstBlock'], [GL.COLOR_ATTACHMENT0], blockBuffer);
    const bytes = grid.width * grid.height * 16, transfer = resources.buffer();
    GL.bindBuffer(GL.PIXEL_PACK_BUFFER, transfer);
    GL.bufferData(GL.PIXEL_PACK_BUFFER, bytes, GL.STREAM_READ);
    GL.bindBuffer(GL.PIXEL_PACK_BUFFER, null);
    // The draw pass and the scene's textures keep the low units for the whole render, so take the last one.
    const lastUnit = GL.getParameter(GL.MAX_COMBINED_TEXTURE_IMAGE_UNITS) - 1;
    compare.prep();
    GL.uniform1i(compare.uTexture, 0);
    GL.uniform1i(compare.uEarlier, lastUnit);
    GL.uniform2f(compare.uFullSize, region.fullWidth, region.fullHeight);
    compare.post();
    gather.prep();
    GL.uniform1i(gather.uTexture, 0);
    gather.post();

    return {
        grid,
        /** Compare a tile with how it was at the last check, then remember how it is now. */
        check(bucket: RenderTile, light: WebGLTexture) {
            compare.prep();
            GL.uniform2f(compare.uTileCorner, bucket.x, bucket.y);
            GL.uniform2f(compare.uRegionCorner, region.x + bucket.x, region.y + bucket.y);
            GL.activeTexture(GL.TEXTURE0 + lastUnit);
            GL.bindTexture(GL.TEXTURE_2D, earlier);
            GL.activeTexture(GL.TEXTURE0);
            GL.bindTexture(GL.TEXTURE_2D, light);
            compare.draw({resolution: tile});
            compare.post();

            gather.prep();
            const x = bucket.x / blockSize, y = bucket.y / blockSize;
            GL.uniform2i(gather.uFirstBlock, x, y);
            GL.bindTexture(GL.TEXTURE_2D, pixels);
            gather.draw({resolution: tileBlocks, x, y});
            gather.post();

            GL.bindFramebuffer(GL.FRAMEBUFFER, copyBuffer);
            GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0, GL.TEXTURE_2D, light, 0);
            GL.bindTexture(GL.TEXTURE_2D, earlier);
            const width = Math.min(tileSize, canvas.width - bucket.x), height = Math.min(tileSize, canvas.height - bucket.y);
            GL.copyTexSubImage2D(GL.TEXTURE_2D, 0, bucket.x, bucket.y, bucket.x, bucket.y, width, height);
            GL.bindFramebuffer(GL.FRAMEBUFFER, null);
        },
        /** Ask for the measurements of all blocks. Collect them once the GPU has finished everything up to here. */
        request() {
            GL.bindFramebuffer(GL.FRAMEBUFFER, blockBuffer);
            GL.bindBuffer(GL.PIXEL_PACK_BUFFER, transfer);
            GL.readPixels(0, 0, grid.width, grid.height, GL.RGBA, GL.FLOAT, 0);
            GL.bindBuffer(GL.PIXEL_PACK_BUFFER, null);
            GL.bindFramebuffer(GL.FRAMEBUFFER, null);
        },
        /** The mean square change of each block, in steps of 255, from the lower left. */
        collect() {
            const all = new Float32Array(bytes / 4);
            GL.bindBuffer(GL.PIXEL_PACK_BUFFER, transfer);
            GL.getBufferSubData(GL.PIXEL_PACK_BUFFER, 0, all);
            GL.bindBuffer(GL.PIXEL_PACK_BUFFER, null);
            return Float32Array.from({length: all.length / 4}, (_, i) => all[4 * i]);
        },
    };
}
