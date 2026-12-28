import type { GLResources } from '../gl-resources';
import type { RenderSize, RenderTile } from '../render-buckets.js';
import type { CameraSettings, PrintView } from '../camera.js';
import type { StereoView } from '../stereo.js';
import type { Shaders } from '../shaders.js';
import { type LoadedTextures } from '../textures.js';
import { type ImageName, type PassRegion } from '../render-passes.js';
interface Params {
    resources: GLResources;
    SHADERS: Shaders;
    resolution: RenderSize;
    /** Size of the whole picture, where the canvas shows a region of it. */
    fullResolution?: RenderSize;
    tileSize: number;
    keepSweepHistory: boolean;
    /** The images that each draw averages. The first has beauty in front. */
    draws?: ImageName[][];
    /** Those to keep whole, so that they can be read back. */
    keep?: ImageName[];
    camera: CameraSettings;
    printView?: PrintView | StereoView;
    textures?: LoadedTextures;
    /** Side of the blocks of pixels to draw side by side, instead of whole tiles. */
    blockSize?: number;
    /** With blocks: whether each tile is finished before the next one starts, so that images nobody keeps need no more than a tile. */
    tileByTile?: boolean;
}
/** A tile inside a larger texture. */
export interface TileSource {
    texture: WebGLTexture;
    x: number;
    y: number;
}
interface DrawSample {
    bucket: RenderTile;
    /** The last sample that this draw takes, and how many it takes. */
    sample: number;
    count?: number;
    restoreHistory: boolean;
    saveHistory: boolean;
}
export declare const makeDrawPass: ({ resources, SHADERS, resolution, fullResolution, tileSize, keepSweepHistory, draws, keep, camera, printView, textures, blockSize, tileByTile }: Params) => {
    /** Choose the slots to draw, four numbers each as in blocks.vert.glsl. */
    setSlots: (slots: Float32Array, corner: {
        x: number;
        y: number;
    }) => void;
    /** Take sample number `sample` of their own in `count` of the slots, from number `first`. All slots need it before nextSample(). */
    drawSlots: (first: number, count: number, sample: number) => void;
    /** Choose a whole tile to draw instead of slots. With `continues`, it goes on from the samples in the images. */
    setTile(bucket: RenderTile, corner: {
        x: number;
        y: number;
    }, continues: boolean): void;
    /** Take sample number `sample` in every pixel of the tile. */
    drawTile(bucket: RenderTile, sample: number): void;
    /** Beauty of the slots or the tile that were drawn last. */
    latest: () => WebGLTexture;
    nextSample(): void;
    /**
     * Bring the slots into a tile of every image. `gather` puts the tile together in a texture of its own, and `onBeauty`
     * takes beauty as it was and as it is now before the tile goes back into the image.
     */
    gatherSlots({ x, y }: RenderTile, gather: (image: TileSource, slots: WebGLTexture) => WebGLTexture, onBeauty: (before: TileSource, now: WebGLTexture) => void): void;
    /** Beauty of the whole canvas. */
    beauty: () => WebGLTexture;
    beginView: (settings: CameraSettings, view?: PrintView | StereoView) => void;
    /** Read a kept image, bottom row first. Tiles without a finished sweep are zero. */
    readKept: (image: ImageName, region: PassRegion) => Float32Array<ArrayBuffer>;
    /** With blocks: read a tile that has all its samples. */
    readBlocks(image: ImageName, { x, y, width, height }: PassRegion): Float32Array<ArrayBuffer>;
    /** Read the tile that was drawn last, from its lower left corner. */
    readTile: (image: ImageName, width: number, height: number) => Float32Array<ArrayBuffer>;
    execute: ({ bucket, sample, count, restoreHistory, saveHistory }: DrawSample) => WebGLTexture;
};
export {};
