import type {GLResources} from '../gl-resources';
import type {RenderRegion} from '../region.js';
import type {RenderTile} from '../render-buckets.js';
import type {Shaders} from '../shaders.js';
import {tuning, type BlockTable} from '../adaptive-sampling.js';
import {makeFloatTexture, makeFrameBuffer, makeProgram, type Size} from '../webgl.js';

interface Params {
    resources: GLResources;
    SHADERS: Shaders;
    /** What the canvas shows of the whole picture. */
    region: RenderRegion;
    tileSize: number;
    blockSize: number;
}

/**
 * Brings the samples of blocks back into the picture, and measures how much each block changed with them. The numbers go to
 * a buffer, and the page collects them once a fence shows that they are there, so the GPU never waits.
 */
export function makeBlocksPass({resources, SHADERS, region, tileSize, blockSize}: Params) {
    const GL = resources.gl, canvas: Size = {width: region.width, height: region.height};
    const grid = {width: Math.ceil(canvas.width / blockSize), height: Math.ceil(canvas.height / blockSize)};
    const slotsAcross = tileSize / blockSize, tile = {width: tileSize, height: tileSize};
    const table = makeFloatTexture(resources, grid), pixels = makeFloatTexture(resources, tile), blocks = makeFloatTexture(resources, grid);
    const target = makeFrameBuffer(resources, []), pixelBuffer = makeFrameBuffer(resources, [pixels]), blockBuffer = makeFrameBuffer(resources, [blocks]);
    const color = [GL.COLOR_ATTACHMENT0], {quad} = SHADERS.vert;
    const gather = makeProgram(resources, quad, SHADERS.pass.gatherSlots, ['uTexture', 'uSlots', 'uTable', 'uSlotsAcross'], color, target);
    const compare = makeProgram(resources, quad, SHADERS.pass.noise, ['uTexture', 'uEarlier', 'uTileCorner', 'uRegionCorner', 'uFullSize'], color, pixelBuffer);
    const average = makeProgram(resources, quad, SHADERS.pass.noiseBlocks, ['uTexture', 'uTable', 'uFirstBlock'], color, blockBuffer);
    const bytes = grid.width * grid.height * 16, transfer = resources.buffer();
    GL.bindBuffer(GL.PIXEL_PACK_BUFFER, transfer);
    GL.bufferData(GL.PIXEL_PACK_BUFFER, bytes, GL.STREAM_READ);
    GL.bindBuffer(GL.PIXEL_PACK_BUFFER, null);

    // The draw pass and the scene's textures keep the low units for the whole render, so take the last ones.
    const last = GL.getParameter(GL.MAX_COMBINED_TEXTURE_IMAGE_UNITS), TABLE = last - 1, OTHER = last - 2;
    const bind = (unit: number, texture: WebGLTexture) => {
        GL.activeTexture(GL.TEXTURE0 + unit);
        GL.bindTexture(GL.TEXTURE_2D, texture);
    };
    gather.prep();
    GL.uniform1i(gather.uTexture, 0);
    GL.uniform1i(gather.uSlots, OTHER);
    GL.uniform1i(gather.uTable, TABLE);
    GL.uniform1i(gather.uSlotsAcross, slotsAcross);
    gather.post();
    compare.prep();
    GL.uniform1i(compare.uTexture, 0);
    GL.uniform1i(compare.uEarlier, OTHER);
    GL.uniform2f(compare.uFullSize, region.fullWidth, region.fullHeight);
    compare.post();
    average.prep();
    GL.uniform1i(average.uTexture, 0);
    GL.uniform1i(average.uTable, TABLE);
    average.post();

    return {
        grid,
        /** Slots that fit side by side in one draw. */
        slots: slotsAcross ** 2,
        /** Say which slots belong to which block, for the calls below. */
        setTable(entries: BlockTable) {
            bind(TABLE, table);
            GL.texSubImage2D(GL.TEXTURE_2D, 0, 0, 0, grid.width, grid.height, GL.RGBA, GL.FLOAT, entries);
            GL.activeTexture(GL.TEXTURE0);
        },
        /** Write a whole image into `to`: `from` with the samples of the slots. */
        gather(from: WebGLTexture, slots: WebGLTexture, to: WebGLTexture) {
            gather.prep();
            GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0, GL.TEXTURE_2D, to, 0);
            bind(OTHER, slots);
            bind(0, from);
            gather.draw({resolution: canvas});
            gather.post();
        },
        /** Measure the blocks of a tile that have new samples. */
        compare(bucket: RenderTile, before: WebGLTexture, now: WebGLTexture) {
            compare.prep();
            GL.uniform2f(compare.uTileCorner, bucket.x, bucket.y);
            GL.uniform2f(compare.uRegionCorner, region.x + bucket.x, region.y + bucket.y);
            bind(OTHER, before);
            bind(0, now);
            compare.draw({resolution: tile});
            compare.post();

            average.prep();
            const x = bucket.x / blockSize, y = bucket.y / blockSize;
            GL.uniform2i(average.uFirstBlock, x, y);
            bind(0, pixels);
            average.draw({resolution: {width: slotsAcross, height: slotsAcross}, x, y});
            average.post();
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
            return Float32Array.from({length: all.length / 4}, (_, i) => tuning.dots ? Math.max(all[4 * i], all[4 * i + 1]) : all[4 * i]);
        },
    };
}
