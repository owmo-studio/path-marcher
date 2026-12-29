import type {RenderTile} from './render-buckets.js';

const MAX_SAMPLES_PER_SWEEP = 8;

// The first progressive sweeps end here, so that a picture shows up soon.
const FIRST_SWEEP_ENDS = [1, 2, 4];

/**
 * Samples per pixel after the sweep that follows `completed` samples: 1, 2, 4, 8, then 8 more per sweep. A serial
 * render takes all of them in one sweep. Either way, sweeps also end at every multiple of stopEvery, and at the total.
 */
function sweepEnd(completed: number, samplesPerTile: number, progressive: boolean, stopEvery: number) {
    const nextMultiple = (of: number) => of * (Math.floor(completed / of) + 1);
    const end = progressive ? FIRST_SWEEP_ENDS.find(first => first > completed) ?? nextMultiple(MAX_SAMPLES_PER_SWEEP) : samplesPerTile;
    return Math.min(end, nextMultiple(stopEvery), samplesPerTile);
}

/** Whether every tile takes all its samples at once. */
export const takesOneSweep = (samplesPerTile: number, progressive: boolean, stopEvery = samplesPerTile) => sweepEnd(0, samplesPerTile, progressive, stopEvery) === samplesPerTile;

/** The draws of a render, one sample of a tile each. Every tile stops at each multiple of stopEvery before any goes on. */
export function* tileSamples(buckets: RenderTile[], samplesPerTile: number, progressive: boolean, stopEvery = samplesPerTile) {
    let completed = 0;
    while (completed < samplesPerTile) {
        const target = sweepEnd(completed, samplesPerTile, progressive, stopEvery);
        for (const [tileIndex, bucket] of buckets.entries()) {
            for (let sample = completed + 1; sample <= target; sample++) {
                const present = sample === target;
                yield {
                    bucket, sample, present, tileIndex, first: completed === 0,
                    final: present && target === samplesPerTile && tileIndex === buckets.length - 1,
                    restoreHistory: completed > 0 && sample === completed + 1,
                    saveHistory: present && target < samplesPerTile,
                    /** Samples that all tiles have taken with this one, together. */
                    taken: completed * buckets.length + (target - completed) * tileIndex + sample - completed,
                };
            }
        }
        completed = target;
    }
}
