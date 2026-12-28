import type { makeBlocksPass } from './passes/blocks.js';
import type { makeDrawPass } from './passes/draw.js';
import type { makeViewPass } from './passes/view.js';
import type { RenderTile } from './render-buckets.js';
import type { Size } from './webgl.js';
export interface AdaptiveSettings {
    /** The most samples that any pixel gets, and the least. */
    samples: number;
    least: number;
    noiseThreshold: number;
    /** Finish each tile before the next one starts. */
    tileByTile: boolean;
    exportEvery?: number;
    /** Hand over each tile when it has all its samples. */
    handsOver: boolean;
}
/** One submission of work. */
export interface AdaptiveStep {
    /** Slots drawn, for the pacer. */
    work: number;
    /** Whether the next step needs this one's results. */
    waits?: boolean;
    /** Whether the picture should be exported now. */
    exports?: boolean;
    /** Number of a tile that has all its samples. */
    finishedTile?: number;
}
/** The parts of the canvas that are planned one after another. A larger part keeps the GPU busier, and a tile needs less memory. */
export declare function planParts(canvas: Size, buckets: RenderTile[], tileByTile: boolean): {
    parts: {
        grid: Size;
        x: number;
        y: number;
        size: {
            width: number;
            height: number;
        };
        tiles: number[];
    }[];
    largest: {
        width: number;
        height: number;
    };
};
interface Params {
    draw: ReturnType<typeof makeDrawPass>;
    view: ReturnType<typeof makeViewPass>;
    blocks: ReturnType<typeof makeBlocksPass>;
    canvas: Size;
    /** Where the canvas starts in the whole picture. */
    corner: {
        x: number;
        y: number;
    };
    buckets: RenderTile[];
    parts: ReturnType<typeof planParts>['parts'];
    settings: AdaptiveSettings;
}
/** A render that stops each block of pixels once it's clean, and spends the time on the noisy ones. */
export declare function makeAdaptiveRender({ draw, view, blocks, canvas, corner, buckets, parts, settings }: Params): {
    steps: Generator<AdaptiveStep, void, any>;
    pacer: {
        full: (work: number) => boolean;
        drawSize(left: number): number;
        finished(submissions: {
            count: number;
            queued: number;
        }[], now: number): void;
    };
    progress: {
        round: number;
        part: number;
        start: number;
        end: number;
        done: number;
    };
    reached: (tile: number) => number;
    samples: Int32Array<ArrayBuffer>;
    noise: Float32Array<ArrayBuffer>;
    grid: Size;
    /** Note that the host has drawn over the picture. The next draw shows all of it again. */
    cover(): void;
};
export {};
