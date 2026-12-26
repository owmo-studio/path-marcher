import type {RenderTile} from './render-buckets.js';

const MAX_SAMPLES_PER_SWEEP = 8;

/**
 * Samples per pixel completed after a progressive sweep (1-based): 1, 2, 4, 8, then 8 more
 * per sweep, capped at the total. A serial render finishes in one sweep.
 */
function sweepEnd(sweep: number, samplesPerTile: number, progressive: boolean) {
    if (!progressive) return samplesPerTile;
    const end = sweep <= 4 ? 2 ** (sweep - 1) : MAX_SAMPLES_PER_SWEEP * (sweep - 3);
    return Math.min(end, samplesPerTile);
}

/** The first sweep whose end reaches samplesPerTile. */
export function countSweeps(samplesPerTile: number, progressive: boolean) {
    if (!progressive || samplesPerTile <= 1) return 1;
    if (samplesPerTile <= MAX_SAMPLES_PER_SWEEP) return Math.ceil(Math.log2(samplesPerTile)) + 1;
    return 3 + Math.ceil(samplesPerTile / MAX_SAMPLES_PER_SWEEP);
}

/** The draws of a render. `sample` is the last of the `count` samples that a draw takes. */
export function* tileSamples(buckets: RenderTile[], samplesPerTile: number, progressive: boolean, samplesPerDraw = 1) {
    let completed = 0;
    for (let sweep = 1; completed < samplesPerTile; sweep++) {
        const target = sweepEnd(sweep, samplesPerTile, progressive);
        for (const [tileIndex, bucket] of buckets.entries()) {
            for (let sample = completed; sample < target;) {
                const first = sample + 1;
                sample = Math.min(sample + samplesPerDraw, target);
                const present = sample === target;
                yield {
                    bucket, sample, count: sample - first + 1, present, tileIndex, sweep, sweepStart: completed + 1, sweepEnd: target,
                    final: present && target === samplesPerTile && tileIndex === buckets.length - 1,
                    restoreHistory: completed > 0 && first === completed + 1,
                    saveHistory: present && target < samplesPerTile,
                };
            }
        }
        completed = target;
    }
}
