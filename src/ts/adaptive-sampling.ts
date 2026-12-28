import type {Size} from './webgl.js';

/** Pixels along one side of a block. All pixels of a block have the same number of samples. */
export const BLOCK_SIZE = 8;
// Blocks take samples in multiples of this. The samples of a pixel are spread most evenly at such counts, and it leaves
// an even number of draws for up to 8 samples per draw.
export const SAMPLE_STEP = 16;

export interface NoiseSettings {
    /** The most samples that any pixel gets. */
    samples: number;
    /** The least that every pixel gets, before noise decides. */
    minSamples: number;
    /** The noise that is clean enough, in steps of 255 on screen. */
    threshold: number;
}

// A submission holds as many draws as take about this long. Few blocks make short draws, and the GPU would run out of
// work before the page queues more.
const SUBMISSION_MS = 60;

/** Picks how much work to queue at once for each tile, in blocks × samples, from the time that its last work took. */
export function makeWorkPacer() {
    const workMs = new Map<number, number>();
    let idleSince = 0;
    return {
        /** Work that fits in a submission. A tile that hasn't been timed yet gets one draw. */
        room: (tileIndex: number) => SUBMISSION_MS / (workMs.get(tileIndex) ?? Infinity),
        /** Note submissions that were found finished at the same moment, oldest first. */
        finished(submissions: {tileIndex: number; count: number; queued: number}[], now: number) {
            if (!submissions.length) return;
            const elapsed = now - Math.max(idleSince, submissions[0].queued);
            const work = submissions.reduce((sum, {count}) => sum + count, 0);
            for (const {tileIndex} of submissions) workMs.set(tileIndex, elapsed / work);
            idleSince = now;
        },
    };
}

const stepUp = (samples: number) => SAMPLE_STEP * Math.ceil(samples / SAMPLE_STEP);

/**
 * Decides which blocks of pixels need more samples.
 *
 * The noise left in a block follows from how much it changed since the last check. One dot in a block, or a quiet
 * moment, can mislead a single check, so a block is judged by all its checks, with the most weight on the latest, and
 * together with the blocks around it.
 */
export function makeNoisePlan({width, height}: Size, {samples, minSamples, threshold}: NoiseSettings) {
    const blocks = width * height, most = stepUp(samples), least = Math.min(most, Math.max(2 * SAMPLE_STEP, stepUp(minSamples)));
    const taken = new Int32Array(blocks), next = new Int32Array(blocks);
    // Mean square noise of a single sample, summed over the samples that it was measured with.
    const spread = new Float64Array(blocks), weight = new Float64Array(blocks);
    let rounds = 0;

    /** Samples a block needs until it's clean, judged by itself. */
    const needs = (i: number) => weight[i] ? spread[i] / weight[i] / threshold ** 2 : Infinity;

    return {
        /** Samples that each block has. */
        taken,
        /** How many each block takes in the coming round. Zero for clean ones. */
        next,
        /** Noise left in each block, in steps of 255. */
        noise: () => Float32Array.from(taken, (count, i) => weight[i] ? Math.sqrt(spread[i] / weight[i] / count) : Infinity),
        /** Note the changes that the last round brought, unless it was the first. */
        measure(change: Float32Array) {
            if (rounds < 2) return;
            for (let i = 0; i < blocks; i++) {
                if (!next[i]) continue;
                const before = taken[i] - next[i];
                spread[i] += change[i] * taken[i] * before;
                weight[i] += next[i];
            }
        },
        /** Choose what comes next. Returns whether anything is left to do. */
        plan() {
            rounds++;
            let any = false;
            const own = rounds > 2 ? Float64Array.from(taken, (_, i) => needs(i)) : undefined;
            for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
                let count: number;
                if (taken[i] < least || !own) {
                    // Double from half the least, so that there are two checks before noise decides.
                    count = taken[i] ? Math.min(taken[i], least - taken[i]) : Math.max(SAMPLE_STEP, stepUp(least / 4));
                } else {
                    let sum = 0, around = 0;
                    for (let v = Math.max(y - 1, 0); v <= Math.min(y + 1, height - 1); v++) for (let u = Math.max(x - 1, 0); u <= Math.min(x + 1, width - 1); u++) {
                        sum += own[v * width + u];
                        around++;
                    }
                    const missing = Math.max(own[i], sum / around) - taken[i];
                    // At most double, since what comes to light later can change the plan. At least an eighth, so that there are few rounds.
                    count = missing > 0 ? Math.min(Math.max(stepUp(missing), stepUp(taken[i] / 8)), taken[i]) : 0;
                }
                next[i] = Math.max(0, Math.min(count, most - taken[i]));
                any ||= next[i] > 0;
            }
            return any;
        },
        /** Count the round that was planned as taken. */
        finish() {
            for (let i = 0; i < blocks; i++) taken[i] += next[i];
        },
        get rounds() { return rounds; },
    };
}
