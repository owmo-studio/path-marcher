import type { GLResources } from '../gl-resources';
import type { RenderTile } from '../render-buckets.js';
import type { Shaders } from '../shaders.js';
interface Params {
    resources: GLResources;
    SHADERS: Shaders;
}
export declare const makeViewPass: ({ resources, SHADERS }: Params) => {
    execute: (bucket: RenderTile, texture: WebGLTexture, sweepComplete: boolean) => void;
    finishPreview: () => void;
};
export {};
