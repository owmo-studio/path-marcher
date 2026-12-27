import { type BounceLimits } from './bounce-limits.js';
import type { PrintView } from './camera.js';
import type { MarchLimits } from './march-limits.js';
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
}
export interface RenderOptions {
    scene?: Partial<Scene>;
    samples: number;
    tileSize?: number;
    /**
     * The most samples that each pixel takes in one draw of a tile. With more than one, a pixel starts its next
     * sample as soon as a path ends, instead of waiting for its neighbors. 8 can render detailed shapes up to about 1.3
     * times as fast, and glass gains less. A room with many lamps, or a very simple scene, gets slower, so compare a short render
     * first. The picture stays the same. Scenes with fog always take one, because more were slower there and could crash.
     * Tiles that take long get fewer samples per draw, so that the computer still reacts. A smaller tileSize allows more.
     * GLSL variables that a scene keeps outside its functions carry over from one sample to the next, so set
     * them again at bounce 0. Default: 1.
     */
    samplesPerDraw?: number;
    progressive?: boolean;
    printView?: PrintView;
    bounceLimits?: BounceLimits;
    marchLimits?: MarchLimits;
    presentation?: PresentationOptions;
    /** GLSL macros and functions shared by the draw, view and post shaders, such as a host's shorthand. */
    glslLibrary?: string;
    /** Preprocessor macros for every shader, such as {DEBUG_DRAW_NORMALS: true}. false leaves one undefined. */
    defines?: ShaderDefines;
    onProgress?: (progress: RenderProgress) => void;
    /**
     * Render passes to keep for readPasses(): 'beauty', 'albedo', 'normal', 'averageDepth', and labels from
     * the scene's `aovs`. Left out, nothing extra is kept. They come from one render, in images of 16 bytes a
     * pixel. A progressive render with several tiles already keeps `beauty`. `normal` and `averageDepth` share
     * an image, `averageDepth` also needs the one that holds `albedo`, and the scene's own passes share one.
     */
    passes?: PassName[];
    /**
     * Take each tile's passes as soon as it has all its samples, instead of keeping them for readPasses().
     * With `progressive: false`, no pass takes a full-size image, which suits large prints. The arrays
     * are yours to keep.
     */
    onTile?: (tile: RenderPasses) => void;
}
export interface Renderer {
    /** Queue tile samples, up to two at a time. Return true once the final canvas draw is ready for capture. */
    step(): boolean;
    /**
     * Copy the passes, for the whole image or one region. Works at any time before dispose(), and gives
     * the last finished sweep of each tile. It waits for queued work, so call it between sweeps, not at every step.
     */
    readPasses(region?: Partial<PassRegion>): RenderPasses;
    /**
     * Show a beauty pass that has been changed outside the renderer, with the artwork's own displayTransform and
     * postShader. It takes the layout that readPasses() returns, including the fourth channel. Call it once
     * for the whole image or once for each region. Later steps draw over it.
     */
    present(beauty: Float32Array, region?: Partial<PassRegion>): void;
    dispose(): void;
}
/** Render to a dedicated WebGL 2 context at its initial drawing-buffer size. */
export declare function createRenderer(GL: WebGL2RenderingContext, options: RenderOptions): Renderer;
