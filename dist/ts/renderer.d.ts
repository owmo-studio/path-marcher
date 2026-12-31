import { type Bounces } from './bounces.js';
import { type StereoSettings } from './stereo.js';
import { type RayMarching } from './ray-marching.js';
import { type RenderRegion } from './region.js';
import { type PassName, type PassRegion, type RenderPasses } from './render-passes.js';
import { type Scene } from './scene.js';
import { type Display, type ShaderDefines } from './shaders.js';
/** What `debugView` can show, and the macro that turns each on in the shaders. */
declare const DEBUG_VIEWS: {
    normals: string;
    matIDs: string;
    facing: string;
    steps: string;
    exhausted: string;
    tiles: string;
};
export type DebugView = keyof typeof DEBUG_VIEWS;
export interface RenderProgress {
    /** The share of the render that is done, from 0 to 1. It's an estimate, because nobody knows yet how many samples the noisy parts need. */
    done: number;
    /**
     * Roughly how many times the render has gone over the picture as a whole. This goes on counting when only the noisy parts still
     * get samples, up to `maxSamples` at most. With `progressive: false`, one tile is finished after another, so this is their average.
     */
    sweeps: number;
}
export interface RenderOptions extends Bounces, Display {
    scene?: Scene;
    /** The most samples that a pixel gets. Clean parts of the picture stop earlier, unless noiseThreshold is 0. Default: 1024. */
    maxSamples?: number;
    /** The least samples that every pixel gets, before its noise decides. More find rare bright dots more reliably. Default: 64. */
    minSamples?: number;
    /**
     * How much noise may be left. Each part of the picture stops once it is this clean, and the render spends its time on the parts
     * that aren't. 1 leaves noise that is hardly visible, at about 1.5 brightness steps of 255 on screen. 0.5 leaves half as
     * much, for up to four times the samples, and may need more `maxSamples` too. Higher values are faster. Noise counts after
     * exposure and displayTransform. While hardly anything would stop, the picture is drawn as with 0. 0 turns this off: every
     * pixel gets all samples. Default: 1.
     */
    noiseThreshold?: number;
    /** Width and height of a tile in pixels. Smaller ones keep the computer more responsive. Default: 512. */
    tileSize?: number;
    /** Whether to refine the whole picture over and over, or to finish one tile after another. Default: true. */
    progressive?: boolean;
    /** Render every view of a lenticular print, a quilt or a side-by-side image at once. The canvas takes the size that it needs. */
    stereo?: StereoSettings;
    rayMarching?: RayMarching;
    /**
     * Brightness in stops, before displayTransform. 1 doubles the light, -1 halves it. Fractional stops work too.
     * Does not scale render passes or debug views. Default: 0.
     */
    exposure?: number;
    /** GLSL macros and functions shared by the draw, view and post shaders, such as a host's shorthand. */
    glslLibrary?: string;
    /** GLSL constants for every shader, such as {TIME: 1.25}. false leaves one undefined. */
    defines?: ShaderDefines;
    /**
     * Show something about the scene instead of the picture: 'normals', the way that surfaces face, 'matIDs', the material IDs as
     * colors, 'facing', the facingTotal of the path, or 'steps', how many steps the rays took, with 400 as white. 'exhausted' marks
     * where rays ran out of steps, in pink, and 'tiles' marks the edges of the tiles.
     */
    debugView?: DebugView;
    onProgress?: (progress: RenderProgress) => void;
    /**
     * Render passes for render() to return: 'beauty', 'albedo', 'alpha', 'normal', 'averageDepth', the light
     * passes 'background', 'emission', 'volume', 'diffuse', 'specular' and 'transmission', and labels from
     * the scene's `aovs`. Left out, nothing extra is kept. They are kept in images of 16 bytes a
     * pixel. A progressive render with several tiles already keeps `beauty`. `albedo` and `alpha` share an image,
     * and so do `normal` and `averageDepth`, which also needs the first. The scene's own passes share one, and each
     * light pass has its own. Where the GPU can't write them all at once, see `renders`.
     */
    passes?: PassName[];
    /**
     * Take each tile's passes as soon as it has all its samples, instead of getting them all from render().
     * With `progressive: false`, no pass takes a full-size image, which suits large prints. The arrays
     * are yours to keep.
     */
    onTile?: (tile: RenderPasses) => void;
    /**
     * Give the passes to onExport each time the image has this many more samples, and once more when it is
     * complete. 64 exports after 64, 128, 192 samples and so on. Parts that are clean by then have fewer. The final picture
     * stays the same. Each export copies the passes from the GPU, and the render waits for it. Left out, nothing is exported.
     */
    exportEvery?: number;
    /**
     * Take the passes at each step of `exportEvery`, as readPasses() returns them. `samples` tells how many the pixels
     * have at most. The arrays are yours to keep. If this returns a promise,
     * the render goes on, or completes, once it settles. An error ends the render: render() rejects with it, and step() throws it.
     */
    onExport?: (passes: RenderPasses) => unknown;
    /**
     * Render one region of a larger picture, for pictures that are too large for one canvas or one computer. The canvas takes the
     * size of the region. The camera sees the whole picture, so regions with the same settings join without a visible edge. With
     * `noiseThreshold: 0`, they give exactly the picture of one full render. listRegions() divides a picture. onTile, onExport, readPasses() and present() then count x and y in the whole
     * picture. Left out, the canvas shows the whole picture.
     */
    region?: RenderRegion;
}
/** Samples and noise in blocks of blockSize × blockSize pixels, row by row from the lower left. Noise is Infinity until it is measured. */
export interface BlockNoise {
    blockSize: number;
    columns: number;
    rows: number;
    samples: Int32Array;
    noise: Float32Array;
}
export interface Renderer {
    /**
     * How many renders the passes take on this GPU: 1 if it can write them all at once. Each repeats the same samples, so
     * the passes line up, and 2 take about twice as long as 1. The canvas and readPasses() work as with one.
     */
    readonly renders: number;
    /**
     * Render to the end, then free everything that the GPU held for it. The finished picture stays on the canvas. This gives the
     * passes that `passes` lists, unless onTile takes them. It rejects if the render fails or dispose() stops it. After dispose(),
     * the error has the name 'AbortError', which tells a render that was stopped on purpose from one that failed.
     */
    render(): Promise<RenderPasses>;
    /**
     * For programs with a loop of their own that can't wait for render(): call this once a frame until it returns true, and
     * dispose() after that. It queues tile samples, up to two at a time. The canvas is ready for capture once it returns true.
     */
    step(): boolean;
    /**
     * Copy the passes, for the whole canvas or one region of it. Works during a render and before dispose(), and gives
     * the last finished sweep of each tile. It waits for queued work, so call it between sweeps, not at every step.
     */
    readPasses(region?: Partial<PassRegion>): RenderPasses;
    /**
     * Show a beauty pass with the artwork's displayTransform and postShader. Set exposure in stops to replace the
     * render's exposure for this call only. Keep the layout that readPasses() returns, including the fourth channel. Call it once
     * for the whole canvas or once for each region of it. Later steps draw over it. After render(), it takes the whole canvas.
     */
    present(beauty: Float32Array, options?: Partial<PassRegion> & {
        exposure?: number;
    }): void;
    /**
     * The samples that each block of pixels has, and the noise that's left in it, on the scale of noiseThreshold. Blocks
     * count from the lower left. Undefined if every pixel gets all samples.
     */
    readNoise(): BlockNoise | undefined;
    /** Stop, and free everything that the GPU holds. Only needed with step(), or to stop render() early. */
    dispose(): void;
}
type Canvas = HTMLCanvasElement | OffscreenCanvas;
/**
 * Render a scene to a canvas. The picture has the size of the canvas, which has to stay the same until the render ends. With `region`
 * or `stereo`, the canvas takes the size that they need.
 */
export declare function createRenderer(canvas: Canvas, options?: RenderOptions): Renderer;
export {};
