import type {GLResources} from '../gl-resources';
import type {RenderRegion} from '../region.js';
import type {RenderTile} from '../render-buckets.js';
import type {Shaders} from '../shaders.js';
import type {BlockTable} from '../adaptive-sampling.js';
import type {TileSource} from './draw.js';
import {makeFloatTexture, makeFrameBuffer, makeProgram, type Size} from '../webgl.js';

interface Params {
    resources: GLResources;
    SHADERS: Shaders;
    /** What the canvas shows of the whole picture. */
    region: RenderRegion;
    exposureScale: number;
    tileSize: number;
    blockSize: number;
    /** The largest part of the canvas that is measured at once, in blocks. */
    largest: Size;
    /** Whether keepBeauty() is needed. */
    keepsBeauty: boolean;
}

/**
 * Brings the samples of blocks back into the picture, and measures how much each block changed with them. The numbers go to
 * a buffer, and the page collects them once a fence shows that they are there, so the GPU never waits.
 */
export function makeBlocksPass({resources, SHADERS, region, exposureScale, tileSize, blockSize, largest, keepsBeauty}: Params) {
    const GL = resources.gl, canvas: Size = {width: region.width, height: region.height};
    const slotsAcross = tileSize / blockSize, tile = {width: tileSize, height: tileSize};
    const table = makeFloatTexture(resources, largest), blocks = makeFloatTexture(resources, largest);
    const pixels = makeFloatTexture(resources, tile), gathered = makeFloatTexture(resources, tile);
    const kept = keepsBeauty ? makeFloatTexture(resources, canvas) : undefined;
    const pixelBuffer = makeFrameBuffer(resources, [pixels]), blockBuffer = makeFrameBuffer(resources, [blocks]);
    const gatheredBuffer = makeFrameBuffer(resources, [gathered]), copyBuffer = makeFrameBuffer(resources, []);
    const color = [GL.COLOR_ATTACHMENT0], {quad} = SHADERS.vert;
    const gather = makeProgram(resources, quad, SHADERS.pass.gatherSlots, ['uTexture', 'uSlots', 'uTable', 'uSlotsAcross', 'uFirstBlock', 'uCorner'], color, gatheredBuffer);
    const compare = makeProgram(resources, quad, SHADERS.pass.noise, ['uTexture', 'uEarlier', 'uCorner', 'uEarlierCorner', 'uTileSize', 'uCanvasCorner', 'uPictureSize', 'uExposureScale'], color, pixelBuffer);
    const average = makeProgram(resources, quad, SHADERS.pass.noiseBlocks, ['uTexture', 'uTable', 'uFirstBlock'], color, blockBuffer);
    const transfer = resources.buffer();
    GL.bindBuffer(GL.PIXEL_PACK_BUFFER, transfer);
    GL.bufferData(GL.PIXEL_PACK_BUFFER, largest.width * largest.height * 16, GL.STREAM_READ);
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
    GL.uniform1f(compare.uExposureScale, exposureScale);
    GL.uniform2f(compare.uPictureSize, region.fullWidth, region.fullHeight);
    compare.post();
    average.prep();
    GL.uniform1i(average.uTexture, 0);
    GL.uniform1i(average.uTable, TABLE);
    average.post();

    // The part of the canvas that is measured, and its size in blocks.
    let corner = {x: 0, y: 0}, grid = largest;
    const onCanvas = ({x, y}: RenderTile) => ({width: Math.min(tileSize, canvas.width - x), height: Math.min(tileSize, canvas.height - y)});
    const firstBlock = ({x, y}: RenderTile) => ({x: (x - corner.x) / blockSize, y: (y - corner.y) / blockSize});

    return {
        /** Slots that fit side by side in one draw. */
        slots: slotsAcross ** 2,
        /** Choose the part of the canvas that all calls below are about. */
        setPart(at: {x: number; y: number}, size: Size) {
            corner = at;
            grid = size;
        },
        /** Say which slots belong to which block, in some rows of the table. */
        setTable(entries: BlockTable, [from, to]: [number, number] = [0, grid.height]) {
            bind(TABLE, table);
            GL.texSubImage2D(GL.TEXTURE_2D, 0, 0, from, grid.width, to - from, GL.RGBA, GL.FLOAT, entries, 4 * from * grid.width);
            GL.activeTexture(GL.TEXTURE0);
        },
        /** Put a tile together from the picture and the samples in the slots. The next call reuses the texture. */
        gather(bucket: RenderTile, from: TileSource, slots: WebGLTexture) {
            const {x, y} = firstBlock(bucket);
            gather.prep();
            GL.uniform2i(gather.uFirstBlock, x, y);
            GL.uniform2i(gather.uCorner, from.x, from.y);
            bind(OTHER, slots);
            bind(0, from.texture);
            gather.draw({resolution: onCanvas(bucket)});
            gather.post();
            return gathered;
        },
        /** Keep a copy of beauty, to compare with later. */
        keepBeauty(beauty: WebGLTexture) {
            GL.bindFramebuffer(GL.FRAMEBUFFER, copyBuffer);
            GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0, GL.TEXTURE_2D, beauty, 0);
            bind(0, kept!);
            GL.copyTexSubImage2D(GL.TEXTURE_2D, 0, 0, 0, 0, 0, canvas.width, canvas.height);
            GL.bindFramebuffer(GL.FRAMEBUFFER, null);
            return kept!;
        },
        /** Measure the blocks of a tile that the table lists with new samples. */
        compare(bucket: RenderTile, before: TileSource, now: TileSource) {
            const {width, height} = onCanvas(bucket), {x, y} = firstBlock(bucket);
            compare.prep();
            GL.uniform2i(compare.uEarlierCorner, before.x, before.y);
            GL.uniform2i(compare.uCorner, now.x, now.y);
            GL.uniform2i(compare.uTileSize, width, height);
            GL.uniform2f(compare.uCanvasCorner, region.x + bucket.x, region.y + bucket.y);
            bind(OTHER, before.texture);
            bind(0, now.texture);
            compare.draw({resolution: tile});
            compare.post();

            average.prep();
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
            const all = new Float32Array(grid.width * grid.height * 4);
            GL.bindBuffer(GL.PIXEL_PACK_BUFFER, transfer);
            GL.getBufferSubData(GL.PIXEL_PACK_BUFFER, 0, all);
            GL.bindBuffer(GL.PIXEL_PACK_BUFFER, null);
            return Float32Array.from({length: all.length / 4}, (_, i) => Math.max(all[4 * i], all[4 * i + 1]));
        },
    };
}
