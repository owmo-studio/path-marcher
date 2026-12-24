import type { RenderSize } from './render-buckets.js';
import type { ShaderDefines } from './shaders.js';
declare const STANDARD: readonly ["beauty", "albedo", "normal", "averageDepth"];
/**
 * A pass that a render can hand over besides the canvas: one of these, or a label from the scene's `aovs`.
 * All are averaged over the same samples. All but `beauty` describe the surface that the camera sees
 * first, or the glass itself where that is glass.
 */
export type PassName = typeof STANDARD[number] | (string & {});
/** Part of the image in pixels. y counts up from the bottom row. */
export interface PassRegion {
    x: number;
    y: number;
    width: number;
    height: number;
}
/** The passes that were asked for, bottom row first. */
export interface RenderPasses extends PassRegion {
    /** The fewest samples per pixel anywhere in the region. Tiles differ while a render is under way. */
    samples: number;
    /** Each tile's part of the region, with the samples per pixel behind it. 0 means nothing is finished there yet. */
    tiles: (PassRegion & {
        samples: number;
    })[];
    /**
     * The full render before displayTransform, four numbers a pixel: linear RGB with no upper limit, then the
     * facing total that displayTransform receives as alpha. Read the color as linear Rec. 709 (sRGB) primaries.
     */
    beauty?: Float32Array;
    /** Four numbers a pixel: linear surface color, then the share of samples that landed on a surface. The rest count as black. */
    albedo?: Float32Array;
    /** Four numbers a pixel: direction out of the surface in world space, from -1 to 1, then 0. Samples that landed on nothing count as zero. */
    normal?: Float32Array;
    /**
     * One number a pixel: distance straight ahead of the camera, averaged over the samples that landed.
     * Infinity where none did. Edges blend near and far, unlike a depth pass that holds the nearest surface.
     */
    averageDepth?: Float32Array;
    /** The scene's own passes by label, with as many numbers a pixel as each returns. Samples that landed on nothing count as zero. */
    aovs: Record<string, Float32Array>;
}
/**
 * The images that the draw pass averages. Beauty is always the first. The others share: `surface` holds the
 * color and the share that landed, and `angle` the direction and depth. WebGL 2 promises four at once.
 */
export type ImageName = 'beauty' | 'surface' | 'angle' | 'aovs';
/** One of the scene's passes, and where its numbers start in the image that they share. */
interface Label {
    name: string;
    numbers: number;
    start: number;
}
export interface PassPlan {
    names: readonly PassName[];
    images: ImageName[];
    labels: Label[];
}
/** Check the passes that were asked for, and choose the images that hold them. */
export declare function planPasses(names?: readonly PassName[], aovs?: Record<string, string>): PassPlan;
/** Each extra image's place among the draw pass's outputs, such as SURFACE_IMAGE 1. */
export declare function imageDefines(images: readonly ImageName[]): ShaderDefines;
/** GLSL that runs the requested passes of the scene and puts their numbers side by side. */
export declare function aovCode({ labels }: PassPlan, aovs?: Record<string, string>): string;
/** Turn averaged images into the passes that were asked for. */
export declare function collectPasses({ names, images, labels }: PassPlan, read: (image: ImageName) => Float32Array): Pick<RenderPasses, "aovs" | "beauty" | "albedo" | "normal" | "averageDepth">;
/** Fill in a region, which reaches the far edges of the image unless it says otherwise. */
export declare function resolveRegion(task: string, image: RenderSize, region?: Partial<PassRegion>): PassRegion;
export {};
