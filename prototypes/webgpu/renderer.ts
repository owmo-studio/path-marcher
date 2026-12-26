// Two WebGPU renderers for one scene: today's path loop in a single compute shader, and the same work in stages.
import type {Scene} from '@marcher/ts/scene';
import type {BounceLimits} from '@marcher/ts/bounce-limits';
import type {MarchLimits} from '@marcher/ts/march-limits';
import {makeShaders} from '@marcher/ts/shaders';
import {directionNumbers} from '../../src/ts/sobol';
import {makeKernel, takeApart, type Kernel} from './translate';
import paths from './glsl/paths.glsl';
import startStage from './glsl/start.glsl';
import prepareStage from './glsl/prepare.glsl';
import marchStage from './glsl/march.glsl';
import surfaceStage from './glsl/surface.glsl';
import endStage from './glsl/end.glsl';
import singleShader from './glsl/single.glsl';

export interface PrototypeOptions {
    /** With the suns that findSkySuns() finds already in its lights. */
    scene: Scene;
    width: number;
    height: number;
    samples: number;
    tileSize: number;
    glslLibrary?: string;
    limits?: BounceLimits & MarchLimits;
    /** One shader that follows whole paths, or stages that only follow unfinished ones. */
    mode: 'single' | 'staged';
    /** Samples of a tile to take before moving on. The single shader takes them in one dispatch. */
    samplesPerVisit?: number;
    /** Steps that a ray may take before the marching stage collects the unfinished ones. */
    marchBudget?: number;
    /** March light checks in the queue too, instead of inside the surface stage. */
    queueChecks?: boolean;
    /** Give light inside wax a stage of its own. */
    queueWalks?: boolean;
    /** Rounds of stages in one submission to the GPU. */
    roundsPerSubmit?: number;
    /** Also measure how long each stage takes on the GPU. This slows the render down a little. */
    profile?: boolean;
}

type Values = Record<string, number | readonly number[]>;

class Stage {
    readonly #pipeline: GPUComputePipeline;
    readonly #group: GPUBindGroup;
    readonly #uniforms?: GPUBuffer;
    readonly #data: DataView;

    constructor(readonly device: GPUDevice, readonly kernel: Kernel, layout: GPUBindGroupLayout, pipeline: GPUComputePipeline, buffers: Record<string, GPUBuffer>, sobol: GPUTextureView) {
        this.#pipeline = pipeline;
        this.#data = new DataView(new ArrayBuffer(kernel.uniformBytes));
        const entries: GPUBindGroupEntry[] = kernel.buffers.map(({binding, name}) => ({binding, resource: {buffer: buffers[name]}}));
        if (kernel.uniformBytes) {
            this.#uniforms = device.createBuffer({size: kernel.uniformBytes, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST});
            entries.push({binding: 0, resource: {buffer: this.#uniforms}});
        }
        if (kernel.usesSobol) entries.push({binding: 1, resource: sobol});
        this.#group = device.createBindGroup({layout, entries});
    }

    set(values: Values) {
        for (const {name, type, offset} of this.kernel.uniforms) {
            const value = values[name];
            if (value === undefined) continue;
            (typeof value === 'number' ? [value] : value).forEach((number, i) => {
                if (type.startsWith('i') || type.startsWith('u')) this.#data.setInt32(offset + 4 * i, number, true);
                else this.#data.setFloat32(offset + 4 * i, number, true);
            });
        }
        if (this.#uniforms) this.device.queue.writeBuffer(this.#uniforms, 0, this.#data.buffer as ArrayBuffer);
    }

    begin(pass: GPUComputePassEncoder) {
        pass.setPipeline(this.#pipeline);
        pass.setBindGroup(0, this.#group);
    }

    destroy() { this.#uniforms?.destroy(); }
}

/** The camera uniforms, worked out as beginView() does. */
function cameraValues({camera}: Scene): Values {
    const {position, lookAt, focalLength, sensorHeight, fStop, sceneUnit = 1, orthoScale = 0} = camera;
    return {
        uCameraPosition: position, uCameraLookAt: lookAt, uFocalLength: focalLength, uSensorHeight: sensorHeight,
        uApertureRadius: fStop <= 0 ? 0 : focalLength / (2 * fStop) / (1000 * sceneUnit),
        uFocusDistance: Math.hypot(...position.map((value, i) => value - lookAt[i])),
        uOrthoScale: orthoScale, uViewOffset: 0, uFilmShift: 0,
    };
}

/**
 * A material can remember something from one bounce to the next in a GLSL global, as the scenes in the docs do.
 * One shader keeps a path from start to end, so that works by itself. Stages have to save the globals with the path.
 */
function saveGlobals(sceneCode: string) {
    const names: string[] = [];
    for (const [, type, name] of sceneCode.matchAll(/^(bool|int|uint|float|[iub]?vec[234]|mat[234]) (\w+)(?: = [^;]*)?;/gm)) {
        const changes = sceneCode.match(RegExp(`\\b${name}(\\.\\w+)?\\s*([-+*/|&^]?=(?!=)|\\+\\+|--)`, 'g'))?.length ?? 0;
        if (changes <= 1) continue;
        if (type !== 'bool') throw Error(`The staged prototype saves only bool globals, and ${name} is a ${type}`);
        names.push(name);
    }
    const bit = (i: number) => `${1 << 23 + i}u`;
    return `void restoreGlobals(uint state) { ${names.map((name, i) => `${name} = (state & ${bit(i)}) != 0u;`).join(' ')} }
uint savedGlobals() { return 0u${names.map((name, i) => ` | (${name} ? ${bit(i)} : 0u)`).join('')}; }`;
}

export async function createPrototype(device: GPUDevice, options: PrototypeOptions) {
    const {scene, width, height, samples, glslLibrary, limits, mode, marchBudget = 32, roundsPerSubmit = 8, queueChecks = true} = options;
    const walks = (options.queueWalks ?? true) && /\bsubsurface\b/.test(scene.surfaceMaterial);
    const tileSize = Math.min(options.tileSize, Math.max(width, height));
    const samplesPerVisit = Math.min(options.samplesPerVisit ?? (mode === 'single' ? 1 : 8), samples);
    if (scene.fog || scene.textures) throw Error("The prototype doesn't do fog or textures");
    const {common: scenery, pathTrace, render} = takeApart(makeShaders(scene, limits, {}, glslLibrary).pass.draw);
    const define = (name: string, source: string) => source.replace('#version 300 es\n', `#version 300 es\n#define ${name}\n`);
    const common = mode === 'staged' && queueChecks ? define('QUEUES_CHECKS', scenery) : scenery;
    // Anything defined after comments are gone counts, as in the assembler's own test.
    if (mode === 'staged' && /^#define (CLOUDY_GLASS|FEATHERED_LIGHTS|DISPERSIVE_GLASS)$/m.test(common)) {
        throw Error("The staged prototype doesn't do cloudy glass, dispersion or feathered lights");
    }

    const before = performance.now();
    const surface = `${paths}\n${saveGlobals(scene.surfaceMaterial)}\n${surfaceStage}`;
    const deferWalks = (source: string) => {
        const start = 'rayOutgoing = -entry;'; // the first line of the walk in bsdf.glsl
        if (!source.includes(start)) throw Error("Can't find where the walk inside wax starts");
        return define('DEFERS_WALKS\nbool needsWalk = false;', source).replace(start, 'needsWalk = true;\n        return vec4(0.0);');
    };
    const kernels = await Promise.all(mode === 'single'
        ? [makeKernel('single', `${common}\nvec4 fragCoord;\nint currentSample;\n${(pathTrace + '\n' + render).replaceAll('gl_FragCoord', 'fragCoord').replace(/\buSample\b/g, 'currentSample')}\n${singleShader}`, [8, 8])]
        : [
            makeKernel('start', `${common}\n${paths}\n${startStage}`, [8, 8]),
            makeKernel('prepareMarch', define('PREPARES_MARCH', prepareStage), [1, 1]),
            makeKernel('march', `${common.includes('beforeFace') ? define('ONE_READ_PER_WALL', common) : common}\n${paths}\n${marchStage}`),
            makeKernel('prepareRest', prepareStage, [1, 1]),
            makeKernel('surface', `${walks ? deferWalks(common) : common}\n${surface}`),
            ...walks ? [makeKernel('prepareWalk', define('PREPARES_WALK', prepareStage), [1, 1]), makeKernel('walk', `${define('RUNS_WALKS', common)}\n${surface}`)] : [],
            makeKernel('end', `${common}\n${paths}\n${endStage}`),
        ]);
    const translated = performance.now();

    const made: (GPUBuffer | GPUTexture)[] = [];
    const buffer = (size: number, usage = 0) => {
        const result = device.createBuffer({size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST | usage});
        made.push(result);
        return result;
    };
    const slots = tileSize * tileSize;
    const buffers: Record<string, GPUBuffer> = {Average: buffer(width * height * 16)};
    if (mode === 'staged') Object.assign(buffers, {
        PathFloats: buffer(slots * 16 * 11), PathInts: buffer(slots * 16), Queues: buffer(slots * 4 * 6),
        Counts: buffer(32), Arguments: buffer(48, GPUBufferUsage.INDIRECT),
    });
    const table = directionNumbers() as Uint32Array<ArrayBuffer>, sobol = device.createTexture({size: [32, table.length / 32], format: 'r32uint', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST});
    made.push(sobol);
    device.queue.writeTexture({texture: sobol}, table, {bytesPerRow: 128}, [32, table.length / 32]);

    const stages = Object.fromEntries(await Promise.all(kernels.map(async kernel => {
        const entries: GPUBindGroupLayoutEntry[] = kernel.buffers.map(({binding, readOnly}) => ({
            binding, visibility: GPUShaderStage.COMPUTE, buffer: {type: readOnly ? 'read-only-storage' : 'storage'},
        }));
        if (kernel.uniformBytes) entries.push({binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: {type: 'uniform'}});
        if (kernel.usesSobol) entries.push({binding: 1, visibility: GPUShaderStage.COMPUTE, texture: {sampleType: 'uint'}});
        const layout = device.createBindGroupLayout({entries});
        const module = device.createShaderModule({label: kernel.name, code: kernel.wgsl});
        const errors = (await module.getCompilationInfo()).messages.filter(({type}) => type === 'error');
        if (errors.length) throw Error(`${kernel.name}: ${errors.map(({lineNum, message}) => `${lineNum}: ${message} | ${kernel.wgsl.split('\n')[lineNum - 1]}`).join('\n')}`);
        const pipeline = await device.createComputePipelineAsync({
            label: kernel.name, layout: device.createPipelineLayout({bindGroupLayouts: [layout]}), compute: {module, entryPoint: 'main'},
        });
        return [kernel.name, new Stage(device, kernel, layout, pipeline, buffers, sobol.createView())] as const;
    }))) as Record<string, Stage>;
    const compiled = performance.now();

    // Whole tiles only, in the order that the WebGL renderer takes them. A visit is a few samples of one tile.
    const tiles: {x: number; y: number}[] = [];
    for (let x = 0; x < width; x += tileSize) for (let y = 0; y < height; y += tileSize) tiles.push({x, y});
    const fixed: Values = {
        ...cameraValues(scene), uCanvasResolution: [width, height], uResolution: [tileSize, tileSize],
        uvScale: [tileSize / width, tileSize / height], uTileSize: tileSize, uMarchBudget: marchBudget,
    };
    let rounds = 0, submissions = 0;

    // Reads the queue lengths after a submission, without holding up the next one.
    const spare: GPUBuffer[] = [];
    async function pathsLeft(copy: GPUBuffer) {
        await copy.mapAsync(GPUMapMode.READ);
        const counts = new Uint32Array(copy.getMappedRange().slice(0));
        copy.unmap();
        spare.push(copy);
        const next = (counts[6] + 1) & 1;
        return counts[next] + counts[3 + next];
    }

    // Time per stage, from timestamps around each one.
    const stageNames = ['prepareMarch', 'march', 'prepareRest', 'surface', ...walks ? ['prepareWalk', 'walk'] : [], 'end'];
    const gpuMilliseconds: Record<string, number> = {}, timing: Promise<void>[] = [];
    const stamps = 2 * roundsPerSubmit * stageNames.length;
    async function addTimes(copy: GPUBuffer) {
        await copy.mapAsync(GPUMapMode.READ);
        const times = new BigUint64Array(copy.getMappedRange());
        for (let i = 0; i < stamps; i += 2) {
            const name = stageNames[i / 2 % stageNames.length];
            gpuMilliseconds[name] = (gpuMilliseconds[name] ?? 0) + Number(times[i + 1] - times[i]) / 1e6;
        }
        copy.destroy();
    }

    async function visitInStages() {
        const {start, prepareMarch, march, prepareRest, surface, prepareWalk, walk, end} = stages;
        const ahead: Promise<number>[] = [];
        for (let first = true; ; first = false) {
            const encoder = device.createCommandEncoder();
            if (first) encoder.clearBuffer(buffers.Counts);
            const querySet = options.profile ? device.createQuerySet({type: 'timestamp', count: stamps}) : undefined;
            let pass = encoder.beginComputePass(), stamp = 0;
            const run = (stage: Stage, dispatch: () => void) => {
                if (querySet) {
                    pass.end();
                    pass = encoder.beginComputePass({timestampWrites: {querySet, beginningOfPassWriteIndex: stamp++, endOfPassWriteIndex: stamp++}});
                }
                stage.begin(pass);
                dispatch();
            };
            if (first) {
                start.begin(pass);
                pass.dispatchWorkgroups(Math.ceil(tileSize / 8), Math.ceil(tileSize / 8));
            }
            for (let round = 0; round < roundsPerSubmit; round++) {
                run(prepareMarch, () => pass.dispatchWorkgroups(1));
                run(march, () => pass.dispatchWorkgroupsIndirect(buffers.Arguments, 0));
                run(prepareRest, () => pass.dispatchWorkgroups(1));
                run(surface, () => pass.dispatchWorkgroupsIndirect(buffers.Arguments, 12));
                if (walks) {
                    run(prepareWalk, () => pass.dispatchWorkgroups(1));
                    run(walk, () => pass.dispatchWorkgroupsIndirect(buffers.Arguments, 36));
                }
                run(end, () => pass.dispatchWorkgroupsIndirect(buffers.Arguments, 24));
            }
            pass.end();
            let times: GPUBuffer | undefined;
            if (querySet) {
                const resolved = device.createBuffer({size: 8 * stamps, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC});
                times = device.createBuffer({size: 8 * stamps, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST});
                encoder.resolveQuerySet(querySet, 0, stamps, resolved, 0);
                encoder.copyBufferToBuffer(resolved, 0, times, 0, 8 * stamps);
            }
            const copy = spare.pop() ?? device.createBuffer({size: 32, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST});
            encoder.copyBufferToBuffer(buffers.Counts, 0, copy, 0, 32);
            device.queue.submit([encoder.finish()]);
            if (times) timing.push(addTimes(times));
            rounds += roundsPerSubmit;
            submissions++;
            ahead.push(pathsLeft(copy));
            // Keep two submissions on the GPU. Rounds without paths cost almost nothing.
            if (ahead.length >= 2 && !await ahead.shift()) {
                await Promise.all(ahead);
                return;
            }
        }
    }

    async function visitAtOnce() {
        const encoder = device.createCommandEncoder(), pass = encoder.beginComputePass();
        stages.single.begin(pass);
        pass.dispatchWorkgroups(Math.ceil(tileSize / 8), Math.ceil(tileSize / 8));
        pass.end();
        device.queue.submit([encoder.finish()]);
        submissions++;
    }

    return {
        milliseconds: {translate: translated - before, compile: compiled - translated},
        kernels,
        buffers,
        counters: () => ({rounds, submissions, ...options.profile && {gpuMilliseconds}}),
        /** Take every sample of every tile, one tile after another. */
        async render() {
            const inFlight: Promise<undefined>[] = [];
            for (const {x, y} of tiles) {
                for (let from = 1; from <= samples; from += samplesPerVisit) {
                    const values: Values = {
                        ...fixed, uvOffset: [x / width, y / height], uTileOrigin: [x, y],
                        uTileExtent: [Math.min(tileSize, width - x), Math.min(tileSize, height - y)],
                        uFirstSample: from, uLastSample: Math.min(from + samplesPerVisit - 1, samples),
                    };
                    for (const stage of Object.values(stages)) stage.set(values);
                    if (mode === 'staged') await visitInStages();
                    else {
                        await visitAtOnce();
                        inFlight.push(device.queue.onSubmittedWorkDone());
                        if (inFlight.length >= 2) await inFlight.shift();
                    }
                }
            }
            await device.queue.onSubmittedWorkDone();
            await Promise.all(timing);
        },
        /** The linear picture, bottom row first, as readPasses() returns it. */
        async readBeauty() {
            const copy = device.createBuffer({size: width * height * 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST});
            const encoder = device.createCommandEncoder();
            encoder.copyBufferToBuffer(buffers.Average, 0, copy, 0, width * height * 16);
            device.queue.submit([encoder.finish()]);
            await copy.mapAsync(GPUMapMode.READ);
            const pixels = new Float32Array(copy.getMappedRange().slice(0));
            copy.destroy();
            return pixels;
        },
        destroy() {
            for (const stage of Object.values(stages)) stage.destroy();
            for (const thing of [...made, ...spare]) thing.destroy();
        },
    };
}
