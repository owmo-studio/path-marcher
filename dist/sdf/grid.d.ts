import type { Bounds } from '../ts/bounds.js';
import type { Leaf } from './geometry.js';
export interface Row {
    leaf: Leaf;
    width: number;
}
/**
 * Determine a conservative subsequence per cell, never a reordering.
 * For a hard union a candidate must be able to beat the final upper bound.
 * For a smooth fold it must be able to blend with the prefix at its own
 * position in the program. The blended distance never exceeds either input.
 */
export declare function makeGrid(rows: Row[], smooth: boolean, scene?: Bounds): {
    min: number[];
    scale: number[];
    dim: number[];
    cells: number[];
    indices: number[];
} | undefined;
