import {createRenderer, type PassName, type RenderOptions} from '../path-marcher.js';
import {makeNoisePlan, SAMPLE_STEP} from '../ts/adaptive-sampling';
import {completeRender} from './complete-render';

const PASSES: PassName[] = ['beauty', 'albedo', 'diffuse', 'specular'];
const SAMPLES = 128, BLOCK = 8;

// A clean sky above, and a floor below that a small lamp lights through a glass ball.
const scene: RenderOptions['scene'] = {
    map: `SDF map(vec3 p) {
        return opUnion(SDF(p.y, vec3(1)), SDF(sdSphere(p - vec3(0, 1, 0), 0.8), vec3(2)));
    }`,
    surfaceMaterial: `Material getMaterial(Hit hit) {
        Material m = newMaterial();
        if (hit.matID.x == 2.0) { m.transmission = 1.0; m.roughness = 0.0; }
        return m;
    }`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.1, 0.15, 0.2); }',
    lights: [{type: 'sphere', position: [1, 4, 1], radius: 0.3, radiance: [40, 36, 30]}],
    camera: {position: [0, 2, 8], lookAt: [0, 2.2, 0], focalLength: 35, sensorHeight: 24, fStop: 0},
};

/** Give the plan numbers with known noise: a clean half, a noisy half, and rare dots in one corner. */
function testPlan() {
    const width = 16, height = 16, settings = {samples: 4096, minSamples: 64, threshold: 2};
    const plan = makeNoisePlan({width, height}, settings);
    // Mean square noise of one sample. A block needs that / 4 samples.
    const spread = Float64Array.from({length: width * height}, (_, i) => i % width < 8 ? 100 : i === width * height - 1 ? 1e6 : 4000);
    while (plan.plan()) {
        if (plan.rounds > 100) throw Error('The plan never ends');
        const before = plan.taken.slice();
        if (plan.next.some(count => count < 0 || count % SAMPLE_STEP)) throw Error('Samples must come in whole steps');
        plan.finish();
        plan.measure(Float32Array.from(spread, (value, i) => before[i] ? value * (1 / before[i] - 1 / plan.taken[i]) : 0));
    }
    const {taken} = plan, at = (x: number, y: number) => taken[y * width + x];
    if (at(2, 5) !== 64) throw Error(`A clean block took ${at(2, 5)} samples`);
    if (at(12, 5) < 1000 || at(12, 5) > 1100) throw Error(`A block that needs 1,000 samples took ${at(12, 5)}`);
    if (at(15, 15) !== 4096) throw Error(`The noisiest block stopped at ${at(15, 15)} samples`);
    if (at(14, 14) <= at(12, 5)) throw Error('Blocks beside a very noisy one must take more samples too');
}

/** Clean parts stop early, and every pixel has the same light as an even render with as many samples. */
export async function testAdaptiveSampling(gl: WebGL2RenderingContext) {
    testPlan();
    const render = async (options: Partial<RenderOptions>) => {
        const renderer = createRenderer(gl, {scene, samples: SAMPLES, passes: PASSES, ...options});
        try {
            await completeRender(renderer);
            const {beauty, albedo, diffuse, specular} = renderer.readPasses();
            return {images: [beauty!, albedo!, diffuse!, specular!], noise: options.noiseThreshold ? renderer.readNoise() : undefined};
        } finally {
            renderer.dispose();
        }
    };
    const adaptive = await render({noiseThreshold: 3}), {columns, rows, samples, noise} = adaptive.noise!;
    const counts = [...new Set(samples)].sort((a, b) => a - b);
    if (counts[0] !== 64 || counts.length < 2) throw Error(`Expected clean and noisy blocks, received these samples: ${counts}`);
    samples.forEach((count, i) => { if (count < SAMPLES && noise[i] > 3) throw Error(`Block ${i} stopped at ${count} samples with noise ${noise[i]}`); });

    const width = gl.drawingBufferWidth;
    for (const count of counts) {
        const even = await render({samples: count});
        adaptive.images.forEach((image, pass) => image.forEach((value, k) => {
            const pixel = k >> 2, block = Math.floor(Math.floor(pixel / width) / BLOCK) * columns + Math.floor(pixel % width / BLOCK);
            if (samples[block] === count && !(Math.abs(value - even.images[pass][k]) <= 1e-4 * Math.max(1, Math.abs(value)))) {
                throw Error(`${PASSES[pass]} at ${k} is ${value} after ${count} samples, but ${even.images[pass][k]} in an even render`);
            }
        }));
    }
    for (const options of [{tileSize: 12}, {samplesPerDraw: 4}]) {
        const other = await render({noiseThreshold: 3, ...options});
        if (other.noise!.samples.some((count, i) => count !== samples[i])) throw Error(`${JSON.stringify(options)} changed how many samples blocks took`);
    }
    for (const [options, problem] of [[{noiseThreshold: 0}, /above 0/], [{noiseThreshold: 2, progressive: false}, /can't be combined/]] as const) {
        let message = '';
        try { createRenderer(gl, {scene, samples: 8, ...options}).dispose(); } catch (error) { message = String(error); }
        if (!problem.test(message)) throw Error(`Expected ${problem} for ${JSON.stringify(options)}, received "${message}"`);
    }
    return `Clean blocks stopped at ${counts[0]} of ${SAMPLES} samples, and ${columns * rows} blocks match even renders with ${counts.join(', ')} samples.`;
}
