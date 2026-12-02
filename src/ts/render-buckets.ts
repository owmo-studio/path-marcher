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

export function renderBuckets({width, height}: RenderSize, bucketSize: number): RenderTile[] {
    if (!Number.isSafeInteger(bucketSize) || bucketSize <= 0) throw Error('Tile size must be a positive integer');
    const size = Math.min(bucketSize, Math.max(width, height));
    const buckets: RenderTile[] = [];
    for (let x = 0; x < width; x += size) {
        for (let y = 0; y < height; y += size) {
            const u = x / width, v = y / height;
            buckets.push({x, y, size, uvOffset: [u, v], uvScale: [(x + size) / width - u, (y + size) / height - v]});
        }
    }
    return buckets;
}
