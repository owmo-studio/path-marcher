import { type BounceLimits } from './bounce-limits.js';
import type { PrintView } from './camera.js';
import { type StereoSettings } from './stereo.js';
import type { MarchLimits } from './march-limits.js';
import { type RenderRegion } from './region.js';
import { type PassName, type PassRegion, type RenderPasses } from './render-passes.js';
import { type Scene } from './scene.js';
import { type PresentationOptions, type ShaderDefines } from './shaders.js';
export interface RenderProgress {
    sample: number;
    samplesPerTile: number;
    tileIndex: number;
    tileCount: number;
    sweep: number;
    totalSweeps: number;
    sweepStart: number;
    sweepEnd: number;
    /** The share of the render that is done, from 0 to 1. With adaptive sampling it's an estimate, because nobody knows yet how many samples the noisy parts need. */
    done: number;
}
export interface RenderOptions {
    scene?: Partial<Scene>;
    /** The most samples that a pixel gets. Clean parts of the picture stop earlier, unless noiseThreshold is 0. */
    samples: number;
    /**
     * How much noise may be left. Each part of the picture stops once it is this clean, and the render spends its time on the parts
     * that aren't. 1 leaves noise that is hardly visible, at about 1.5 brightness steps of 255 on screen. 0.5 leaves half as
     * much, for up to four times the samples, and may need more `samples` too. Higher values are faster. Noise counts as
     * displayTransform shows it. While hardly anything would stop, the picture is drawn as with 0. 0 turns this off: every
     * pixel gets all samples. Default: 1.
     */
    noiseThreshold?: number;
    /** The least samples that every pixel gets, before its noise decides. More find rare bright dots more reliably. Default: 64. */
    minSamples?: number;
    tileSize?: number;
    /**
     * The most samples that each pixel takes in one draw of a tile. With more than one, a pixel starts its next
     * sample as soon as a path ends, instead of waiting for its neighbors. 8 can render detailed shapes up to about 1.3
     * times as fast, and glass gains less. A room with many lamps, or a very simple scene, gets slower, so compare a short render
     * first. The picture stays the same. Scenes with fog always take one, because more were slower there and could crash.
     * Tiles that take long get fewer samples per draw, so that the computer still reacts. A smaller tileSize allows more.
     * GLSL variables that a scene keeps outside its functions carry over from one sample to the next, so set
     * them again at bounce 0. Only for renders with `noiseThreshold: 0`, because others were slower with it. Default: 1.
     */
    samplesPerDraw?: number;
    progressive?: boolean;
    printView?: PrintView;
    /** Render every view of a lenticular print, a quilt or a side-by-side image at once. The canvas needs the size that stereoSize() gives. */
    stereo?: StereoSettings;
    bounceLimits?: BounceLimits;
    marchLimits?: MarchLimits;
    presentation?: PresentationOptions;
    /** GLSL macros and functions shared by the draw, view and post shaders, such as a host's shorthand. */
    glslLibrary?: string;
    /** Preprocessor macros for every shader, such as {DEBUG_DRAW_NORMALS: true}. false leaves one undefined. */
    defines?: ShaderDefines;
    onProgress?: (progress: RenderProgress) => void;
    /**
     * Render passes to keep for readPasses(): 'beauty', 'albedo', 'alpha', 'normal', 'averageDepth', the light
     * passes 'background', 'emission', 'volume', 'diffuse', 'specular' and 'transmission', and labels from
     * the scene's `aovs`. Left out, nothing extra is kept. They are kept in images of 16 bytes a
     * pixel. A progressive render with several tiles already keeps `beauty`. `albedo` and `alpha` share an image,
     * and so do `normal` and `averageDepth`, which also needs the first. The scene's own passes share one, and each
     * light pass has its own. Where the GPU can't write them all at once, see `renders`.
     */
    passes?: PassName[];
    /**
     * Take each tile's passes as soon as it has all its samples, instead of keeping them for readPasses().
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
     * the render goes on, or completes, once it settles. An error ends the render: step() throws it.
     */
    onExport?: (passes: RenderPasses) => unknown;
    /**
     * Render one region of a larger picture, for pictures that are too large for one canvas or one computer. The canvas has the
     * size of the region. The camera sees the whole picture, so regions with the same settings join into exactly the picture of
     * one full render. listRegions() divides a picture. onTile, onExport, readPasses() and present() then count x and y in the whole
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
    /** Queue tile samples, up to two at a time. Return true once the final canvas draw is ready for capture. */
    step(): boolean;
    /**
     * Copy the passes, for the whole canvas or one region of it. Works at any time before dispose(), and gives
     * the last finished sweep of each tile. It waits for queued work, so call it between sweeps, not at every step.
     */
    readPasses(region?: Partial<PassRegion>): RenderPasses;
    /**
     * Show a beauty pass that has been changed outside the renderer, with the artwork's own displayTransform and
     * postShader. It takes the layout that readPasses() returns, including the fourth channel. Call it once
     * for the whole canvas or once for each region of it. Later steps draw over it.
     */
    present(beauty: Float32Array, region?: Partial<PassRegion>): void;
    /**
     * The samples that each block of pixels has, and the noise that's left in it, on the scale of noiseThreshold. Blocks
     * count from the lower left. Undefined if every pixel gets all samples.
     */
    readNoise(): BlockNoise | undefined;
    dispose(): void;
}
/** Render to a dedicated WebGL 2 context at its initial drawing-buffer size. */
export declare function createRenderer(GL: WebGL2RenderingContext, options: RenderOptions): Renderer;
