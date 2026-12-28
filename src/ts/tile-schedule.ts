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

/** How many sweeps reach samplesPerTile. */
export function countSweeps(samplesPerTile: number, progressive: boolean, stopEvery = samplesPerTile) {
    const multiplesBefore = (of: number) => Math.floor((samplesPerTile - 1) / of);
    if (!progressive) return multiplesBefore(stopEvery) + 1;
    // Count an end that has two reasons once.
    const first = FIRST_SWEEP_ENDS.filter(end => end < samplesPerTile && end % stopEvery).length;
    const shared = stopEvery * MAX_SAMPLES_PER_SWEEP / [8, 4, 2, 1].find(divisor => stopEvery % divisor === 0)!;
    return first + multiplesBefore(MAX_SAMPLES_PER_SWEEP) + multiplesBefore(stopEvery) - multiplesBefore(shared) + 1;
}

/**
 * The draws of a render. `sample` is the last of the `count` samples that a draw takes. samplesPerDraw picks how many
 * a tile takes next, just before that draw. Every tile stops at each multiple of stopEvery before any goes on.
 */
export function* tileSamples(
    buckets: RenderTile[], samplesPerTile: number, progressive: boolean, samplesPerDraw = (_tileIndex: number) => 1, stopEvery = samplesPerTile,
) {
    let completed = 0;
    for (let sweep = 1; completed < samplesPerTile; sweep++) {
        const target = sweepEnd(completed, samplesPerTile, progressive, stopEvery);
        for (const [tileIndex, bucket] of buckets.entries()) {
            for (let sample = completed; sample < target;) {
                const first = sample + 1;
                sample = Math.min(sample + samplesPerDraw(tileIndex), target);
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

// Long draws make the computer stutter, and a graphics driver can stop them, which ends the render.
const MAX_DRAW_MS = 250;

/** Picks how many samples each tile can take in one draw, up to a limit, from the time that its last draw took. */
export function makeDrawPacer(limit: number) {
    const sampleMs = new Map<number, number>();
    let idleSince = 0;
    return {
        /** Samples for a tile's next draw. A tile that hasn't been timed yet takes one. */
        next: (tileIndex: number) => Math.min(limit, Math.max(1, Math.floor(MAX_DRAW_MS / (sampleMs.get(tileIndex) ?? Infinity)))),
        /** Note draws that were found finished at the same moment, oldest first. */
        finished(draws: {tileIndex: number; count: number; queued: number}[], now: number) {
            if (!draws.length) return;
            // Nobody knows how these shared the time, so count all of it for each of them.
            const elapsed = now - Math.max(idleSince, draws[0].queued);
            for (const {tileIndex, count} of draws) sampleMs.set(tileIndex, elapsed / count);
            idleSince = now;
        },
    };
}
