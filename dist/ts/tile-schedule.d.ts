import type { RenderTile } from './render-buckets.js';
/** The first sweep whose end reaches samplesPerTile. */
export declare function countSweeps(samplesPerTile: number, progressive: boolean): number;
export declare function tileSamples(buckets: RenderTile[], samplesPerTile: number, progressive: boolean): Generator<{
    bucket: RenderTile;
    sample: number;
    present: boolean;
    tileIndex: number;
    sweep: number;
    sweepStart: number;
    sweepEnd: number;
    final: boolean;
    restoreHistory: boolean;
    saveHistory: boolean;
}, void, unknown>;
