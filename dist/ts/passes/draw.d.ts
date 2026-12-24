import type { GLResources } from '../gl-resources';
import type { RenderSize, RenderTile } from '../render-buckets.js';
import type { CameraSettings, PrintView } from '../camera.js';
import type { Shaders } from '../shaders.js';
import type { LoadedTextures } from '../textures.js';
import type { OutputRegion } from '../outputs.js';
interface Params {
    resources: GLResources;
    SHADERS: Shaders;
    resolution: RenderSize;
    tileSize: number;
    keepSweepHistory: boolean;
    /** Keep each tile's finished light as well, so that it can be read back. */
    keepLight?: boolean;
    camera: CameraSettings;
    printView?: PrintView;
    textures?: LoadedTextures;
}
interface DrawSample {
    bucket: RenderTile;
    sample: number;
    restoreHistory: boolean;
    saveHistory: boolean;
}
export declare const makeDrawPass: ({ resources, SHADERS, resolution, tileSize, keepSweepHistory, keepLight, camera, printView, textures }: Params) => {
    beginView: (settings: CameraSettings, view?: PrintView) => void;
    /** Read finished light, bottom row first. Tiles without any are zero. */
    readLight({ x, y, width, height }: OutputRegion): Float32Array<ArrayBuffer>;
    execute: ({ bucket, sample, restoreHistory, saveHistory }: DrawSample) => WebGLTexture;
};
export {};
