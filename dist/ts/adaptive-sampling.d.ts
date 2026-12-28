import type { Size } from './webgl.js';
/** Pixels along one side of a block. All pixels of a block have the same number of samples. */
export declare const BLOCK_SIZE = 8;
export declare const SAMPLE_STEP = 16;
/** Fewer slots than this don't make a draw much shorter. */
export declare const MIN_SLOTS = 256;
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
export declare function layOutBatches({ width, height }: Size, taken: Int32Array, next: Int32Array, capacity: number): Batch[];
/** Picks how much work to queue at once, in slots × samples, from the time that the last work took. */
export declare function makeWorkPacer(): {
    room: () => number;
    /** Note submissions that were found finished at the same moment, oldest first. */
    finished(submissions: {
        count: number;
        queued: number;
    }[], now: number): void;
};
/**
 * Decides which blocks of pixels need more samples.
 *
 * The noise left in a block follows from how much it changed since the last check. One dot in a block, or a quiet
 * moment, can mislead a single check, so a block is judged by all its checks, with the most weight on the latest, and
 * together with the blocks around it.
 */
export declare function makeNoisePlan({ width, height }: Size, { samples, minSamples, threshold }: NoiseSettings): {
    /** Samples that each block has. */
    taken: Int32Array<ArrayBuffer>;
    /** How many each block takes in the coming round. Zero for clean ones. */
    next: Int32Array<ArrayBuffer>;
    /** Noise left in each block, in steps of 255. */
    noise: () => Float32Array<ArrayBuffer>;
    /** Note the changes that the last round brought, unless it was the first. */
    measure(change: Float32Array): void;
    /** Choose what comes next. Returns whether anything is left to do. */
    plan(): boolean;
    /** Count the round that was planned as taken. */
    finish(): void;
    /** The most samples that any block has. */
    most: () => number;
    readonly rounds: number;
};
