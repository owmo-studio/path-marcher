import type { GLResources } from '../gl-resources';
import type { RenderRegion } from '../region.js';
import type { RenderTile } from '../render-buckets.js';
import type { Shaders } from '../shaders.js';
import type { BlockTable } from '../adaptive-sampling.js';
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
export declare function makeBlocksPass({ resources, SHADERS, region, tileSize, blockSize }: Params): {
    grid: {
        width: number;
        height: number;
    };
    /** Slots that fit side by side in one draw. */
    slots: number;
    /** Say which slots belong to which block, for the calls below. */
    setTable(entries: BlockTable): void;
    /** Write a whole image into `to`: `from` with the samples of the slots. */
    gather(from: WebGLTexture, slots: WebGLTexture, to: WebGLTexture): void;
    /** Measure the blocks of a tile that have new samples. */
    compare(bucket: RenderTile, before: WebGLTexture, now: WebGLTexture): void;
    /** Ask for the measurements of all blocks. Collect them once the GPU has finished everything up to here. */
    request(): void;
    /** The mean square change of each block, in steps of 255, from the lower left. */
    collect(): Float32Array<ArrayBuffer>;
};
export {};
