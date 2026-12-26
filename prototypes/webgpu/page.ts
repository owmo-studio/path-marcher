// Renders one scene with WebGL 2 or with the WebGPU prototype, and reports the picture and the time it took.
// @marcher is the source code to use, which browser.mjs picks: this checkout's, or another one to compare with.
import {CONTEXT_ATTRIBUTES, createRenderer, defineScene, type Scene} from '@marcher/path-marcher';
import {findSkySuns} from '@marcher/ts/sky-suns';
import {images} from '../../docs/scenes/index.js';
import {createPrototype, type PrototypeOptions} from './renderer';

export interface Job {
    scene: string;
    renderer: 'webgl' | PrototypeOptions['mode'];
    width: number;
    height: number;
    samples: number;
    tileSize: number;
    /** Return the linear picture too. */
    picture?: boolean;
    options?: Partial<PrototypeOptions>;
    /** Settings to add to the scene, such as bounds, and to its limits. */
    extra?: object;
    limits?: object;
    /** For WebGL. */
    samplesPerDraw?: number;
}

type Exported = {scene: Partial<Scene>; glslLibrary?: string; limits?: PrototypeOptions['limits']; bounds?: object};

// Scenes come from the documentation, or from scenes/*.json, as README.md explains.
async function findScene(name: string): Promise<Exported> {
    if (name === 'default') return {scene: {}};
    const image = (images as Record<string, {scene: Partial<Scene>; options?: {bounceLimits?: object; marchLimits?: object}}>)[name];
    if (image) return {scene: image.scene, limits: {...image.options?.bounceLimits, ...image.options?.marchLimits}};
    const answer = await fetch(`./scenes/${name}.json`);
    if (!answer.ok || !answer.headers.get('content-type')?.includes('json')) throw Error(`No scene called ${name}`);
    return answer.json();
}

const encode = async (pixels: Float32Array) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([pixels as Float32Array<ArrayBuffer>]));
});

function makeContext(width: number, height: number) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES);
    if (!gl?.getExtension('EXT_color_buffer_float')) throw Error('No WebGL 2 with float pictures');
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return {gl, name: String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), close: () => gl.getExtension('WEBGL_lose_context')?.loseContext()};
}

async function runWebGL({width, height, samples, tileSize, picture, samplesPerDraw = 1}: Job, {scene, glslLibrary, limits}: Exported) {
    const {gl, name, close} = makeContext(width, height);
    const before = performance.now();
    const {rouletteDepth, maxSurfaceHits, ...marchLimits} = limits ?? {};
    const renderer = createRenderer(gl, {
        scene, samples, tileSize, samplesPerDraw, progressive: false, glslLibrary, marchLimits, bounceLimits: {rouletteDepth, maxSurfaceHits},
        passes: picture ? ['beauty'] : [],
        onProgress: () => { queued.push(performance.now()); },
    });
    const queued: number[] = [];
    try {
        const start = performance.now();
        const channel = new MessageChannel();
        const turn = () => new Promise(resolve => { channel.port1.onmessage = resolve; channel.port2.postMessage(0); });
        while (!renderer.step()) await turn();
        const done = performance.now();
        // The driver finishes compiling at the first draw, so leave that one out, and count it as long as the
        // others of its tile. Two draws are queued at once, so each time here is when the last but one was done.
        const draws = Math.ceil(samples / samplesPerDraw), first = queued[2], tileDone = queued[draws + 1] ?? done;
        const seconds = draws > 1 && first ? (done - first + (tileDone - first) / (draws - 1)) / 1000 : (done - start) / 1000;
        return {gpu: name, seconds, setup: ((draws > 1 && first || start) - before) / 1000, picture: picture ? await encode(renderer.readPasses().beauty!) : undefined};
    } finally {
        renderer.dispose();
        close();
    }
}

let device: Promise<{device: GPUDevice; name: string}> | undefined;
const problems: string[] = [];
const openDevice = () => device ??= (async () => {
    const adapter = await navigator.gpu?.requestAdapter({powerPreference: 'high-performance'});
    if (!adapter) throw Error('No WebGPU');
    const {maxStorageBufferBindingSize, maxBufferSize} = adapter.limits;
    const device = await adapter.requestDevice({
        requiredLimits: {maxStorageBufferBindingSize, maxBufferSize}, requiredFeatures: adapter.features.has('timestamp-query') ? ['timestamp-query'] : [],
    });
    device.addEventListener('uncapturederror', event => problems.push((event as GPUUncapturedErrorEvent).error.message));
    device.lost.then(({message}) => problems.push(`Lost the GPU: ${message}`));
    const {vendor, architecture, description} = adapter.info;
    return {device, name: [vendor, architecture, description].filter(Boolean).join(' ')};
})();

async function runWebGPU({renderer: mode, width, height, samples, tileSize, picture, options}: Job, {scene, glslLibrary, limits}: Exported) {
    const {device, name} = await openDevice();
    // The WebGL renderer looks for suns when it starts. Use the same ones.
    const whole = defineScene(scene), {gl, close} = makeContext(16, 16);
    const lights = [...whole.lights ?? [], ...findSkySuns(gl, whole, glslLibrary)];
    close();
    const before = performance.now();
    const renderer = await createPrototype(device, {scene: {...whole, lights}, width, height, samples, tileSize, glslLibrary, limits, mode: mode as PrototypeOptions['mode'], ...options});
    try {
        const start = performance.now();
        await renderer.render();
        const seconds = (performance.now() - start) / 1000;
        const pixels = picture ? await encode(await renderer.readBeauty()) : undefined;
        if (problems.length) throw Error(problems.splice(0).join('\n'));
        return {gpu: name, seconds, setup: (start - before) / 1000, ...renderer.milliseconds, ...renderer.counters(), picture: pixels};
    } finally {
        renderer.destroy();
    }
}

declare global {
    interface Window { run(job: Job): Promise<unknown>; ready: boolean }
}
window.run = async job => {
    const found = await findScene(job.scene), scene = {...found, limits: {...found.limits, ...job.limits}, scene: {...found.scene, ...found.bounds && {bounds: found.bounds}, ...job.extra}};
    return job.renderer === 'webgl' ? runWebGL(job, scene) : runWebGPU(job, scene);
};
window.ready = true;
