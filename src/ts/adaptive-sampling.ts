import type {Size} from './webgl.js';

/** Pixels along one side of a block. All pixels of a block have the same number of samples. */
export const BLOCK_SIZE = 8;
/**
 * The noise that a noiseThreshold of 1 stands for, in brightness steps of 255 on screen. 2 left faint grain on smooth walls, and 1
 * took up to three times as long as 2.
 */
export const NOISE_STEPS = 1.5;
// Blocks take samples in multiples of this. The samples of a pixel are spread most evenly at such counts.
export const SAMPLE_STEP = 16;

// A draw takes as long as its longest path, however few pixels it has. With fewer slots than this, the GPU has idle time.
const ENOUGH_SLOTS = 4096;
// Draws are only split when they take longer than this, because each part again takes as long as its longest path. Parts of
// 60 ms made fog almost twice as slow. Whole tiles of fog took about 370 ms on an M1 Pro.
const DRAW_MS = 300;
// Fewer slots than this don't make a draw much shorter.
const MIN_SLOTS = 256;
// Work in one submission, unless a single draw is longer. Shorter ones would let the GPU run out of work before the page queues
// more, and longer ones make the computer less responsive.
const SUBMISSION_MS = 60;

// Where nearly all of the picture takes a round, whole tiles are drawn, as without noise checks. Slots took up to 1.2 times as
// long for the same samples, in fog. So they're only used for rounds where they save at least this share of the samples.
const WORTH_STOPPING = 0.15;

export interface NoiseSettings {
    /** The most samples that any pixel gets. */
    samples: number;
    /** The least that every pixel gets, before noise decides, from leastSamples(). */
    least: number;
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
    /** The blocks in it. */
    blocks: number[];
    /** Reused for the next batch. */
    table: BlockTable;
    /** Rows of the table that differ from the last batch, from the first to before the second. */
    rows: [number, number];
}

/**
 * Lays out rounds. Each draw covers a square of slots, and a slot holds one block with some of its samples. When only few blocks
 * are left, each gets many slots that take different samples at once, so that the GPU stays busy. Blocks go in the order of
 * `order`.
 */
export function makeBatches({width, height}: Size, order: Int32Array, capacity: number) {
    const table = new Float32Array(width * height * 4);
    let listed: number[] = [], lastRows: [number, number] = [0, height];
    return function* (taken: Int32Array, next: Int32Array): Generator<Batch, void> {
        const total = next.reduce((sum, count) => sum + count, 0), enough = Math.min(capacity, ENOUGH_SLOTS);
        let samples = SAMPLE_STEP;
        while (samples > 1 && total / samples < enough) samples /= 2;
        // Every slot of a block takes the same number. A block has to fit in one batch, or its change couldn't be measured at once.
        const perSlot = (count: number) => {
            let each = Math.min(count, Math.max(samples, Math.ceil(count / capacity)));
            while (count % each) each++;
            return each;
        };
        const kinds = new Map<number, number[]>();
        for (const block of order) {
            if (!next[block]) continue;
            const each = perSlot(next[block]), list = kinds.get(each);
            if (list) list.push(block);
            else kinds.set(each, [block]);
        }
        for (const [each, list] of kinds) for (let from = 0; from < list.length;) {
            for (const block of listed) table.fill(0, 4 * block, 4 * block + 4);
            const slots: number[] = [], blocks: number[] = [];
            let bottom = height, top = 0;
            for (; from < list.length; from++) {
                const block = list[from], count = next[block] / each, first = slots.length / 4, row = Math.floor(block / width);
                if (first + count > capacity) break;
                for (let i = 0; i < count; i++) slots.push(first + i, block % width, row, taken[block] + i * each);
                table.set([first, count, taken[block], each], 4 * block);
                blocks.push(block);
                bottom = Math.min(bottom, row);
                top = Math.max(top, row + 1);
            }
            yield {slots: Float32Array.from(slots), samples: each, blocks, table, rows: [Math.min(bottom, lastRows[0]), Math.max(top, lastRows[1])]};
            listed = blocks;
            lastRows = [bottom, top];
        }
    };
}

/** Picks how much work to queue at once, in slots × samples, from the time that the last work took. The first draws are small. */
export function makeWorkPacer() {
    let workMs = Infinity, idleSince = 0;
    return {
        /** Whether a submission has enough work. */
        full: (work: number) => work > 0 && work * workMs >= SUBMISSION_MS,
        /** How many of the slots that are left to put in the next draw. */
        drawSize(left: number) {
            const longest = Math.max(MIN_SLOTS, DRAW_MS / workMs);
            return Math.ceil(left / Math.max(1, Math.round(left / longest)));
        },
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

/** The least samples that every pixel gets: whole steps, and enough to check the noise at least once before it decides. */
export const leastSamples = (minSamples: number) => Math.max(2 * SAMPLE_STEP, stepUp(minSamples));

/**
 * Decides which blocks of pixels need more samples.
 *
 * The noise left in a block follows from how much it changed since the last check. One dot in a block, or a quiet
 * moment, can mislead a single check, so a block is judged by all its checks, with the most weight on the latest, and
 * together with the blocks around it.
 */
export function makeNoisePlan({width, height}: Size, {samples: most, least, threshold}: NoiseSettings) {
    const blocks = width * height;
    // The picture shows up soon if the first rounds are short. Noise is measured from here on.
    const first = Math.max(SAMPLE_STEP, stepUp(least / 4));
    const taken = new Int32Array(blocks), next = new Int32Array(blocks);
    // Mean square noise of a single sample, summed over the samples that it was measured with.
    const spread = new Float64Array(blocks), weight = new Float64Array(blocks);
    let rounds = 0, together = false;

    /** Samples a block needs until it's clean, judged by itself. */
    const needs = (i: number) => weight[i] ? spread[i] / weight[i] / threshold ** 2 : Infinity;

    return {
        /** Samples that each block has. */
        taken,
        /** How many each block takes in the coming round. Zero for clean ones. */
        next,
        /** Noise left in each block, in steps of 255. */
        noise: () => Float32Array.from(taken, (count, i) => weight[i] ? Math.sqrt(spread[i] / weight[i] / count) : Infinity),
        /** Whether the changes of the coming round tell about noise. All blocks go together until they have the least samples. */
        measures: () => taken[0] >= first,
        /** Note the changes that the last round brought. */
        measure(change: Float32Array) {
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
            const own = taken[0] >= least ? Float64Array.from(taken, (_, i) => needs(i)) : undefined;
            for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
                let count: number;
                if (!own) {
                    // Double each time. From 64 on, that makes two checks before noise decides.
                    count = Math.min(taken[i] || 1, (taken[i] < first ? first : least) - taken[i]);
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
            const longest = next.reduce((a, b) => Math.max(a, b), 0);
            together = any && taken.every(count => count === taken[0]) && next.reduce((sum, count) => sum + count, 0) > (1 - WORTH_STOPPING) * longest * blocks;
            if (together) next.fill(longest);
            return any;
        },
        /**
         * Whether all blocks take the coming round, from the same sample to the same sample. That includes clean ones when there are
         * too few to be worth skipping.
         */
        get together() { return together; },
        /** Count the round that was planned as taken. */
        finish() {
            for (let i = 0; i < blocks; i++) taken[i] += next[i];
        },
        /** The most samples that any block has after the coming round. */
        reach: () => taken.reduce((reached, count, i) => Math.max(reached, count + next[i]), 0),
        /** The share of all samples that are taken after the coming round, as far as the noise tells so far. */
        done() {
            let have = 0, missing = 0;
            for (let i = 0; i < blocks; i++) {
                const count = taken[i] + next[i];
                have += count;
                missing += Math.max(0, Math.min(needs(i), most) - count);
            }
            return have / (have + missing);
        },
        get rounds() { return rounds; },
    };
}
