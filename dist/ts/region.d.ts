import type { RenderSize } from './render-buckets.js';
import type { PassRegion } from './render-passes.js';
/** Part of a larger picture, in whole pixels of that picture. x and y are its lower left corner, counted from the lower left of the picture. */
export interface RenderRegion extends PassRegion {
    /** Size of the whole picture in pixels. */
    fullWidth: number;
    fullHeight: number;
}
/** Stop at a region that doesn't fit into its picture. */
export declare function checkRegion({ x, y, width, height, fullWidth, fullHeight }: RenderRegion): void;
/**
 * Divide a picture into columns × rows regions, from the lower left to the right and then up. Pass one to the renderer as `region`,
 * and the canvas takes its size. They don't depend on each other, so they can be rendered in any order and on
 * different computers. Where the size doesn't divide evenly, some are a pixel larger than others.
 */
export declare function listRegions({ width, height }: RenderSize, columns: number, rows: number): RenderRegion[];
