import type {RenderRegion} from './region.js';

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
export function renderBuckets({width, height}: RenderSize, bucketSize: number, region?: RenderRegion, step = 1): RenderTile[] {
    if (!Number.isSafeInteger(bucketSize) || bucketSize <= 0) throw Error('Tile size must be a positive integer');
    const size = step * Math.ceil(Math.min(bucketSize, Math.max(width, height)) / step);
    const {x: left, y: bottom, fullWidth, fullHeight} = region ?? {x: 0, y: 0, fullWidth: width, fullHeight: height};
    const buckets: RenderTile[] = [];
    for (let x = 0; x < width; x += size) {
        for (let y = 0; y < height; y += size) {
            const u = (left + x) / fullWidth, v = (bottom + y) / fullHeight;
            buckets.push({x, y, size, uvOffset: [u, v], uvScale: [(left + x + size) / fullWidth - u, (bottom + y + size) / fullHeight - v]});
        }
    }
    return buckets;
}
