import type { GLResources } from '../gl-resources';
import type { RenderTile } from '../render-buckets.js';
import type { RenderRegion } from '../region.js';
import type { PassRegion } from '../render-passes.js';
import type { Shaders } from '../shaders.js';
interface Params {
    resources: GLResources;
    SHADERS: Shaders;
    /** What the canvas shows of the whole picture. */
    region: RenderRegion;
}
export declare const makeViewPass: ({ resources, SHADERS, region: shown }: Params) => {
    /** Show a beauty pass that the host hands back, one tile at a time as in a render, then post-process it all. */
    showBeauty(beauty: Float32Array, region: PassRegion, buckets: RenderTile[]): void;
    /** Show an image of the whole canvas. */
    showWhole(light: WebGLTexture): void;
    execute: (bucket: RenderTile, texture: WebGLTexture, sweepComplete: boolean) => void;
    finishPreview: () => void;
};
export {};
