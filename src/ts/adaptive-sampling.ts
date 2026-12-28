import type {Size} from './webgl.js';

/** Pixels along one side of a block. All pixels of a block have the same number of samples. */
export const BLOCK_SIZE = 8;
// Blocks take samples in multiples of this. The samples of a pixel are spread most evenly at such counts.
export const SAMPLE_STEP = 16;

/** Settings to compare while this is a prototype. */
export const tuning = {
    // A draw takes as long as its longest path, however few pixels it has. With fewer slots than this, the GPU has idle time.
    enoughSlots: 4096,
    // Work in one submission. Shorter ones would let the GPU run out of work before the page queues more, and longer ones make
    // the computer less responsive.
    submissionMs: 60,
    // Fewer slots than this don't make a draw much shorter.
    minSlots: 256,
    // Count single bright dots for more than their share.
    dots: true,
    // Judge a block together with those around it.
    around: true,
};

export interface NoiseSettings {
    /** The most samples that any pixel gets. */
    samples: number;
    /** The least that every pixel gets, before noise decides. */
    minSamples: number;
    /** The noise that is clean enough, in steps of 255 on screen. */
    threshold: number;
}


/** For each block of the canvas: its first slot, how many slots it has, its samples so far, and the samples of each slot. */
export type BlockTable = Float32Array;

export interface Batch {
    /** Four numbers for each slot: its own, column and row of its block, and the samples before its first. */
    slots: Float32Array;
    /** Samples that each slot takes. */
    samples: number;
    table: BlockTable;
}

/**
 * Lay out a round. Each draw covers a square of slots, and a slot holds one block with some of its samples. When only few blocks
 * are left, each gets many slots that take different samples at once, so that the GPU stays busy.
 */
export function layOutBatches({width, height}: Size, taken: Int32Array, next: Int32Array, capacity: number): Batch[] {
    const total = next.reduce((sum, count) => sum + count, 0), enough = Math.min(capacity, tuning.enoughSlots);
    let samples = SAMPLE_STEP;
    while (samples > 1 && total / samples < enough) samples /= 2;
    // A block has to fit in one batch, or its change couldn't be measured at once.
    const perSlot = (count: number) => {
        let each = samples;
        while (count / each > capacity) each = count % (2 * each) ? count : 2 * each;
        return each;
    };
    const kinds = new Map<number, number[]>();
    next.forEach((count, block) => {
        if (!count) return;
        const each = perSlot(count), list = kinds.get(each);
        if (list) list.push(block);
        else kinds.set(each, [block]);
    });
    const batches: Batch[] = [];
    for (const [each, blocks] of kinds) {
        for (let from = 0; from < blocks.length;) {
            const slots: number[] = [], table = new Float32Array(width * height * 4);
            for (; from < blocks.length; from++) {
                const block = blocks[from], count = next[block] / each, first = slots.length / 4;
                if (first + count > capacity) break;
                for (let i = 0; i < count; i++) slots.push(first + i, block % width, Math.floor(block / width), taken[block] + i * each);
                table.set([first, count, taken[block], each], 4 * block);
            }
            batches.push({slots: Float32Array.from(slots), samples: each, table});
        }
    }
    return batches;
}

/** Picks how much work to queue at once, in slots × samples, from the time that the last work took. */
export function makeWorkPacer() {
    let workMs = Infinity, idleSince = 0;
    return {
        room: () => Math.max(1, tuning.submissionMs / workMs),
        /** Note submissions that were found finished at the same moment, oldest first. */
        finished(submissions: {count: number; queued: number}[], now: number) {
            if (!submissions.length) return;
            const elapsed = now - Math.max(idleSince, submissions[0].queued), work = submissions.reduce((sum, {count}) => sum + count, 0);
            if (work) workMs = elapsed / work;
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
                    const missing = Math.max(own[i], tuning.around ? sum / around : 0) - taken[i];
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
        /** The most samples that any block has. */
        most: () => taken.reduce((a, b) => Math.max(a, b), 0),
        get rounds() { return rounds; },
    };
}
