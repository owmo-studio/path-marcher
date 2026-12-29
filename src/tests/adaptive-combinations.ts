import {createRenderer, type RenderOptions, type RenderPasses, type RenderRegion} from '../path-marcher.js';
import {completeRender} from './complete-render';

const BLOCK = 8, SAMPLES = 128;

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

// One canvas for everything in turn, as a page would use it. A region and a stereo image set its size themselves.
const canvas = document.createElement('canvas');

async function render(options: Partial<RenderOptions>) {
    const renderer = createRenderer(canvas, {scene, maxSamples: SAMPLES, passes: ['beauty'], noiseThreshold: 2, ...options});
    try {
        await completeRender(renderer);
        return {passes: renderer.readPasses(), noise: renderer.readNoise()};
    } finally {
        renderer.dispose();
    }
}

/**
 * Render with early stops, and compare each block of pixels with the same place in a whole picture where every pixel has as many
 * samples as that block took. Returns the samples that blocks stopped at.
 */
async function matchEven(label: string, options: Partial<RenderOptions>, full: {width: number; height: number}, even: Map<number, RenderPasses>, whole: Partial<RenderOptions> = options) {
    const {region, ...rest} = whole;
    Object.assign(canvas, full);
    const {passes, noise} = await render(options);
    if (!noise) throw Error(`${label}: no block could stop early`);
    const {x, y, width, height} = passes, most = Math.min(SAMPLES, options.maxSamples ?? SAMPLES);
    if (noise.columns !== Math.ceil(width / BLOCK) || noise.rows !== Math.ceil(height / BLOCK)) throw Error(`${label}: ${noise.columns} × ${noise.rows} blocks for ${width} × ${height} pixels`);
    noise.samples.forEach((count, i) => { if (count < most && noise.noise[i] > 2) throw Error(`${label}: block ${i} stopped at ${count} samples with noise ${noise.noise[i]}`); });
    for (const count of new Set(noise.samples)) {
        if (!even.has(count)) {
            Object.assign(canvas, full);
            even.set(count, (await render({...rest, maxSamples: count, noiseThreshold: 0})).passes);
        }
        const expected = even.get(count)!;
        if (expected.width !== full.width || expected.height !== full.height) throw Error(`${label}: the whole picture has ${expected.width} × ${expected.height} pixels`);
        for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) {
            if (noise.samples[Math.floor(row / BLOCK) * noise.columns + Math.floor(column / BLOCK)] !== count) continue;
            for (let c = 0; c < 4; c++) {
                const value = passes.beauty![4 * (row * width + column) + c], same = expected.beauty![4 * ((y + row) * full.width + x + column) + c];
                if (!(Math.abs(value - same) <= 1e-4 * Math.max(1, Math.abs(value)))) throw Error(`${label}: pixel ${x + column}, ${y + row} is ${value} after ${count} samples, but ${same} in the whole picture`);
            }
        }
    }
    return [...new Set(noise.samples)].sort((a, b) => a - b);
}

/** Stopping clean parts early leaves every pixel as it is in an even render, also in regions, stereo images and with few samples at least. */
export async function testAdaptiveCombinations() {
    const lines: string[] = [];
    // Neither size divides evenly, and the regions don't line up with the blocks of the whole picture.
    const full = {width: 57, height: 41}, even = new Map<number, RenderPasses>();
    const parts = [[0, 0, 29, 41], [29, 0, 28, 20], [29, 20, 28, 21]].map(([x, y, width, height]): RenderRegion => ({x, y, width, height, fullWidth: full.width, fullHeight: full.height}));
    const stops = new Set<number>();
    for (const [i, region] of parts.entries()) {
        for (const options of [{}, {tileSize: 16, progressive: false}]) (await matchEven(`Region ${i + 1}${options.tileSize ? ', tile by tile' : ''}`, {...options, region}, full, even)).forEach(count => stops.add(count));
    }
    if (stops.size < 2 || Math.min(...stops) !== 64) throw Error(`Expected clean and noisy blocks in the regions, received these samples: ${[...stops]}`);
    lines.push(`regions stop after ${[...stops].sort((a, b) => a - b).join(', ')} samples`);

    // Two views side by side, whole and as the region that holds the seam between them.
    const stereo = {layout: 'side-by-side', width: 64, height: 24} as const, views = {width: 64, height: 24}, pair = new Map<number, RenderPasses>();
    const both = await matchEven('Side by side', {stereo}, views, pair);
    if (both.length < 2) throw Error(`Expected clean and noisy blocks in a stereo image, received these samples: ${both}`);
    await matchEven('Seam of side by side', {stereo, region: {x: 19, y: 3, width: 27, height: 21, fullWidth: 64, fullHeight: 24}}, views, pair);
    lines.push(`side by side after ${both.join(', ')}`);

    // The fewest samples before the noise decides: two steps of 16, so that the noise was looked at once before.
    for (const [minSamples, maxSamples, first] of [[1, SAMPLES, 32], [17, SAMPLES, 32], [33, SAMPLES, 48], [1, 33, 32], [1, 47, 32]]) {
        const counts = await matchEven(`minSamples ${minSamples} of ${maxSamples}`, {minSamples, maxSamples}, full, new Map());
        if (counts[0] !== first || counts[counts.length - 1] !== maxSamples) throw Error(`minSamples ${minSamples} of ${maxSamples}: blocks stopped after ${counts}, expected from ${first} to ${maxSamples}`);
        lines.push(`minSamples ${minSamples} of ${maxSamples} after ${counts.join(', ')}`);
    }
    // No more samples than the least: every pixel gets all of them.
    Object.assign(canvas, full);
    if ((await render({minSamples: 1, maxSamples: 32})).noise) throw Error('32 samples can not stop early');
    return `Blocks match even renders of the whole picture: ${lines.join('; ')}.`;
}
