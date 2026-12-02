import type {RenderTile} from './render-buckets.js';

const MAX_SAMPLES_PER_SWEEP = 16;

function nextSweepTarget(completed: number, samplesPerTile: number) {
    const increment = Math.min(Math.max(1, completed), MAX_SAMPLES_PER_SWEEP);
    return Math.min(completed + increment, samplesPerTile);
}

export function countSweeps(samplesPerTile: number, progressive: boolean) {
    if (!progressive) return 1;
    let completed = 0;
    let sweeps = 0;
    while (completed < samplesPerTile && completed < MAX_SAMPLES_PER_SWEEP) {
        completed = nextSweepTarget(completed, samplesPerTile);
        sweeps++;
    }
    return sweeps + Math.ceil((samplesPerTile - completed) / MAX_SAMPLES_PER_SWEEP);
}

export function* tileSamples(buckets: RenderTile[], samplesPerTile: number, progressive: boolean) {
    let completed = 0;
    for (let sweep = 1; completed < samplesPerTile; sweep++) {
        const target = progressive ? nextSweepTarget(completed, samplesPerTile) : samplesPerTile;
        for (const [tileIndex, bucket] of buckets.entries()) {
            for (let sample = completed + 1; sample <= target; sample++) {
                const present = sample === target;
                yield {
                    bucket, sample, present, tileIndex, sweep, sweepStart: completed + 1, sweepEnd: target,
                    final: present && target === samplesPerTile && tileIndex === buckets.length - 1,
                    restoreHistory: completed > 0 && sample === completed + 1,
                    saveHistory: present && target < samplesPerTile,
                };
            }
        }
        completed = target;
    }
}
