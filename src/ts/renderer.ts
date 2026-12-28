import {GLResources} from './gl-resources';
import {MAX_GLSL_INT, type BounceLimits} from './bounce-limits.js';
import type {PrintView} from './camera.js';
import {placeStereo, type StereoSettings} from './stereo.js';
import type {MarchLimits} from './march-limits.js';
import {placeCanvas, type RenderRegion} from './region.js';
import {collectPasses, countRenders, planPasses, resolveRegion, type ImageName, type PassName, type PassRegion, type RenderPasses} from './render-passes.js';
import {makeAdaptiveRender, planParts} from './adaptive-render.js';
import {BLOCK_SIZE, leastSamples} from './adaptive-sampling.js';
import {makeDrawPass} from './passes/draw';
import {makeBlocksPass} from './passes/blocks.js';
import {makeViewPass} from './passes/view';
import {canWriteImages} from './webgl.js';
import {renderBuckets} from './render-buckets';
import {defineScene, type Scene} from './scene.js';
import {absentLight, makeShaders, readsPhoto, type PresentationOptions, type ShaderDefines} from './shaders.js';
import {makeSkyLight} from './sky-light.js';
import {findSkySuns} from './sky-suns.js';
import {FIRST_FREE_UNIT, loadTextures} from './textures.js';
import {countSweeps, makeDrawPacer, tileSamples} from './tile-schedule';

// Tile samples queued on the GPU at once. The second starts while the page waits for its next
// frame. More gains nothing on real scenes and makes the computer less responsive.
const STEPS_IN_FLIGHT = 2;
// With several samples per draw, a ray marches this many steps before its neighbors can go on without it.
const MARCH_CHUNK = 64;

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
export function createRenderer(GL: WebGL2RenderingContext, options: RenderOptions): Renderer {
    const {samples, noiseThreshold = 1, minSamples = 64, tileSize = 512, progressive = true, stereo, bounceLimits, marchLimits, onProgress, passes = [], onTile, exportEvery, onExport} = options;
    if (!GL.getExtension('EXT_color_buffer_float')) throw Error('Rendering requires floating-point color buffers');
    // uSample is a GLSL int.
    if (!Number.isSafeInteger(samples) || samples < 1 || samples > MAX_GLSL_INT) {
        throw Error(`samples must be an integer from 1 to ${MAX_GLSL_INT}, received ${samples}`);
    }
    const {samplesPerDraw: requested = 1} = options;
    if (!Number.isSafeInteger(requested) || requested < 1) throw Error(`samplesPerDraw must be a positive integer, received ${requested}`);
    const samplesPerTile = samples;
    if (onTile && !passes.length) throw Error("onTile needs passes to hand over, such as passes: ['beauty']");
    if (exportEvery !== undefined && (!Number.isSafeInteger(exportEvery) || exportEvery < 1)) throw Error(`exportEvery must be a positive integer, received ${exportEvery}`);
    if (!exportEvery !== !onExport) throw Error('exportEvery and onExport need each other: one says how often to export, the other takes the passes');
    if (exportEvery && !passes.length) throw Error("exportEvery needs passes to export, such as passes: ['beauty']");
    if (exportEvery && onTile) throw Error('exportEvery and onTile cannot be combined, because onTile keeps no passes of the whole image');

    if (!(noiseThreshold >= 0 && Number.isFinite(noiseThreshold))) throw Error(`noiseThreshold must be 0 or more, received ${noiseThreshold}`);
    if (!Number.isSafeInteger(minSamples) || minSamples < 1) throw Error(`minSamples must be a positive integer, received ${minSamples}`);
    // With so few samples, no part could stop early.
    const least = leastSamples(minSamples), stopsEarly = noiseThreshold > 0 && samples > least;
    // Exports need the whole picture at once.
    const tileByTile = !progressive && !exportEvery;

    const scene = defineScene(options.scene);
    const samplesPerDraw = scene.fog || stopsEarly ? 1 : requested;
    const plan = planPasses(passes, scene.aovs, {absent: absentLight(scene, options.glslLibrary), fits: count => canWriteImages(GL, count)});
    const {images, draws} = plan;
    const keep = onTile ? [] : images.filter(name => name !== 'beauty' || passes.includes('beauty'));
    const resolution = {width: GL.drawingBufferWidth, height: GL.drawingBufferHeight};
    // Above its size limit, the browser quietly makes the drawing buffer smaller than the canvas, often with other proportions.
    if (resolution.width < GL.canvas.width || resolution.height < GL.canvas.height) {
        throw Error(`The canvas is ${GL.canvas.width}×${GL.canvas.height} pixels, but the browser only gave it a drawing buffer of ${resolution.width}×${resolution.height}. Use a smaller canvas.`);
    }
    const shown = placeCanvas(resolution, options.region);
    const fullResolution = {width: shown.fullWidth, height: shown.fullHeight};
    if (stereo && options.printView) throw Error('Use either stereo or printView. stereo already renders every view');
    const {camera, printView} = stereo ? placeStereo(stereo, scene.camera, fullResolution) : {camera: scene.camera, printView: options.printView};
    const buckets = renderBuckets(resolution, tileSize, shown, stopsEarly ? BLOCK_SIZE : 1);
    if (!buckets.length) throw Error('Invalid tile count');
    const {parts, largest} = planParts(resolution, buckets, tileByTile);

    const totalSweeps = countSweeps(samplesPerTile, progressive, exportEvery);
    const resources = new GLResources(GL);
    let draw: ReturnType<typeof makeDrawPass>;
    let view: ReturnType<typeof makeViewPass>;
    let blocks: ReturnType<typeof makeBlocksPass> | undefined;
    try {
        // The sky may read textures, so they come first.
        const firstUnit = FIRST_FREE_UNIT + draws[0].length - 1;
        const textures = loadTextures(resources, scene.textures, firstUnit);
        const sky = readsPhoto(scene.environment, options.glslLibrary)
            ? makeSkyLight(resources, firstUnit + Object.keys(scene.textures ?? {}).length, scene, options.glslLibrary, options.defines, textures) : undefined;
        const lights = [...scene.lights ?? [], ...sky ? [] : findSkySuns(GL, scene, options.glslLibrary, options.defines, textures)];
        const drawDefines = samplesPerDraw > 1 ? {MARCH_CHUNK, ...options.defines} : options.defines;
        const SHADERS = makeShaders({...scene, lights}, {...bounceLimits, ...marchLimits}, options.presentation, options.glslLibrary, drawDefines, plan, sky?.light, stopsEarly ? BLOCK_SIZE : undefined);
        draw = makeDrawPass({
            textures: sky ?? textures, resources, SHADERS, resolution, fullResolution, camera, printView, tileSize: buckets[0].size,
            keepSweepHistory: !stopsEarly && totalSweeps > 1 && buckets.length > 1, draws, keep, blockSize: stopsEarly ? BLOCK_SIZE : undefined, tileByTile,
        });
        view = makeViewPass({resources, SHADERS, region: shown});
        if (stopsEarly) blocks = makeBlocksPass({resources, SHADERS, region: shown, tileSize: buckets[0].size, blockSize: BLOCK_SIZE, largest, keepsBeauty: !!exportEvery});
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

    const pacer = makeDrawPacer(samplesPerDraw);
    const schedule = tileSamples(buckets, samplesPerTile, progressive, pacer.next, exportEvery);
    // Each tile sample fences its GPU work. Once STEPS_IN_FLIGHT fences are pending, the next sample
    // waits for the oldest without blocking the page. The final fence marks the canvas ready.
    const pending: {fence: WebGLSync; final: boolean; tileIndex: number; count: number; queued: number}[] = [];
    // Samples per pixel in each tile's last finished sweep.
    const finished = buckets.map(() => 0);
    let submittedFinal = false;
    let captureReady = false;
    // An export starts once the draws before it have finished. No others are queued until it's over.
    let exporting: 'no' | 'due' | 'busy' = 'no';
    let exportFailure: {error: unknown} | undefined;
    let disposed = false;

    const adaptive = blocks && makeAdaptiveRender({
        draw, view, blocks, buckets, parts, canvas: resolution, corner: shown,
        settings: {samples, least, noiseThreshold, tileByTile, exportEvery, handsOver: !!onTile},
    });
    // Whether nothing can be queued until the noise of the last round is known.
    let measuring = false;

    function submitAdaptive({steps, progress}: NonNullable<typeof adaptive>) {
        const step = steps.next();
        if (step.done) {
            submittedFinal = true;
            return;
        }
        const {work, waits, exports, finishedTile} = step.value;
        const fence = GL.fenceSync(GL.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!fence) throw Error('Could not fence the draw');
        pending.push({fence, final: false, tileIndex: 0, count: work, queued: performance.now()});
        GL.flush();
        measuring = !!waits;
        if (exports) exporting = 'due';
        const {round, part, start, end, done} = progress;
        onProgress?.({sample: end, samplesPerTile, tileIndex: part, tileCount: parts.length, sweep: round, totalSweeps: round, sweepStart: start, sweepEnd: end, done});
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
        const {bucket, present, sample, count, tileIndex, sweep, sweepStart, sweepEnd, final} = step.value;
        const tileTexture = draw.execute({...step.value, saveHistory: step.value.saveHistory || (keep.length > 0 && present)});
        if (present) {
            finished[tileIndex] = sample;
            if (sweep === 1 && tileIndex === 0) {
                GL.clearColor(0, 0, 0, 1);
                GL.clear(GL.COLOR_BUFFER_BIT);
            }
            view.execute(bucket, tileTexture, tileIndex === buckets.length - 1);
        }
        const fence = GL.fenceSync(GL.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!fence) throw Error('Could not fence tile draw');
        pending.push({fence, final, tileIndex, count, queued: performance.now()});
        submittedFinal = final;
        if (exportEvery && present && tileIndex === buckets.length - 1 && (final || sample % exportEvery === 0)) exporting = 'due';
        GL.flush();
        const done = ((sweepStart - 1) * buckets.length + (sweepEnd - sweepStart + 1) * tileIndex + sample - sweepStart + 1) / (samplesPerTile * buckets.length);
        onProgress?.({sample, samplesPerTile, tileIndex, tileCount: buckets.length, sweep, totalSweeps, sweepStart, sweepEnd, done});
        if (onTile && !disposed && sample === samplesPerTile) handOver(tileIndex, (image, {width, height}) => draw.readTile(image, width, height));
    }

    function assertUsable() {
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
        const area = resolveRegion('readPasses', shown, region);
        const tiles = buckets.flatMap((bucket, i) => {
            const left = shown.x + bucket.x, bottom = shown.y + bucket.y;
            const x = Math.max(area.x, left), y = Math.max(area.y, bottom);
            const width = Math.min(area.x + area.width, left + bucket.size) - x;
            const height = Math.min(area.y + area.height, bottom + bucket.size) - y;
            return width > 0 && height > 0 ? [{x, y, width, height, samples: reached(i)}] : [];
        });
        const collected = collectPasses(plan, image => draw.readKept(image, onCanvas(area)));
        assertNoError('read the passes');
        // Tiles that stopped early are done, but one without samples isn't.
        const counts = tiles.map(tile => tile.samples), samples = adaptive && !counts.includes(0) ? Math.max(...counts) : Math.min(...counts);
        return {...area, samples, tiles, ...collected};
    }

    function runExport() {
        exporting = 'busy';
        const finish = () => { exporting = 'no'; };
        try {
            const result = onExport!(readPasses()) as PromiseLike<unknown> | undefined;
            if (typeof result?.then !== 'function') return finish();
            result.then(finish, error => {
                exportFailure = {error};
                // step() reports it, but nothing calls that after dispose().
                if (disposed) throw error;
            });
        } catch (error) {
            exportFailure = {error};
            throw error;
        }
    }

    return {
        renders: countRenders(plan),
        readPasses,
        readNoise() {
            return adaptive && {blockSize: BLOCK_SIZE, columns: adaptive.grid.width, rows: adaptive.grid.height, samples: adaptive.samples.slice(), noise: adaptive.noise.slice()};
        },
        present(beauty, region) {
            assertUsable();
            const area = resolveRegion('present', shown, region);
            const expected = area.width * area.height * 4;
            if (!(beauty instanceof Float32Array) || beauty.length !== expected) {
                throw Error(`present: ${area.width} × ${area.height} pixels need a Float32Array of ${expected} values, received ${beauty?.length}`);
            }
            view.showBeauty(beauty, onCanvas(area), buckets);
            adaptive?.cover();
            assertNoError('present the picture');
        },
        step(): boolean {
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
            pacer.finished(finishedDraws, performance.now());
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
        },
        dispose,
    };
}
