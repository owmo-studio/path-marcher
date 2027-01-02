import type { ShaderDefines } from './shaders.js';
/** The passes that beauty splits into. */
declare const LIGHT: readonly ["background", "emission", "volume", "diffuse", "specular", "transmission"];
declare const STANDARD: readonly ["beauty", "albedo", "alpha", "normal", "averageDepth", "background", "emission", "volume", "diffuse", "specular", "transmission"];
/**
 * A pass that a render can hand over besides the canvas: one of these, or a label from the scene's `aovs`.
 * All are averaged over the same samples. `background`, `emission`, `volume`, `diffuse`, `specular` and
 * `transmission` add up to `beauty`. The others describe the surface that the camera sees first, or the
 * glass itself where that is glass.
 */
export type PassName = typeof STANDARD[number] | (string & {});
type LightName = typeof LIGHT[number];
/** Part of the image in pixels. y counts up from the bottom row. */
export interface PassRegion {
    x: number;
    y: number;
    width: number;
    height: number;
}
/** The passes that were asked for, bottom row first. */
export interface RenderPasses extends PassRegion {
    /**
     * The samples per pixel that the whole region has. Clean parts stop at fewer, unless noiseThreshold is 0, so this is the most that
     * any pixel has. 0 while part of it has none.
     */
    samples: number;
    /** Each tile's part of the region, with the samples per pixel behind it. 0 means nothing is finished there yet. */
    tiles: (PassRegion & {
        samples: number;
    })[];
    /**
     * The full render before exposure and displayTransform, four numbers a pixel: linear RGB with no upper limit, then the
     * facing total that displayTransform receives as alpha. Read the color as linear Rec. 709 (sRGB) primaries.
     */
    beauty?: Float32Array;
    /** Four numbers a pixel: linear surface color, then the share of samples that landed on a surface. The rest count as black. */
    albedo?: Float32Array;
    /** One number a pixel: the share of samples that landed on a surface, the same as the fourth of `albedo`. */
    alpha?: Float32Array;
    /** Four numbers a pixel: direction out of the surface in world space, from -1 to 1, then 0. Samples that landed on nothing count as zero. */
    normal?: Float32Array;
    /**
     * One number a pixel: distance straight ahead of the camera, averaged over the samples that landed.
     * Infinity where none did. Edges blend near and far, unlike a depth pass that holds the nearest surface.
     */
    averageDepth?: Float32Array;
    /**
     * The light passes, four numbers a pixel: linear RGB with no upper limit, then 0. What the camera sees first
     * decides which pass a sample's light goes to, with all the light that reaches it from elsewhere.
     * Together they add up to the color of `beauty`. A pass that the scene can't have is left out: `volume` without
     * fog, and `emission` or `transmission` if its code never mentions them.
     *
     * The sky, and lights seen directly.
     */
    background?: Float32Array;
    /** Glowing surfaces seen directly. */
    emission?: Float32Array;
    /** Light that fog scatters toward the camera. */
    volume?: Float32Array;
    /** Matte light, including light from below the surface (`subsurface`). */
    diffuse?: Float32Array;
    /** Reflections, including `clearcoat` and `sheen`. */
    specular?: Float32Array;
    /** Everything seen through glass. */
    transmission?: Float32Array;
    /** The scene's own passes by label, with as many numbers a pixel as each returns. Samples that landed on nothing count as zero. */
    aovs: Record<string, Float32Array>;
}
/**
 * The images that the draw pass averages. Beauty is always the first. Each light pass has its own. The others
 * share: `surface` holds the color and the share that landed, and `angle` the direction and depth.
 */
export type ImageName = 'beauty' | LightName | 'surface' | 'angle' | 'aovs';
/** How many images every WebGL 2 device can write at once. */
export declare const PROMISED_IMAGES = 4;
/** One of the scene's passes, and where its numbers start in the image that they share. */
interface Label {
    name: string;
    numbers: number;
    start: number;
}
export interface PassPlan {
    names: readonly PassName[];
    images: ImageName[];
    /** The images that each draw writes. Draws after the first repeat the same samples for those that didn't fit. */
    draws: ImageName[][];
    labels: Label[];
}
/** How many of the draws follow whole paths. The rest stop at the first surface, which takes far less time. */
export declare const countRenders: ({ draws }: PassPlan) => number;
/**
 * Check the passes that were asked for, and choose the images that hold them. `absent` lists light passes that
 * the scene can't have. `fits` tells whether the device can write a number of images at once.
 */
export declare function planPasses(names?: readonly PassName[], aovs?: Record<string, string>, { absent, fits }?: {
    absent?: readonly string[];
    fits?: (count: number) => boolean;
}): PassPlan;
/** The uniform that holds an image's average so far. */
export type HistoryUniform = 'uTexture' | `u${Capitalize<Exclude<ImageName, 'beauty'>>}History`;
export declare const historyUniform: (image: ImageName) => HistoryUniform;
/** What a draw writes, and each image's place among its outputs, such as SURFACE_IMAGE 1. */
export declare function imageDefines(images: readonly ImageName[]): ShaderDefines;
/** GLSL that declares the light passes of a draw, reads their averages, adds a sample to each and writes them. */
export declare function splitImageCode(images: readonly ImageName[]): string;
/** GLSL that runs the requested passes of the scene and puts their numbers side by side. */
export declare function aovCode({ labels }: PassPlan, aovs?: Record<string, string>): string;
/** Turn averaged images into the passes that were asked for. */
export declare function collectPasses({ names, images, labels }: PassPlan, read: (image: ImageName) => Float32Array): Pick<RenderPasses, "alpha" | "emission" | "aovs" | "transmission" | "volume" | "diffuse" | "beauty" | "background" | "specular" | "albedo" | "normal" | "averageDepth">;
/** Fill in a region, which reaches the far edges of the image unless it says otherwise. The image can itself be part of a larger one. */
export declare function resolveRegion(task: string, image: PassRegion, region?: Partial<PassRegion>): PassRegion;
export {};
