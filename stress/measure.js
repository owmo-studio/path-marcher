// Render a scene in the browser and measure it. Everything here works on the light itself, before any display curve.
import {CONTEXT_ATTRIBUTES, createRenderer as current} from '../dist/path-marcher.js';
import {film} from '../docs/scenes/film.js';

// The renderer finds light in two ways: ordinary bounces, and checks or aimed bounces toward the lamps. Without the
// second, a picture is much grainier but must have the same brightness, which makes it an independent reference.
const WITHOUT_CHECKS = [
    ['aim.checks = drawnSeen > 0.0;', 'aim.checks = false;'],
    ['aim.checks = seen > 0.0;', 'aim.checks = false;'],
    ['aim.share /= max(otherSeen, 1.0);', 'aim.share = 0.0;'],
];
function withoutChecks(gl) {
    const original = gl.shaderSource.bind(gl);
    gl.shaderSource = (shader, source) => {
        if (source.includes('Aim aimAtLights(')) for (const [line, change] of WITHOUT_CHECKS) {
            if (!source.includes(line)) throw Error(`The light checks have changed: "${line}" is gone`);
            source = source.replaceAll(line, change);
        }
        // Wax has checks of its own.
        original(shader, source.replace('#define SUBSURFACE\n', ''));
    };
}

/** Render, and hand over the light after each number of samples in `at` and at the end. */
export async function render({scene, width, height, options = {}}, samples, {at = [], checks = true, scale = 1, createRenderer = current, ...more} = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES);
    if (!gl) throw Error('WebGL context lost');
    if (!checks) withoutChecks(gl);
    const wanted = new Set(at), frames = {};
    const before = performance.now();
    const renderer = createRenderer(gl, {
        scene, samples, passes: ['beauty'], tileSize: Math.max(canvas.width, canvas.height), presentation: {displayTransform: film},
        ...options, ...more,
        onProgress: ({sample, tileIndex, tileCount}) => { if (tileIndex === tileCount - 1 && wanted.delete(sample)) frames[sample] = renderer.readPasses().beauty; },
    });
    const start = performance.now();
    try {
        while (!renderer.step()) await new Promise(resolve => setTimeout(resolve, 0));
        const passes = more.onTile ? {} : renderer.readPasses(), url = canvas.toDataURL('image/png');
        // A lost context leaves an empty canvas behind instead of an error.
        if (gl.isContextLost()) throw Error('WebGL context lost');
        return {passes, light: passes.beauty, frames, url, width: canvas.width, height: canvas.height,
            setup: (start - before) / 1000, seconds: (performance.now() - start) / 1000};
    } finally {
        renderer.dispose();
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
}

const SIDE = 16;
/** Go through the picture in blocks of 16 × 16 pixels. */
function* blocks(width, height, side = SIDE) {
    for (let top = 0; top + side <= height; top += side) for (let left = 0; left + side <= width; left += side) yield {left, top};
}
const mean3 = (light, i) => (light[i] + light[i + 1] + light[i + 2]) / 3;

/** Average brightness of each block, and how uncertain it is. The two halves of the samples show how much a pixel varies. */
export function average({light, frames, width, height}, half) {
    const early = frames[half], list = [];
    for (const {left, top} of blocks(width, height)) {
        let sum = 0, variance = 0;
        for (let y = top; y < top + SIDE; y++) for (let x = left; x < left + SIDE; x++) {
            const i = (y * width + x) * 4, value = mean3(light, i);
            sum += value;
            variance += (value - mean3(early, i)) ** 2;
        }
        list.push({mean: sum / SIDE ** 2, variance: variance / SIDE ** 4, left, top});
    }
    return list;
}

/** Compare two pictures that should be equally bright. `unlikely` counts standard errors. */
export function compare(a, b) {
    let sum = 0, other = 0, variance = 0;
    const odd = [];
    a.forEach((block, i) => {
        const difference = block.mean - b[i].mean, error = Math.sqrt(block.variance + b[i].variance);
        sum += block.mean; other += b[i].mean; variance += error ** 2;
        const share = difference / Math.max((block.mean + b[i].mean) / 2, 1e-6);
        if (Math.abs(difference) > 5 * error + 1e-4 && Math.abs(share) > 0.01) odd.push({left: block.left, top: block.top, share, unlikely: difference / Math.max(error, 1e-9)});
    });
    return {brighter: sum / other - 1, uncertain: Math.sqrt(variance) / other, unlikely: (sum - other) / Math.max(Math.sqrt(variance), 1e-12), odd};
}

/** Roughly how bright a pixel looks on screen, from 0 to 255. */
const shown = value => 255 * (1 - Math.exp(-1.2 * Math.max(value, 0))) ** (1 / 2.2);

/** Samples needed until the grain in the noisiest twentieth of the picture falls below `target` of 255. */
export function samplesNeeded({light, frames, width, height}, samples, target = 2) {
    const early = frames[samples / 2], tiles = [];
    for (const {left, top} of blocks(width, height)) {
        let sum = 0;
        for (let y = top; y < top + SIDE; y++) for (let x = left; x < left + SIDE; x++) for (let c = 0; c < 3; c++) {
            const i = (y * width + x) * 4 + c;
            sum += (shown(early[i]) - shown(light[i])) ** 2;
        }
        tiles.push(Math.sqrt(sum / (3 * SIDE ** 2)));
    }
    tiles.sort((a, b) => a - b);
    return samples * (tiles[Math.floor(tiles.length * 0.95)] / target) ** 2;
}

/** Bright dots per million pixels: brighter than the pixels around them, and not there yet after a quarter of the samples. */
export function dots({light, frames, width, height}, samples) {
    const [now, before] = [light, frames[samples / 4]].map(light => new Float32Array(width * height).map((_, i) => shown(mean3(light, i * 4))));
    const steps = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1], around = new Float32Array(8);
    const above = (values, i) => {
        steps.forEach((step, k) => { around[k] = values[i + step]; });
        around.sort();
        return values[i] - around[6];
    };
    let count = 0;
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
        const i = y * width + x, over = above(now, i);
        if (over > 10 && over > around[6] - around[0] && above(before, i) <= over / 2) count++;
    }
    return count * 4 / 3 / (width * height) * 1e6;
}

/**
 * Isolated bright pixels per million after a sixteenth, a quarter and all of the samples. Those of a grainy picture fade.
 * `steady` lists the ones that don't: a real sparkle, or a fault. Look at those in the picture.
 */
export function bright({light, frames, width, height}, samples) {
    const steps = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1], around = new Float32Array(8);
    const stages = [frames[samples / 16], frames[samples / 4], light].map(light => {
        const values = new Float32Array(width * height).map((_, i) => shown(mean3(light, i * 4))), over = new Float32Array(width * height);
        for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
            const i = y * width + x;
            steps.forEach((step, k) => { around[k] = values[i + step]; });
            around.sort();
            const above = values[i] - around[6];
            if (above > 10 && above > around[6] - around[0]) over[i] = above;
        }
        return over;
    });
    const million = 1e6 / (width * height), steady = [];
    stages[2].forEach((over, i) => {
        if (over > 0 && stages[1][i] > 0 && over > 0.7 * stages[1][i]) steady.push({x: i % width, y: height - 1 - Math.floor(i / width), over: Math.round(over)});
    });
    steady.sort((a, b) => b.over - a.over);
    return {fading: stages.map(over => over.reduce((count, value) => count + (value > 0), 0) * million), steady: steady.length * million, brightest: steady.slice(0, 60)};
}

/** How much more the picture changes from one side of a tile's edge to the other than from any other pixel to the next. */
export function seams({light, width, height}, tile) {
    const step = (at, along, count) => {
        let sum = 0;
        for (let k = 0; k < count; k++) sum += shown(mean3(light, 4 * (at + k * along))) - shown(mean3(light, 4 * (at - (along === 1 ? width : 1) + k * along)));
        return Math.abs(sum / count);
    };
    const across = [], down = [];
    for (let x = 1; x < width; x++) across.push(step(x, width, height));
    for (let y = 1; y < height; y++) down.push(step(y * width, 1, width));
    const compare = list => {
        const usual = [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)], worst = Math.max(...list.filter((_, i) => (i + 1) % tile === 0), 0);
        return {usual, worst};
    };
    return {across: compare(across), down: compare(down)};
}

/** Values that are not a number, infinite or negative. The fourth is the facing total, which goes below zero in glass. */
export const invalid = light => light.reduce((count, value, i) => count + !(Number.isFinite(value) && (value >= 0 || i % 4 === 3)), 0);

/** The share of pixels where a ray used up its steps. The debug view paints those pink, and leaves every other pixel as it is. */
export async function exhausted(picture, samples = 8) {
    const {light} = await render(picture, samples);
    const {light: painted} = await render({...picture, options: {...picture.options, defines: {...picture.options?.defines, DEBUG_DRAW_EXHAUSTED: true}}}, samples);
    let count = 0;
    for (let i = 0; i < light.length; i += 4) count += Math.abs(light[i + 1] - painted[i + 1]) + Math.abs(light[i] - painted[i]) > 1e-3;
    return count / (light.length / 4);
}

/** Small tiles in several sweeps, with every pass, must give the same light as one tile in one go. */
export async function sameInTiles(picture, samples = 8) {
    const {scene} = picture;
    const named = {...picture, scene: {...scene, aovs: {tilt: 'vec2 tilt(Hit hit) { return hit.normal.xy; }', far: 'float far(Hit hit) { return length(hit.point); }'}}};
    const whole = await render(picture, samples, {progressive: false});
    const parts = [];
    const tiled = await render(named, samples, {tileSize: Math.ceil(picture.width * 0.4), passes: ['beauty', 'albedo', 'normal', 'averageDepth', 'tilt', 'far'], onTile: tile => parts.push(tile)});
    let handed = 0, tilt = 0, screen = 0;
    const {width} = whole;
    const wrong = (a, b) => Math.abs(a - b) / Math.max(1, Math.abs(a));
    for (const {x, y, width: across, height: up, beauty, normal, aovs} of parts) {
        for (let row = 0; row < up; row++) for (let column = 0; column < across; column++) {
            const from = (row * across + column) * 4, to = ((y + row) * width + x + column) * 4;
            for (let c = 0; c < 4; c++) handed = Math.max(handed, wrong(whole.light[to + c], beauty[from + c]));
            for (let c = 0; c < 2; c++) tilt = Math.max(tilt, Math.abs(normal[from + c] - aovs.tilt[from / 2 + c]));
        }
    }
    const [one, two] = await Promise.all([whole.url, tiled.url].map(readImage));
    one.forEach((value, i) => { screen = Math.max(screen, Math.abs(value - two[i])); });
    return {handed, tilt, screen, tiles: parts.length};
}

const LIGHT_PASSES = ['background', 'emission', 'volume', 'diffuse', 'specular', 'transmission'];

/** Several samples per draw, the scene's bounds and all passes must leave the picture as it is, and the light passes must add up to it. */
export async function sameWithSettings({bounds, ...picture}, usual, samples) {
    const {scene} = picture;
    const other = await render({...picture, scene: {...scene, ...bounds && {bounds}}}, samples, {at: [samples / 2], samplesPerDraw: 8, passes: ['beauty', 'albedo', 'alpha', 'normal', 'averageDepth', ...LIGHT_PASSES]});
    const {light, passes} = other, parts = LIGHT_PASSES.filter(name => passes[name]);
    let apart = 0, changed = 0, wrong = 0;
    for (let i = 0; i < light.length; i++) if (i % 4 < 3) {
        apart = Math.max(apart, Math.abs(parts.reduce((sum, name) => sum + passes[name][i], 0) - light[i]) / Math.max(1, light[i]));
        changed += Math.abs(light[i] - usual.light[i]) > 0.01 * Math.max(0.1, usual.light[i]);
    }
    for (const name of ['beauty', ...parts]) wrong += invalid(passes[name]);
    const {brighter, odd} = compare(average(other, samples / 2), average(usual, samples / 2));
    return {brighter, odd, changed: changed / (light.length * 3 / 4), apart, invalid: wrong, parts, seconds: other.seconds, usual: usual.seconds};
}

async function readImage(url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), {width: image.width, height: image.height}), context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, image.width, image.height).data;
}

/** Everything the sweep checks for one scene. */
export async function check({bounds, ...picture}, {samples = 256, scale = 1, white} = {}) {
    const at = [samples / 4, samples / 2];
    const usual = await render(picture, samples, {at, scale});
    const plain = await render(picture, samples, {at: [samples / 2], checks: false, scale});
    const small = {...picture, width: picture.width * scale, height: picture.height * scale}, few = 32;
    const result = {
        samples, seconds: usual.seconds, setup: usual.setup, url: usual.url,
        ...compare(average(usual, samples / 2), average(plain, samples / 2)),
        needs: samplesNeeded(usual, samples), needsWithoutChecks: samplesNeeded(plain, samples), dots: dots(usual, samples),
        invalid: invalid(usual.light) + invalid(plain.light),
        exhausted: await exhausted(small),
        tiles: await sameInTiles(small),
        settings: await sameWithSettings({...small, bounds}, await render(small, few, {at: [few / 2]}), few),
    };
    if (white) {
        const room = await render(white, samples / 2, {at: [samples / 4], scale, bounceLimits: {maxSurfaceHits: 512}});
        const even = average(room, samples / 4).map(block => ({...block, mean: 1, variance: 0}));
        result.white = {...compare(average(room, samples / 4), even), url: room.url};
    }
    return result;
}
