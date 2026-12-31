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
    exposureScale: number;
}
export declare const makeViewPass: ({ resources, SHADERS, region: shown, exposureScale }: Params) => {
    /** Show a beauty pass that the host hands back, one tile at a time as in a render, then post-process it all. */
    showBeauty(beauty: Float32Array, region: PassRegion, buckets: RenderTile[], scale?: number): void;
    /** Put a tile of light into the image without showing it yet. */
    develop: (bucket: RenderTile, texture: WebGLTexture, scale?: number) => {
        x: number;
        y: number;
        resolution: {
            width: number;
            height: number;
        };
    };
    /** The same for the whole canvas. */
    developAll(light: WebGLTexture): void;
    /** Show the image as it is now. */
    showAll(): void;
    execute: (bucket: RenderTile, texture: WebGLTexture, sweepComplete: boolean) => void;
    finishPreview: () => void;
};
export {};
