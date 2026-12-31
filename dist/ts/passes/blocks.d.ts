import type { GLResources } from '../gl-resources';
import type { RenderRegion } from '../region.js';
import type { RenderTile } from '../render-buckets.js';
import type { Shaders } from '../shaders.js';
import type { BlockTable } from '../adaptive-sampling.js';
import type { TileSource } from './draw.js';
import { type Size } from '../webgl.js';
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
export declare function makeBlocksPass({ resources, SHADERS, region, exposureScale, tileSize, blockSize, largest, keepsBeauty }: Params): {
    /** Slots that fit side by side in one draw. */
    slots: number;
    /** Choose the part of the canvas that all calls below are about. */
    setPart(at: {
        x: number;
        y: number;
    }, size: Size): void;
    /** Say which slots belong to which block, in some rows of the table. */
    setTable(entries: BlockTable, [from, to]?: [number, number]): void;
    /** Put a tile together from the picture and the samples in the slots. The next call reuses the texture. */
    gather(bucket: RenderTile, from: TileSource, slots: WebGLTexture): WebGLTexture;
    /** Keep a copy of beauty, to compare with later. */
    keepBeauty(beauty: WebGLTexture): WebGLTexture;
    /** Measure the blocks of a tile that the table lists with new samples. */
    compare(bucket: RenderTile, before: TileSource, now: TileSource): void;
    /** Ask for the measurements of all blocks. Collect them once the GPU has finished everything up to here. */
    request(): void;
    /** The mean square change of each block, in steps of 255, from the lower left. */
    collect(): Float32Array<ArrayBuffer>;
};
export {};
