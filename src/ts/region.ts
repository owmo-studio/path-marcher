import {rejectUnknownNames, settingNames} from './old-names.js';
import type {RenderSize} from './render-buckets.js';
import type {PassRegion} from './render-passes.js';

/** Part of a larger picture, in whole pixels of that picture. x and y are its lower left corner, counted from the lower left of the picture. */
export interface RenderRegion extends PassRegion {
    /** Size of the whole picture in pixels. */
    fullWidth: number;
    fullHeight: number;
}

const NAMES = settingNames<RenderRegion>({x: true, y: true, width: true, height: true, fullWidth: true, fullHeight: true});

/** Stop at a region that doesn't fit into its picture. */
export function checkRegion(region: RenderRegion) {
    rejectUnknownNames(region, NAMES, 'region.');
    const {x, y, width, height, fullWidth, fullHeight} = region;
    if (![x, y, width, height, fullWidth, fullHeight].every(Number.isSafeInteger) || x < 0 || y < 0 || width < 1 || height < 1 || x + width > fullWidth || y + height > fullHeight) {
        throw Error(`region: ${width} × ${height} pixels at ${x}, ${y} don't fit in a picture of ${fullWidth} × ${fullHeight}. All six need whole numbers`);
    }
}

/**
 * Divide a picture into columns × rows regions, from the lower left to the right and then up. Pass one to the renderer as `region`,
 * and the canvas takes its size. They don't depend on each other, so they can be rendered in any order and on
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
