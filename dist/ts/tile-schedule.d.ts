import type { RenderTile } from './render-buckets.js';
/** How many sweeps reach samplesPerTile. */
export declare function countSweeps(samplesPerTile: number, progressive: boolean, stopEvery?: number): number;
/**
 * The draws of a render. `sample` is the last of the `count` samples that a draw takes. samplesPerDraw picks how many
 * a tile takes next, just before that draw. Every tile stops at each multiple of stopEvery before any goes on.
 */
export declare function tileSamples(buckets: RenderTile[], samplesPerTile: number, progressive: boolean, samplesPerDraw?: (_tileIndex: number) => number, stopEvery?: number): Generator<{
    bucket: RenderTile;
    sample: number;
    count: number;
    present: boolean;
    tileIndex: number;
    sweep: number;
    sweepStart: number;
    sweepEnd: number;
    final: boolean;
    restoreHistory: boolean;
    saveHistory: boolean;
}, void, unknown>;
/** Picks how many samples each tile can take in one draw, up to a limit, from the time that its last draw took. */
export declare function makeDrawPacer(limit: number): {
    /** Samples for a tile's next draw. A tile that hasn't been timed yet takes one. */
    next: (tileIndex: number) => number;
    /** Note draws that were found finished at the same moment, oldest first. */
    finished(draws: {
        tileIndex: number;
        count: number;
        queued: number;
    }[], now: number): void;
};
