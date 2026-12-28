import type {RenderSize} from './render-buckets.js';
import type {PassRegion} from './render-passes.js';

/** Part of a larger picture, in whole pixels of that picture. x and y are its lower left corner, counted from the lower left of the picture. */
export interface RenderRegion extends PassRegion {
    /** Size of the whole picture in pixels. */
    fullWidth: number;
    fullHeight: number;
}

/** What the canvas shows: a region of a larger picture, or without one the whole picture. */
export function placeCanvas({width, height}: RenderSize, region: RenderRegion = {x: 0, y: 0, width, height, fullWidth: width, fullHeight: height}): RenderRegion {
    const {x, y, width: across, height: up, fullWidth, fullHeight} = region;
    if (![x, y, across, up, fullWidth, fullHeight].every(Number.isSafeInteger) || x < 0 || y < 0 || across < 1 || up < 1 || x + across > fullWidth || y + up > fullHeight) {
        throw Error(`region: ${across} × ${up} pixels at ${x}, ${y} don't fit in a picture of ${fullWidth} × ${fullHeight}. All six need whole numbers`);
    }
    if (across !== width || up !== height) {
        throw Error(`region is ${across} × ${up} pixels, but the canvas is ${width} × ${height}. Give the canvas the width and height of the region`);
    }
    return {x, y, width, height, fullWidth, fullHeight};
}

/**
 * Divide a picture into columns × rows regions, from the lower left to the right and then up. Give the canvas the width and height of
 * a region and pass it to the renderer as `region`. They don't depend on each other, so they can be rendered in any order and on
 * different computers. Where the size doesn't divide evenly, some are a pixel larger than others.
 */
export function listRegions({width, height}: RenderSize, columns: number, rows: number): RenderRegion[] {
    if (![width, height, columns, rows].every(count => Number.isSafeInteger(count) && count > 0) || columns > width || rows > height) {
        throw Error(`listRegions: can't divide ${width} × ${height} pixels into ${columns} × ${rows} regions`);
    }
    const edge = (size: number, parts: number, i: number) => Math.round(size * i / parts);
    return Array.from({length: columns * rows}, (_, i) => {
        const column = i % columns, row = Math.floor(i / columns), x = edge(width, columns, column), y = edge(height, rows, row);
        return {x, y, width: edge(width, columns, column + 1) - x, height: edge(height, rows, row + 1) - y, fullWidth: width, fullHeight: height};
    });
}
