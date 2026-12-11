import { type BounceLimits } from './bounce-limits.js';
import type { PrintView } from './camera.js';
import type { MarchLimits } from './march-limits.js';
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
}
export interface Renderer {
    /** Draw at most one tile sample. Return true once the final canvas draw is ready for capture. */
    step(elapsedTimeMs: number): boolean;
    dispose(): void;
}
/** Render to a dedicated WebGL 2 context at its initial drawing-buffer size. */
export declare function createRenderer(GL: WebGL2RenderingContext, options: RenderOptions): Renderer;
