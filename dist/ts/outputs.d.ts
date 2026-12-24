import type { RenderSize } from './render-buckets.js';
import type { ShaderDefines } from './shaders.js';
declare const OUTPUTS: readonly ["light", "albedo", "normal", "depth", "custom"];
/**
 * What a render can hand over besides the canvas, averaged over the same samples as the light. All but
 * `light` describe the surface that the camera sees first, or the glass itself where that is glass.
 */
export type OutputName = typeof OUTPUTS[number];
/** Part of the image in pixels. y counts up from the bottom row. */
export interface OutputRegion {
    x: number;
    y: number;
    width: number;
    height: number;
}
/** The outputs that were asked for, bottom row first. All but `depth` have four numbers a pixel. */
export interface RenderOutputs extends OutputRegion {
    /** The fewest samples per pixel anywhere in the region. Tiles differ while a render is under way. */
    samples: number;
    /** Each tile's part of the region, with the samples per pixel behind it. 0 means nothing is finished there yet. */
    tiles: (OutputRegion & {
        samples: number;
    })[];
    /** Linear RGB with no upper limit, then the facing total that displayTransform receives as alpha. */
    light?: Float32Array;
    /** Surface color, then the share of samples that landed on a surface. The rest count as black. */
    albedo?: Float32Array;
    /** Direction out of the surface in scene axes, from -1 to 1, then 0. Samples that landed on nothing count as zero. */
    normal?: Float32Array;
    /** One number a pixel: distance straight ahead of the camera, over the samples that landed. Infinity where none did. */
    depth?: Float32Array;
    /** What the scene's customOutput() returns. Samples that landed on nothing count as zero. */
    custom?: Float32Array;
}
/**
 * The images that the draw pass averages. Light is always the first. The others share: `surface` holds the
 * color and the share that landed, and `angle` the direction and depth. WebGL 2 promises four at once.
 */
export type ImageName = 'light' | 'surface' | 'angle' | 'custom';
export declare function checkOutputs(outputs: readonly string[]): void;
export declare function drawnImages(outputs?: readonly OutputName[]): ImageName[];
/** Each extra image's place among the draw pass's outputs, such as SURFACE_IMAGE 1. */
export declare function imageDefines(images: readonly ImageName[]): ShaderDefines;
/** Turn averaged images into the outputs that were asked for. */
export declare function collectOutputs(outputs: readonly OutputName[], read: (image: ImageName) => Float32Array): Partial<Record<"depth" | "light" | "custom" | "albedo" | "normal", Float32Array<ArrayBufferLike>>>;
/** Fill in a region, which reaches the far edges of the image unless it says otherwise. */
export declare function resolveRegion(task: string, image: RenderSize, region?: Partial<OutputRegion>): OutputRegion;
export {};
