import { type BounceLimits } from './bounce-limits.js';
import type { PrintView } from './camera.js';
import type { MarchLimits } from './march-limits.js';
import { type OutputName, type OutputRegion, type RenderOutputs } from './outputs.js';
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
    progressive?: boolean;
    printView?: PrintView;
    bounceLimits?: BounceLimits;
    marchLimits?: MarchLimits;
    presentation?: PresentationOptions;
    /** GLSL macros and functions shared by the draw, view and post passes, such as a host's shorthand. */
    glslLibrary?: string;
    /** Preprocessor macros for every pass, such as {DEBUG_DRAW_NORMALS: true}. false leaves one undefined. */
    defines?: ShaderDefines;
    onProgress?: (progress: RenderProgress) => void;
    /**
     * What to keep for readOutputs(): 'light', 'albedo', 'normal', 'depth' and 'custom'. Left out, nothing
     * extra is kept. Each image takes 16 bytes a pixel. A progressive render with several tiles already
     * keeps the light, `normal` and `depth` share one, and `depth` also needs the one that holds `albedo`.
     */
    outputs?: OutputName[];
    /**
     * Take each tile's outputs as soon as it has all its samples, instead of keeping them for readOutputs().
     * With `progressive: false`, no output takes a full-size image, which suits large prints. The arrays
     * are yours to keep.
     */
    onTile?: (tile: RenderOutputs) => void;
}
export interface Renderer {
    /** Queue tile samples, up to two at a time. Return true once the final canvas draw is ready for capture. */
    step(): boolean;
    /**
     * Copy the outputs, for the whole image or one region. Works at any time before dispose(), and gives
     * the last finished sweep of each tile. It waits for queued work, so call it between sweeps, not at every step.
     */
    readOutputs(region?: Partial<OutputRegion>): RenderOutputs;
    /**
     * Show light that has been changed outside the renderer, with the artwork's own displayTransform and
     * postShader. It takes the layout that readOutputs() returns, including the fourth channel. Call it once
     * for the whole image or once for each region. Later steps draw over it.
     */
    present(light: Float32Array, region?: Partial<OutputRegion>): void;
    dispose(): void;
}
/** Render to a dedicated WebGL 2 context at its initial drawing-buffer size. */
export declare function createRenderer(GL: WebGL2RenderingContext, options: RenderOptions): Renderer;
