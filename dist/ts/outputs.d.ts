import type { RenderSize } from './render-buckets.js';
declare const OUTPUTS: readonly ["light"];
/** `light` is average linear RGB with no upper limit, then the facing total that displayTransform receives as alpha. */
export type OutputName = typeof OUTPUTS[number];
/** Part of the image in pixels. y counts up from the bottom row. */
export interface OutputRegion {
    x: number;
    y: number;
    width: number;
    height: number;
}
export interface RenderOutputs extends OutputRegion {
    /** The fewest samples per pixel anywhere in the region. Tiles differ while a render is under way. */
    samples: number;
    /** Each tile's part of the region, with the samples per pixel behind it. 0 means nothing is finished there yet. */
    tiles: (OutputRegion & {
        samples: number;
    })[];
    /** Four numbers a pixel, bottom row first. */
    light: Float32Array;
}
export declare function checkOutputs(outputs: readonly string[]): void;
/** Fill in a region, which reaches the far edges of the image unless it says otherwise. */
export declare function resolveRegion(task: string, image: RenderSize, region?: Partial<OutputRegion>): OutputRegion;
export {};
