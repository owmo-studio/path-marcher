import {GLResources} from './gl-resources';
import {MAX_GLSL_INT, type BounceLimits} from './bounce-limits.js';
import type {PrintView} from './camera.js';
import type {MarchLimits} from './march-limits.js';
import {makeDrawPass} from './passes/draw';
import {makeViewPass} from './passes/view';
import {renderBuckets} from './render-buckets';
import {defineScene, type Scene} from './scene.js';
import {makeShaders, type PresentationOptions, type ShaderDefines} from './shaders.js';
import {countSweeps, tileSamples} from './tile-schedule';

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
export function createRenderer(GL: WebGL2RenderingContext, options: RenderOptions): Renderer {
    const {samples, tileSize = 512, progressive = true, printView, bounceLimits, marchLimits, onProgress} = options;
    if (!GL.getExtension('EXT_color_buffer_float')) throw Error('Rendering requires floating-point color buffers');
    // uSample is a GLSL int.
    if (!Number.isSafeInteger(samples) || samples < 1 || samples > MAX_GLSL_INT) {
        throw Error(`samples must be an integer from 1 to ${MAX_GLSL_INT}, received ${samples}`);
    }
    const samplesPerTile = samples;

    const scene = defineScene(options.scene);
    const SHADERS = makeShaders(scene, {...bounceLimits, ...marchLimits}, options.presentation, options.glslLibrary, options.defines);
    const resolution = {width: GL.drawingBufferWidth, height: GL.drawingBufferHeight};
    const buckets = renderBuckets(resolution, tileSize);
    if (!buckets.length) throw Error('Invalid tile count');

    const resources = new GLResources(GL);
    let draw: ReturnType<typeof makeDrawPass>;
    let view: ReturnType<typeof makeViewPass>;
    try {
        draw = makeDrawPass({
            resources, SHADERS, resolution, camera: scene.camera, printView, tileSize: buckets[0].size,
            keepSweepHistory: progressive && samplesPerTile > 1 && buckets.length > 1,
        });
        view = makeViewPass({resources, SHADERS});
        const error = GL.getError();
        if (error !== GL.NO_ERROR) throw Error(`WebGL setup failed (0x${error.toString(16)})`);
    } catch (error) {
        resources.dispose();
        // A failed allocation can both return null and set GL error flags. Report those
        // flags here so they do not reject a subsequent setup on the same context.
        const flags: string[] = [];
        for (let code = GL.getError(); code !== GL.NO_ERROR; code = GL.getError()) {
            flags.push(`0x${code.toString(16)}`);
        }
        if (flags.length) {
            const message = error instanceof Error ? error.message : String(error);
            throw Error(`${message} (WebGL ${flags.join(', ')})`);
        }
        throw error;
    }

    const schedule = tileSamples(buckets, samplesPerTile, progressive);
    const totalSweeps = countSweeps(samplesPerTile, progressive);
    // Each step fences its GPU work. The next step waits for it without blocking the page,
    // so one step is in flight at a time. The fence after the final step marks the canvas ready.
    let fence: WebGLSync | null = null;
    let fenceIsFinal = false;
    let captureReady = false;
    let disposed = false;

    function hasInitialSize() {
        return GL.drawingBufferWidth === resolution.width && GL.drawingBufferHeight === resolution.height;
    }

    function dispose() {
        if (disposed) return;
        disposed = true;
        try {
            if (!GL.isContextLost() && hasInitialSize()) view.finishPreview();
        } finally {
            if (fence) GL.deleteSync(fence);
            resources.dispose();
        }
    }

    return {
        step(elapsedTimeMs: number): boolean {
            if (disposed) throw Error('Renderer has been disposed');
            if (GL.isContextLost()) {
                throw Error('WebGL context lost during render. A long tile draw can trigger a GPU reset; try a smaller tileSize.');
            }
            if (!hasInitialSize()) {
                const message = `Drawing buffer resized from ${resolution.width}×${resolution.height} to ${GL.drawingBufferWidth}×${GL.drawingBufferHeight} during render`;
                dispose();
                throw Error(message);
            }
            if (captureReady) return true;
            if (fence) {
                const status = GL.clientWaitSync(fence, 0, 0);
                if (status === GL.TIMEOUT_EXPIRED) return false;
                if (status !== GL.ALREADY_SIGNALED && status !== GL.CONDITION_SATISFIED) {
                    throw Error(fenceIsFinal ? 'Could not verify final canvas draw' : 'Could not verify tile draw');
                }
                GL.deleteSync(fence);
                fence = null;
                if (fenceIsFinal) {
                    captureReady = true;
                    return true;
                }
            }

            const step = schedule.next();
            if (step.done) throw Error('Render schedule ended without a completed GPU fence');
            const {bucket, present, sample, tileIndex, sweep, sweepStart, sweepEnd, final} = step.value;
            const tileTexture = draw.execute({...step.value, elapsedTime: elapsedTimeMs});
            if (present) {
                if (sweep === 1 && tileIndex === 0) {
                    GL.clearColor(0, 0, 0, 1);
                    GL.clear(GL.COLOR_BUFFER_BIT);
                }
                view.execute(bucket, tileTexture, tileIndex === buckets.length - 1);
            }
            fence = GL.fenceSync(GL.SYNC_GPU_COMMANDS_COMPLETE, 0);
            if (!fence) throw Error('Could not fence tile draw');
            fenceIsFinal = final;
            GL.flush();
            onProgress?.({sample, samplesPerTile, tileIndex, tileCount: buckets.length, sweep, totalSweeps, sweepStart, sweepEnd});
            return false;
        },
        dispose,
    };
}
