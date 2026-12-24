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
     * Images to keep for readOutputs(). Left out, nothing extra is kept. 'light' takes 16 bytes a pixel,
     * which a progressive render with several tiles already uses.
     */
    outputs?: OutputName[];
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
