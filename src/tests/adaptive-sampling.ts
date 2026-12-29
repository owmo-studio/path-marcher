import {createRenderer, type BlockNoise, type PassName, type Renderer, type RenderOptions, type RenderPasses} from '../path-marcher.js';
import {makeNoisePlan, makeWorkPacer, SAMPLE_STEP} from '../ts/adaptive-sampling';
import {completeRender} from './complete-render';

const PASSES = ['beauty', 'albedo', 'diffuse', 'specular'] as const satisfies readonly PassName[];
const SAMPLES = 128, BLOCK = 8;

// A clean sky above, and a floor below that a small lamp lights through a glass ball.
const scene: RenderOptions['scene'] = {
    map: `SDF map(vec3 p) {
        return opUnion(SDF(p.y, vec3(1)), SDF(sdSphere(p - vec3(0, 1, 0), 0.8), vec3(2)));
    }`,
    getMaterial: `Material getMaterial(Hit hit) {
        Material m = newMaterial(); m.ior = 1.0;
        if (hit.matID.x == 2.0) { m.transmission = 1.0; m.roughness = 0.0; }
        return m;
    }`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.1, 0.15, 0.2); }',
    lights: [{type: 'sphere', position: [1, 4, 1], radius: 0.3, emission: [40, 36, 30]}],
    camera: {position: [0, 2, 8], lookAt: [0, 2.2, 0], focalLength: 35, sensorHeight: 24, fStop: 0},
};

/** Give the plan numbers with known noise: a clean half, a noisy half, and rare dots in one corner. */
function testPlan() {
    const width = 16, height = 16, settings = {samples: 4096, least: 64, threshold: 2};
    const plan = makeNoisePlan({width, height}, settings);
    // Mean square noise of one sample. A block needs that / 4 samples.
    const spread = Float64Array.from({length: width * height}, (_, i) => i % width < 8 ? 100 : i === width * height - 1 ? 1e6 : 4000);
    let rounds = 0;
    while (plan.plan()) {
        if (rounds++ > 100) throw Error('The plan never ends');
        const before = plan.taken.slice(), measures = plan.measures();
        if (plan.next.some((count, i) => count < 0 || before[i] >= SAMPLE_STEP && count % SAMPLE_STEP)) throw Error('Samples must come in whole steps');
        plan.finish();
        if (measures) plan.measure(Float32Array.from(spread, (value, i) => before[i] ? value * (1 / before[i] - 1 / plan.taken[i]) : 0));
    }
    const {taken} = plan, at = (x: number, y: number) => taken[y * width + x];
    if (at(2, 5) !== 64) throw Error(`A clean block took ${at(2, 5)} samples`);
    if (at(12, 5) < 1000 || at(12, 5) > 1100) throw Error(`A block that needs 1,000 samples took ${at(12, 5)}`);
    if (at(15, 15) !== 4096) throw Error(`The noisiest block stopped at ${at(15, 15)} samples`);
    if (at(14, 14) <= at(12, 5)) throw Error('Blocks beside a very noisy one must take more samples too');
}

/** While hardly anything would stop, all blocks go on together, and the plan still notices once more of them are clean. */
function testTogether() {
    const width = 20, height = 20, blocks = width * height;
    // One row is clean after 64 samples, half of the picture after about 1,000, and the rest needs more than it can get.
    const spread = Float64Array.from({length: blocks}, (_, i) => i < width ? 100 : i < blocks / 2 ? 4000 : 40000);
    const plan = makeNoisePlan({width, height}, {samples: 4096, least: 64, threshold: 2}), rounds: string[] = [];
    while (plan.plan()) {
        if (plan.together && plan.next.some(count => count !== plan.next[0])) throw Error('Blocks that go together must take the same samples');
        const before = plan.taken.slice(), measures = plan.measures();
        plan.finish();
        rounds.push(`${plan.together ? 'all' : 'some'} ${plan.taken[blocks - 1]}`);
        if (measures) plan.measure(Float32Array.from(spread, (value, i) => value * (1 / Math.max(before[i], 1) - 1 / plan.taken[i])));
    }
    const {taken} = plan, last = rounds.filter(round => round.startsWith('all')).pop();
    if (last !== 'all 1024' || taken[blocks - 1] !== 4096 || taken[width * 5] !== 1024) throw Error(`All blocks should go together up to 1,024 samples: ${rounds}`);
}

/** Draws start small, cover a whole tile when that's quick, and are split when it isn't. */
function testPacer() {
    const pacer = makeWorkPacer(), sizes = [pacer.drawSize(4096)];
    pacer.finished([{count: 4096, queued: 0}], 200);
    sizes.push(pacer.drawSize(4096));
    pacer.finished([{count: 4096, queued: 200}], 1400);
    sizes.push(pacer.drawSize(4096));
    if (sizes.join() !== '256,4096,1024') throw Error(`Draws have ${sizes} slots`);
}

/** Clean parts stop early, and every pixel has the same light as an even render with as many samples. */
export async function testAdaptiveSampling(gl: WebGL2RenderingContext) {
    testPlan();
    testTogether();
    testPacer();
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    let renderer: Renderer;
    const render = async (options: Partial<RenderOptions>) => {
        let done = 0;
        renderer = createRenderer(gl.canvas, {scene, maxSamples: SAMPLES, passes: [...PASSES], noiseThreshold: 2, ...options, onProgress(progress) {
            if (!(progress.done >= done && progress.done <= 1)) throw Error(`The share that is done went from ${done} to ${progress.done}`);
            done = progress.done;
        }});
        try {
            await completeRender(renderer);
            if (Math.abs(done - 1) > 1e-9) throw Error(`A finished render reported ${done} as done`);
            const picture = new Uint8Array(width * height * 4);
            gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, picture);
            return {passes: options.onTile ? undefined : renderer.readPasses(), noise: renderer.readNoise()!, picture};
        } finally {
            renderer.dispose();
        }
    };
    const even = new Map<number, RenderPasses>();
    /** Compare each block with an even render that has as many samples. `limit` is for passes taken partway. */
    const matchEven = async (label: string, passes: RenderPasses, {columns, samples}: BlockNoise, limit = Infinity) => {
        for (const count of new Set(samples.map(count => Math.min(count, limit)))) {
            if (!even.has(count)) even.set(count, (await render({maxSamples: count, noiseThreshold: 0})).passes!);
            for (const name of PASSES) {
                const expected = even.get(count)![name]!;
                passes[name]!.forEach((value, k) => {
                    const pixel = k >> 2, block = Math.floor(Math.floor(pixel / width) / BLOCK) * columns + Math.floor(pixel % width / BLOCK);
                    if (Math.min(samples[block], limit) === count && !(Math.abs(value - expected[k]) <= 1e-4 * Math.max(1, Math.abs(value)))) {
                        throw Error(`${label}: ${name} at ${k} is ${value} after ${count} samples, but ${expected[k]} in an even render`);
                    }
                });
            }
        }
    };
    const expectSameCounts = (label: string, {samples}: BlockNoise) => {
        if (samples.some((count, i) => count !== plain.noise.samples[i])) throw Error(`${label} changed how many samples blocks took`);
    };

    const plain = await render({}), {samples, noise} = plain.noise;
    const counts = [...new Set(samples)].sort((a, b) => a - b);
    if (counts[0] !== 64 || counts.length < 2) throw Error(`Expected clean and noisy blocks, received these samples: ${counts}`);
    if (plain.passes!.samples !== counts[counts.length - 1]) throw Error(`The passes have ${plain.passes!.samples} samples, but blocks have ${counts}`);
    samples.forEach((count, i) => { if (count < SAMPLES && noise[i] > 2) throw Error(`Block ${i} stopped at ${count} samples with noise ${noise[i]}`); });
    await matchEven('Whole picture', plain.passes!, plain.noise);

    const small = await render({tileSize: 12});
    expectSameCounts('Small tiles', small.noise);
    await matchEven('Small tiles', small.passes!, small.noise);
    // A limit between two steps still counts exactly.
    const odd = await render({maxSamples: 101});
    if (Math.max(...odd.noise.samples) !== 101) throw Error(`A limit of 101 samples led to ${Math.max(...odd.noise.samples)}`);
    await matchEven('101 samples', odd.passes!, odd.noise);
    // One tile after another, each judged by itself.
    const serial = await render({tileSize: 16, progressive: false});
    await matchEven('Tile by tile', serial.passes!, serial.noise);

    // Where nothing gets clean, whole tiles are drawn instead of blocks. Looking down, there is no clean sky.
    const down = {scene: {...scene, camera: {...scene!.camera!, position: [0, 9, 0.5], lookAt: [0, 0, 0]}}} satisfies Partial<RenderOptions>;
    const all = (await render({...down, noiseThreshold: 0})).passes!;
    for (const options of [{}, {tileSize: 16, progressive: false}, {tileSize: 16, exportEvery: 40, onExport() {}}]) {
        const {passes, noise: {samples: taken}} = await render({...down, ...options, noiseThreshold: 1e-3});
        if (taken.some(count => count !== SAMPLES)) throw Error('Nothing should have stopped');
        for (const name of PASSES) passes![name]!.forEach((value, k) => {
            if (!(Math.abs(value - all[name]![k]) <= 1e-4 * Math.max(1, Math.abs(value)))) throw Error(`Nothing stopped, but ${name} at ${k} is ${value} instead of ${all[name]![k]}`);
        });
    }

    // Tiles that are handed over hold the same light.
    for (const [progressive, expected] of [[true, plain], [false, serial]] as const) {
        const seen = new Uint8Array(width * height);
        await render({tileSize: 16, progressive, onTile(tile) {
            for (let y = 0; y < tile.height; y++) for (let x = 0; x < tile.width; x++) {
                const at = (tile.y + y) * width + tile.x + x;
                seen[at]++;
                for (const name of PASSES) for (let c = 0; c < 4; c++) {
                    const value = tile[name]![4 * (y * tile.width + x) + c], whole = expected.passes![name]![4 * at + c];
                    if (Math.abs(value - whole) > 1e-5 * Math.max(1, Math.abs(whole))) throw Error(`${name} of a tile is ${value} instead of ${whole}`);
                }
            }
        }});
        if (seen.some(count => count !== 1)) throw Error('Every pixel must be handed over once');
    }

    // Exports stop at every multiple, hold no more samples than that, and leave the picture alone.
    const exports: RenderPasses[] = [];
    // Tiles of 8 pixels, so that some don't change after the second export. They mustn't keep the black that it shows.
    const exporting = await render({tileSize: 8, exportEvery: 40, onExport(passes) {
        if (exports.push(passes) === 2) renderer.present(new Float32Array(width * height * 4));
    }});
    exporting.picture.forEach((value, k) => { if (Math.abs(value - plain.picture[k]) > 1) throw Error(`After exports, the picture is ${value} at ${k} instead of ${plain.picture[k]}`); });
    if (exports.map(({samples}) => samples).join() !== '40,80,120,128') throw Error(`Exported after ${exports.map(({samples}) => samples)} samples`);
    expectSameCounts('Exports', exporting.noise);
    await matchEven('After exports', exporting.passes!, exporting.noise);
    await matchEven('First export', exports[0], exporting.noise, 40);
    exports[3].beauty!.forEach((value, k) => { if (value !== exporting.passes!.beauty![k]) throw Error('The last export must be the finished picture'); });

    // Few samples can't stop early, and 0 turns it off.
    for (const options of [{maxSamples: 64}, {noiseThreshold: 0}]) if ((await render({maxSamples: 70, ...options})).noise) throw Error(`${JSON.stringify(options)} must take every sample`);
    for (const [options, problem] of [[{noiseThreshold: -1}, /0 or more/], [{noiseThreshold: NaN}, /0 or more/], [{minSamples: 0}, /positive integer/]] as const) {
        let message = '';
        try { createRenderer(gl.canvas, {scene, maxSamples: 8, ...options}).dispose(); } catch (error) { message = String(error); }
        if (!problem.test(message)) throw Error(`Expected ${problem} for ${JSON.stringify(options)}, received "${message}"`);
    }
    return `Clean blocks stopped at ${counts[0]} of ${SAMPLES} samples. Blocks match even renders with ${[...even.keys()].sort((a, b) => a - b).join(', ')} samples, in whole pictures, tiles and exports.`;
}
