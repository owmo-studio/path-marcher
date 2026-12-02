import type { GLResources } from '../gl-resources';
import type { RenderSize, RenderTile } from '../render-buckets.js';
import type { CameraSettings, PrintView } from '../camera.js';
import type { Shaders } from '../shaders.js';
interface Params {
    resources: GLResources;
    SHADERS: Shaders;
    resolution: RenderSize;
    tileSize: number;
    keepSweepHistory: boolean;
    camera: CameraSettings;
    printView?: PrintView;
}
interface DrawSample {
    bucket: RenderTile;
    sample: number;
    elapsedTime: number;
    restoreHistory: boolean;
    saveHistory: boolean;
}
export declare const makeDrawPass: ({ resources, SHADERS, resolution, tileSize, keepSweepHistory, camera, printView }: Params) => {
    beginView: (settings: CameraSettings, view?: PrintView) => void;
    execute: ({ bucket, sample, elapsedTime, restoreHistory, saveHistory }: DrawSample) => any;
};
export {};
