import type { GLResources } from '../gl-resources';
import type { RenderTile } from '../render-buckets.js';
import type { OutputRegion } from '../outputs.js';
import type { Shaders } from '../shaders.js';
interface Params {
    resources: GLResources;
    SHADERS: Shaders;
}
export declare const makeViewPass: ({ resources, SHADERS }: Params) => {
    /** Show light that the host hands back, one tile at a time as in a render, then post-process it all. */
    showLight(light: Float32Array, region: OutputRegion, buckets: RenderTile[]): void;
    execute: (bucket: RenderTile, texture: WebGLTexture, sweepComplete: boolean) => void;
    finishPreview: () => void;
};
export {};
