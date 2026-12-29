import type { RenderTile } from './render-buckets.js';
/** Whether every tile takes all its samples at once. */
export declare const takesOneSweep: (samplesPerTile: number, progressive: boolean, stopEvery?: number) => boolean;
/** The draws of a render, one sample of a tile each. Every tile stops at each multiple of stopEvery before any goes on. */
export declare function tileSamples(buckets: RenderTile[], samplesPerTile: number, progressive: boolean, stopEvery?: number): Generator<{
    bucket: RenderTile;
    sample: number;
    present: boolean;
    tileIndex: number;
    first: boolean;
    final: boolean;
    restoreHistory: boolean;
    saveHistory: boolean;
    /** Samples that all tiles have taken with this one, together. */
    taken: number;
}, void, unknown>;
