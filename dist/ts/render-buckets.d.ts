import type { RenderRegion } from './region.js';
export interface RenderSize {
    width: number;
    height: number;
}
export interface RenderTile {
    x: number;
    y: number;
    size: number;
    uvOffset: [number, number];
    uvScale: [number, number];
}
/** The tiles of a canvas. Their place in uv counts in the whole picture, which is larger where the canvas shows a region of it. Tiles are a multiple of `step` pixels wide. */
export declare function renderBuckets({ width, height }: RenderSize, bucketSize: number, region?: RenderRegion, step?: number): RenderTile[];
