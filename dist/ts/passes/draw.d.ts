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
}
interface DrawSample {
    bucket: RenderTile;
    /** The last sample that this draw takes, and how many it takes. */
    sample: number;
    count?: number;
    restoreHistory: boolean;
    saveHistory: boolean;
}
export declare const makeDrawPass: ({ resources, SHADERS, resolution, fullResolution, tileSize, keepSweepHistory, draws, keep, camera, printView, textures }: Params) => {
    beginView: (settings: CameraSettings, view?: PrintView | StereoView) => void;
    /** Read a kept image, bottom row first. Tiles without a finished sweep are zero. */
    readKept: (image: ImageName, region: PassRegion) => Float32Array<ArrayBuffer>;
    /** Read the tile that was drawn last, from its lower left corner. */
    readTile: (image: ImageName, width: number, height: number) => Float32Array<ArrayBuffer>;
    execute: ({ bucket, sample, count, restoreHistory, saveHistory }: DrawSample) => WebGLTexture;
};
export {};
