import {GLResources} from './gl-resources';
import {MAX_GLSL_INT, type Bounces} from './bounces.js';
import {CONTEXT_ATTRIBUTES} from './context.js';
import {OLD_RENDERER, rejectOldNames, rejectUnknownNames, settingNames} from './old-names.js';
import {placeStereo, stereoSize, type StereoSettings} from './stereo.js';
import {checkRayMarchingNames, type RayMarching} from './ray-marching.js';
import {checkRegion, type RenderRegion} from './region.js';
import {collectPasses, countRenders, planPasses, resolveRegion, type ImageName, type PassName, type PassRegion, type RenderPasses} from './render-passes.js';
import {makeAdaptiveRender, planParts} from './adaptive-render.js';
import {BLOCK_SIZE, leastSamples} from './adaptive-sampling.js';
import {makeDrawPass} from './passes/draw';
import {makeBlocksPass} from './passes/blocks.js';
import {makeViewPass} from './passes/view';
import {canWriteImages} from './webgl.js';
import {renderBuckets} from './render-buckets';
import {resolveScene, type Scene} from './scene.js';
import {absentLight, makeShaders, readsPhoto, type Display, type ShaderDefines, type Shaders} from './shaders.js';
import {makeSkyLight} from './sky-light.js';
import {findSkySuns} from './sky-suns.js';
import {FIRST_FREE_UNIT, loadTextures} from './textures.js';
import {takesOneSweep, tileSamples} from './tile-schedule';

// Tile samples queued on the GPU at once. The second starts while the page waits for its next
// frame. More gains nothing on real scenes and makes the computer less responsive.
const STEPS_IN_FLIGHT = 2;

/** What `debugView` can show, and the macro that turns each on in the shaders. */
const DEBUG_VIEWS = {
    normals: 'DEBUG_DRAW_NORMALS', matIDs: 'DEBUG_DRAW_MATIDS', facing: 'DEBUG_DRAW_FACING',
    steps: 'DEBUG_DRAW_STEPS', exhausted: 'DEBUG_DRAW_EXHAUSTED', tiles: 'DEBUG_DRAW_TILES',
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

const OPTION_NAMES = settingNames<RenderOptions>({
    scene: true, maxSamples: true, minSamples: true, noiseThreshold: true, tileSize: true, progressive: true, stereo: true, rayMarching: true,
    minBounces: true, maxBounces: true, exposure: true, displayTransform: true, postShader: true, glslLibrary: true, defines: true, debugView: true,
    onProgress: true, passes: true, onTile: true, exportEvery: true, onExport: true, region: true,
});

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
    present(beauty: Float32Array, options?: Partial<PassRegion> & {exposure?: number}): void;
    /**
     * The samples that each block of pixels has, and the noise that's left in it, on the scale of noiseThreshold. Blocks
     * count from the lower left. Undefined if every pixel gets all samples.
     */
    readNoise(): BlockNoise | undefined;
    /** Stop, and free everything that the GPU holds. Only needed with step(), or to stop render() early. */
    dispose(): void;
}

type Canvas = HTMLCanvasElement | OffscreenCanvas;

function scaleForExposure(exposure: number, debugView?: DebugView) {
    if (!Number.isFinite(exposure)) throw Error(`exposure must be a finite number, received ${String(exposure)}`);
    return debugView ? 1 : 2 ** exposure;
}

/** The canvas's WebGL context, made the way that rendering needs it. */
function getContext(canvas: Canvas) {
    if (typeof canvas?.getContext !== 'function') throw Error('createRenderer needs a canvas. It makes the WebGL context itself');
    const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES) as WebGL2RenderingContext | null;
    if (!gl) throw Error('Rendering requires WebGL 2, and a canvas without another kind of context');
    // A context that was there before keeps the attributes that it was made with.
    if (gl.getContextAttributes()?.preserveDrawingBuffer === false) {
        throw Error('The canvas already has a WebGL context without preserveDrawingBuffer, which could lose the finished picture. Pass a canvas without a context');
    }
    if (!gl.getExtension('EXT_color_buffer_float')) throw Error('Rendering requires floating-point color buffers');
    return gl;
}

/** The shaders' macros, with the one that turns on the debug view. */
function resolveDefines({defines = {}, debugView}: RenderOptions): ShaderDefines {
    for (const [view, macro] of Object.entries(DEBUG_VIEWS)) {
        if (defines[macro] !== undefined && defines[macro] !== false) throw Error(`defines.${macro} is now debugView: '${view}'`);
    }
    if (debugView === undefined) return defines;
    if (!Object.keys(DEBUG_VIEWS).includes(debugView)) throw Error(`debugView must be ${Object.keys(DEBUG_VIEWS).join(', ')}, received ${debugView}`);
    return {...defines, [DEBUG_VIEWS[debugView]]: true};
}

/** Let the page handle what came in. Without a timer, because a hidden page delays those. */
const nextTask = () => new Promise<void>(resolve => {
    const {port1, port2} = new MessageChannel();
    port1.onmessage = () => {
        port1.close();
        resolve();
    };
    port2.postMessage(0);
});

/**
 * A wait for the GPU to finish everything that it was sent. Reading a pixel only waits for the draws that made it, and on
 * Metal a pixel of the canvas waits for none of the samples. So this clears a pixel of its own, which is last in line, and
 * reads that one.
 */
function makeGPUWait(resources: GLResources) {
    const {gl} = resources, target = resources.framebuffer(), storage = resources.renderbuffer(), pixel = new Uint8Array(4);
    gl.bindRenderbuffer(gl.RENDERBUFFER, storage);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 1, 1);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, storage);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return () => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
}

/**
 * The wait between two steps of render(), which lets the page react. A page that is shown waits for its next frame. A hidden
 * page gets no frames, and its timers run once a second at most, and later once a minute, which would all but stop the render.
 * So there, the wait is for the GPU itself. That holds up the page for as long as the queued draws take, while nobody looks at it.
 */
function makePause(resources: GLResources) {
    let waitForGPU: (() => void) | undefined;
    return () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
            // Nothing can be made in a lost context. The next step reports that.
            if (!resources.gl.isContextLost()) (waitForGPU ??= makeGPUWait(resources))();
            return nextTask();
        }
        return new Promise<void>(resolve => {
            // Not every worker has animation frames, and a frame can take long to come.
            if (typeof requestAnimationFrame !== 'function') return void setTimeout(resolve);
            const go = () => {
                clearTimeout(timer);
                cancelAnimationFrame(frame);
                resolve();
            };
            const timer = setTimeout(go, 100), frame = requestAnimationFrame(go);
        });
    };
}

/**
 * Render a scene to a canvas. The picture has the size of the canvas, which has to stay the same until the render ends. With `region`
 * or `stereo`, the canvas takes the size that they need.
 */
export function createRenderer(canvas: Canvas, options: RenderOptions = {}): Renderer {
    rejectOldNames(options, OLD_RENDERER);
    rejectUnknownNames(options, OPTION_NAMES, '', 'createRenderer');
    checkRayMarchingNames(options.rayMarching);
    const {
        maxSamples: samples = 1024, minSamples = 64, noiseThreshold = 1, tileSize = 512, progressive = true, region, stereo,
        minBounces, maxBounces, rayMarching, exposure = 0, displayTransform, postShader, glslLibrary, debugView, onProgress, passes = [], onTile, exportEvery, onExport,
    } = options;
    // uSample is a GLSL int.
    if (!Number.isSafeInteger(samples) || samples < 1 || samples > MAX_GLSL_INT) {
        throw Error(`maxSamples must be an integer from 1 to ${MAX_GLSL_INT}, received ${samples}`);
    }
    if (!Number.isSafeInteger(minSamples) || minSamples < 1) throw Error(`minSamples must be a positive integer, received ${minSamples}`);
    if (!(noiseThreshold >= 0 && Number.isFinite(noiseThreshold))) throw Error(`noiseThreshold must be 0 or more, received ${noiseThreshold}`);
    const exposureScale = scaleForExposure(exposure, debugView);
    if (onTile && !passes.length) throw Error("onTile needs passes to hand over, such as passes: ['beauty']");
    if (exportEvery !== undefined && (!Number.isSafeInteger(exportEvery) || exportEvery < 1)) throw Error(`exportEvery must be a positive integer, received ${exportEvery}`);
    if (!exportEvery !== !onExport) throw Error('exportEvery and onExport need each other: one says how often to export, the other takes the passes');
    if (exportEvery && !passes.length) throw Error("exportEvery needs passes to export, such as passes: ['beauty']");
    if (exportEvery && onTile) throw Error('exportEvery and onTile cannot be combined, because onTile keeps no passes of the whole image');
    const defines = resolveDefines(options), scene = resolveScene(options.scene);

    // With so few samples, no part could stop early.
    const least = leastSamples(minSamples), stopsEarly = noiseThreshold > 0 && samples > least;
    // Exports need the whole picture at once.
    const tileByTile = !progressive && !exportEvery;

    if (region) checkRegion(region);
    const size = region ?? (stereo && stereoSize(stereo));
    const GL = getContext(canvas);
    if (size && (canvas.width !== size.width || canvas.height !== size.height)) Object.assign(canvas, {width: size.width, height: size.height});
    const plan = planPasses(passes, scene.aovs, {absent: absentLight(scene, glslLibrary), fits: count => canWriteImages(GL, count)});
    const {images, draws} = plan;
    const keep = onTile ? [] : images.filter(name => name !== 'beauty' || passes.includes('beauty'));
    const resolution = {width: GL.drawingBufferWidth, height: GL.drawingBufferHeight};
    // Above its size limit, the browser quietly makes the drawing buffer smaller than the canvas, often with other proportions.
    if (resolution.width < canvas.width || resolution.height < canvas.height) {
        throw Error(`The canvas is ${canvas.width}×${canvas.height} pixels, but the browser only gave it a drawing buffer of ${resolution.width}×${resolution.height}. Use a smaller canvas, or render the picture in regions.`);
    }
    // What the canvas shows of the whole picture.
    const shown: RenderRegion = region ?? {x: 0, y: 0, ...resolution, fullWidth: resolution.width, fullHeight: resolution.height};
    const fullResolution = {width: shown.fullWidth, height: shown.fullHeight};
    const {camera, view: stereoView} = stereo ? placeStereo(stereo, scene.camera, fullResolution) : {camera: scene.camera, view: undefined};
    const buckets = renderBuckets(resolution, tileSize, shown, stopsEarly ? BLOCK_SIZE : 1);
    if (!buckets.length) throw Error('Invalid tile count');
    const {parts, largest} = planParts(resolution, buckets, tileByTile);

    const resources = new GLResources(GL);
    let SHADERS: Shaders;
    let draw: ReturnType<typeof makeDrawPass>;
    let view: ReturnType<typeof makeViewPass>;
    let blocks: ReturnType<typeof makeBlocksPass> | undefined;
    try {
        // The sky may read textures, so they come first.
        const firstUnit = FIRST_FREE_UNIT + draws[0].length - 1;
        const textures = loadTextures(resources, scene.textures, firstUnit);
        const sky = readsPhoto(scene.environment, glslLibrary)
            ? makeSkyLight(resources, firstUnit + Object.keys(scene.textures ?? {}).length, scene, glslLibrary, defines, textures) : undefined;
        const lights = [...scene.lights, ...sky ? [] : findSkySuns(GL, scene, glslLibrary, defines, textures)];
        SHADERS = makeShaders({...scene, lights}, {minBounces, maxBounces, ...rayMarching}, {displayTransform, postShader}, glslLibrary, defines, plan, sky?.light, stopsEarly ? BLOCK_SIZE : undefined);
        draw = makeDrawPass({
            textures: sky ?? textures, resources, SHADERS, resolution, fullResolution, camera, stereo: stereoView, tileSize: buckets[0].size,
            keepSweepHistory: !stopsEarly && buckets.length > 1 && !takesOneSweep(samples, progressive, exportEvery), draws, keep, blockSize: stopsEarly ? BLOCK_SIZE : undefined, tileByTile,
        });
        view = makeViewPass({resources, SHADERS, region: shown, exposureScale});
        if (stopsEarly) blocks = makeBlocksPass({resources, SHADERS, region: shown, exposureScale, tileSize: buckets[0].size, blockSize: BLOCK_SIZE, largest, keepsBeauty: !!exportEvery});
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

    const schedule = tileSamples(buckets, samples, progressive, exportEvery);
    // Each tile sample fences its GPU work. Once STEPS_IN_FLIGHT fences are pending, the next sample
    // waits for the oldest without blocking the page. The final fence marks the canvas ready.
    const pending: {fence: WebGLSync; final: boolean; count: number; queued: number}[] = [];
    // Samples per pixel in each tile's last finished sweep.
    const finished = buckets.map(() => 0);
    let submittedFinal = false;
    let captureReady = false;
    // An export starts once the draws before it have finished. No others are queued until it's over.
    let exporting: 'no' | 'due' | 'busy' = 'no';
    let exportFailure: {error: unknown} | undefined;
    // Ends the wait of render() for an export that takes its time.
    let wake = () => {};
    let disposed = false;
    let rendering: Promise<RenderPasses> | undefined;
    // Whether render() has got to the end.
    let rendered = false;

    const adaptive = blocks && makeAdaptiveRender({
        draw, view, blocks, buckets, parts, canvas: resolution, corner: shown,
        settings: {samples, least, noiseThreshold, tileByTile, exportEvery, handsOver: !!onTile},
    });
    // Whether nothing can be queued until the noise of the last round is known.
    let measuring = false;
    let reported = 0;

    function report({done, sweeps}: RenderProgress) {
        reported = done;
        onProgress?.({done, sweeps});
    }

    function submitAdaptive({steps, progress}: NonNullable<typeof adaptive>) {
        const step = steps.next();
        if (step.done) {
            submittedFinal = true;
            // The last look at the noise can end the render earlier than expected.
            if (reported < 1) report(progress);
            return;
        }
        const {work, waits, exports, finishedTile} = step.value;
        const fence = GL.fenceSync(GL.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!fence) throw Error('Could not fence the draw');
        pending.push({fence, final: false, count: work, queued: performance.now()});
        GL.flush();
        measuring = !!waits;
        if (exports) exporting = 'due';
        report(progress);
        if (finishedTile !== undefined && !disposed) handOver(finishedTile, (image, area) => draw.readBlocks(image, area));
    }

    /** Give a tile that has all its samples to onTile. */
    function handOver(tileIndex: number, read: (image: ImageName, area: PassRegion) => Float32Array) {
        const {x, y, size} = buckets[tileIndex];
        const area = {x, y, width: Math.min(size, resolution.width - x), height: Math.min(size, resolution.height - y)};
        const collected = collectPasses(plan, image => read(image, area));
        assertNoError('read a tile');
        const place = {...area, x: shown.x + x, y: shown.y + y}, samples = reached(tileIndex);
        onTile!({...place, samples, tiles: [{...place, samples}], ...collected});
    }

    /** Samples per pixel in a tile's last finished sweep, or the most of its blocks. */
    const reached = (tileIndex: number) => adaptive ? adaptive.reached(tileIndex) : finished[tileIndex];

    function hasInitialSize() {
        return GL.drawingBufferWidth === resolution.width && GL.drawingBufferHeight === resolution.height;
    }

    function dispose() {
        if (disposed) return;
        disposed = true;
        wake();
        try {
            if (!GL.isContextLost() && hasInitialSize()) view.finishPreview();
        } finally {
            for (const {fence} of pending) GL.deleteSync(fence);
            resources.dispose();
        }
    }

    function submit() {
        const step = schedule.next();
        if (step.done) throw Error('Render schedule ended without a completed GPU fence');
        const {bucket, present, sample, tileIndex, first, restoreHistory, saveHistory, taken, final} = step.value;
        const tileTexture = draw.execute({bucket, sample, restoreHistory, saveHistory: saveHistory || (keep.length > 0 && present)});
        if (present) {
            finished[tileIndex] = sample;
            if (first && tileIndex === 0) {
                GL.clearColor(0, 0, 0, 1);
                GL.clear(GL.COLOR_BUFFER_BIT);
            }
            view.execute(bucket, tileTexture, tileIndex === buckets.length - 1);
        }
        const fence = GL.fenceSync(GL.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!fence) throw Error('Could not fence tile draw');
        pending.push({fence, final, count: 1, queued: performance.now()});
        submittedFinal = final;
        if (exportEvery && present && tileIndex === buckets.length - 1 && (final || sample % exportEvery === 0)) exporting = 'due';
        GL.flush();
        report({done: taken / (samples * buckets.length), sweeps: Math.floor(taken / buckets.length)});
        if (onTile && !disposed && sample === samples) handOver(tileIndex, (image, {width, height}) => draw.readTile(image, width, height));
    }

    function assertUsable() {
        if (rendered) throw Error('render() has finished and cleaned up. It returns the passes, as in const {beauty} = await renderer.render()');
        if (disposed) throw Error('Renderer has been disposed');
        if (GL.isContextLost()) {
            throw Error('WebGL context lost during render. A long tile draw can trigger a GPU reset; try a smaller tileSize.');
        }
        if (!hasInitialSize()) {
            const message = `Drawing buffer resized from ${resolution.width}×${resolution.height} to ${GL.drawingBufferWidth}×${GL.drawingBufferHeight} during render`;
            dispose();
            throw Error(message);
        }
    }

    /** From a place in the whole picture to one on the canvas. */
    const onCanvas = (area: PassRegion): PassRegion => ({...area, x: area.x - shown.x, y: area.y - shown.y});

    function assertNoError(task: string) {
        const error = GL.getError();
        if (error !== GL.NO_ERROR) throw Error(`Could not ${task} (WebGL 0x${error.toString(16)})`);
    }

    function readPasses(region?: Partial<PassRegion>): RenderPasses {
        assertUsable();
        if (onTile) throw Error('Nothing to read. onTile takes the passes as each tile finishes, so none are kept');
        if (!keep.length) throw Error("Nothing to read. List what to keep when creating the renderer, such as passes: ['beauty']");
        return collect(resolveRegion('readPasses', shown, region));
    }

    /** What has been kept for one region. Without any passes, only which samples it has. */
    function collect(area: PassRegion): RenderPasses {
        const tiles = buckets.flatMap((bucket, i) => {
            const left = shown.x + bucket.x, bottom = shown.y + bucket.y;
            const x = Math.max(area.x, left), y = Math.max(area.y, bottom);
            const width = Math.min(area.x + area.width, left + bucket.size) - x;
            const height = Math.min(area.y + area.height, bottom + bucket.size) - y;
            return width > 0 && height > 0 ? [{x, y, width, height, samples: reached(i)}] : [];
        });
        const collected = keep.length ? collectPasses(plan, image => draw.readKept(image, onCanvas(area))) : {aovs: {}};
        assertNoError('read the passes');
        // Tiles that stopped early are done, but one without samples isn't.
        const counts = tiles.map(tile => tile.samples), samples = adaptive && !counts.includes(0) ? Math.max(...counts) : Math.min(...counts);
        return {...area, samples, tiles, ...collected};
    }

    function runExport() {
        exporting = 'busy';
        const finish = () => {
            exporting = 'no';
            wake();
        };
        try {
            const result = onExport!(readPasses()) as PromiseLike<unknown> | undefined;
            if (typeof result?.then !== 'function') return finish();
            result.then(finish, error => {
                exportFailure = {error};
                wake();
                // step() reports it, but nothing calls that after dispose().
                if (disposed) throw error;
            });
        } catch (error) {
            exportFailure = {error};
            throw error;
        }
    }

    function step() {
        assertUsable();
        if (captureReady) return true;
        if (exportFailure) throw exportFailure.error;
        if (exporting === 'busy') return false;
        const finishedDraws: typeof pending = [];
        while (pending.length) {
            const {fence, final} = pending[0];
            const status = GL.clientWaitSync(fence, 0, 0);
            if (status === GL.TIMEOUT_EXPIRED) break;
            if (status !== GL.ALREADY_SIGNALED && status !== GL.CONDITION_SATISFIED) {
                throw Error(final ? 'Could not verify final canvas draw' : 'Could not verify tile draw');
            }
            GL.deleteSync(fence);
            finishedDraws.push(pending.shift()!);
        }
        adaptive?.pacer.finished(finishedDraws, performance.now());
        if (!pending.length) measuring = false;
        if (exporting === 'due' && !pending.length) runExport();
        // A callback may dispose the renderer.
        while (!disposed && !submittedFinal && !measuring && exporting === 'no' && pending.length < STEPS_IN_FLIGHT) {
            if (adaptive) submitAdaptive(adaptive);
            else submit();
        }
        captureReady = !disposed && submittedFinal && exporting === 'no' && !pending.length;
        return captureReady;
    }

    /** Show a picture once render() has freed everything. This takes the shaders that turn light into display color again, just for that. */
    function showAfterwards(beauty: Float32Array, area: PassRegion, scale: number) {
        if (area.width !== shown.width || area.height !== shown.height) throw Error('present: after render(), pass the light of the whole canvas');
        if (GL.isContextLost() || !hasInitialSize()) throw Error('present: the canvas has lost the picture, or has another size now');
        const own = new GLResources(GL);
        try {
            makeViewPass({resources: own, SHADERS, region: shown, exposureScale: scale}).showBeauty(beauty, onCanvas(area), buckets);
        } finally {
            own.dispose();
        }
    }

    async function renderToEnd() {
        const pause = makePause(resources);
        try {
            while (!step()) {
                // Nothing is drawn during an export, so there is no frame or draw to wait for.
                await (exporting === 'busy' ? new Promise<void>(resolve => { wake = resolve; }) : pause());
                // The name that the web gives to a task that was stopped on request, as fetch() does.
                if (disposed) throw Object.assign(Error('dispose() stopped the render'), {name: 'AbortError'});
            }
            const passes = collect(resolveRegion('render', shown));
            rendered = true;
            return passes;
        } finally {
            dispose();
        }
    }

    return {
        renders: countRenders(plan),
        render: () => rendering ??= renderToEnd(),
        step,
        readPasses,
        readNoise() {
            return adaptive && {blockSize: BLOCK_SIZE, columns: adaptive.grid.width, rows: adaptive.grid.height, samples: adaptive.samples.slice(), noise: adaptive.noise.slice()};
        },
        present(beauty, options = {}) {
            if (!rendered) assertUsable();
            const {exposure: stops = exposure} = options;
            const scale = scaleForExposure(stops, debugView);
            const area = resolveRegion('present', shown, options);
            const expected = area.width * area.height * 4;
            if (!(beauty instanceof Float32Array) || beauty.length !== expected) {
                throw Error(`present: ${area.width} × ${area.height} pixels need a Float32Array of ${expected} values, received ${beauty?.length}`);
            }
            if (rendered) showAfterwards(beauty, area, scale);
            else view.showBeauty(beauty, onCanvas(area), buckets, scale);
            adaptive?.cover();
            assertNoError('present the picture');
        },
        dispose,
    };
}
