import type { RenderTile } from '../render-buckets.js';
import type { Shaders } from '../shaders.js';
interface Params {
    GL: WebGL2RenderingContext;
    SHADERS: Shaders;
}
export declare const makeViewPass: ({ GL, SHADERS }: Params) => {
    execute: (bucket: RenderTile, texture: WebGLTexture, sweepComplete: boolean) => void;
    destroy: () => void;
};
export {};
