import type { Size } from './webgl.js';
/** Pixels along one side of a block. All pixels of a block have the same number of samples. */
export declare const BLOCK_SIZE = 8;
/**
 * The noise that a noiseThreshold of 1 stands for, in brightness steps of 255 on screen. 2 left faint grain on smooth walls, and 1
 * took up to three times as long as 2.
 */
export declare const NOISE_STEPS = 1.5;
export declare const SAMPLE_STEP = 16;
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
export declare function makeBatches({ width, height }: Size, order: Int32Array, capacity: number): (taken: Int32Array, next: Int32Array) => Generator<Batch, void>;
/** Picks how much work to queue at once, in slots × samples, from the time that the last work took. The first draws are small. */
export declare function makeWorkPacer(): {
    /** Whether a submission has enough work. */
    full: (work: number) => boolean;
    /** How many of the slots that are left to put in the next draw. */
    drawSize(left: number): number;
    /** Note submissions that were found finished at the same moment, oldest first. */
    finished(submissions: {
        count: number;
        queued: number;
    }[], now: number): void;
};
/** The least samples that every pixel gets: whole steps, and enough to check the noise at least once before it decides. */
export declare const leastSamples: (minSamples: number) => number;
/**
 * Decides which blocks of pixels need more samples.
 *
 * The noise left in a block follows from how much it changed since the last check. One dot in a block, or a quiet
 * moment, can mislead a single check, so a block is judged by all its checks, with the most weight on the latest, and
 * together with the blocks around it.
 */
export declare function makeNoisePlan({ width, height }: Size, { samples: most, least, threshold }: NoiseSettings): {
    /** Samples that each block has. */
    taken: Int32Array<ArrayBuffer>;
    /** How many each block takes in the coming round. Zero for clean ones. */
    next: Int32Array<ArrayBuffer>;
    /** Noise left in each block, in steps of 255. */
    noise: () => Float32Array<ArrayBuffer>;
    /** Whether the changes of the coming round tell about noise. All blocks go together until they have the least samples. */
    measures: () => boolean;
    /** Note the changes that the last round brought. */
    measure(change: Float32Array): void;
    /** Choose what comes next. Returns whether anything is left to do. */
    plan(): boolean;
    /**
     * Whether all blocks take the coming round, from the same sample to the same sample. That includes clean ones when there are
     * too few to be worth skipping.
     */
    readonly together: boolean;
    /** Count the round that was planned as taken. */
    finish(): void;
    /** The most samples that any block has after the coming round. */
    reach: () => number;
    /** The share of all samples that are taken after the coming round, as far as the noise tells so far. */
    done(): number;
    readonly rounds: number;
};
