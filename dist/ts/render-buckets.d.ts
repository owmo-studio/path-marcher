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
export declare function renderBuckets({ width, height }: RenderSize, bucketSize: number): RenderTile[];
