// Time the render passes on this computer's GPU, and check that they come out right on it. Not part of the package.
// Run `npm ci` once, close other programs that use the GPU, then:
//
//   node prototypes/pass-timing/time.mjs [scene ...] [--size 1024] [--samples 16] [--rounds 4] [--tile 256] [--minutes 17]
//       [--against ../another-checkout]
//
// Scenes are pictures from docs/scenes. --rounds -1 only checks the passes, and times nothing. --against also renders
// without passes in another version of the renderer, to see whether this one is as fast and draws the same picture.
// It opens the installed Chrome by itself, starts no new job after --minutes, and keeps everything it measured in
// results.json. SOFTWARE=1 tries the script without a GPU.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const flags = {size: 1024, samples: 16, rounds: 4, tile: 256, minutes: 17, against: ''}, scenes = [];
for (const words = process.argv.slice(2); words.length;) {
    const word = words.shift();
    if (word === '--against') flags.against = fs.realpathSync(path.resolve(words.shift()));
    else if (word.startsWith('--')) flags[word.slice(2)] = Number(words.shift());
    else scenes.push(word);
}
process.chdir(fileURLToPath(new URL('../..', import.meta.url)));
if (!scenes.length) scenes.push('home-hero', 'glass-hero', 'light-hero', 'study-beeswax');
// These only get checked, because they glow or have fog. Fog comes last, in small tiles and one sample a draw, since
// larger draws of it have crashed an M1 Pro.
const glowing = ['study-lava', 'light-glow'], foggy = ['fog-beams', 'fog-density-4'];

const LIGHT = ['background', 'emission', 'volume', 'diffuse', 'specular', 'transmission'];
const every = ['beauty', ...LIGHT, 'albedo', 'alpha', 'normal', 'averageDepth'];
const variants = {
    ...flags.against && {'other version': {passes: [], other: true}},
    'no passes': {passes: []},
    'all passes': {passes: every},
    ...flags.against && {'other version, 8 a draw': {passes: [], other: true, samplesPerDraw: 8}},
    'no passes, 8 a draw': {passes: [], samplesPerDraw: 8},
    'all passes, 8 a draw': {passes: every, samplesPerDraw: 8},
};

const software = Boolean(process.env.SOFTWARE);
const server = await createServer({configFile: 'vite.config.js', logLevel: 'error', server: {host: '127.0.0.1', port: 5340, strictPort: false, hmr: false, watch: null, fs: {strict: false}}});
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, '');
const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    channel: process.env.CHROMIUM_PATH || software ? undefined : 'chrome',
    args: software ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        : ['--use-angle=metal', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});

/** Runs in the page. Renders one scene and returns its timing, and its picture and passes if asked. */
async function render({root, against, other, scene, passes, samplesPerDraw = 1, size, samples, tile, read}) {
    const {createRenderer, CONTEXT_ATTRIBUTES} = await import(other ? `/@fs${against}/src/path-marcher.ts` : '/path-marcher.ts');
    const {images} = await import(`/@fs${root}/docs/scenes/index.js`);
    const image = images[scene];
    if (!image) throw Error(`No scene called ${scene}. Choose from ${Object.keys(images).join(', ')}`);
    const canvas = Object.assign(document.createElement('canvas'), {width: size, height: size});
    const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES);
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), most = gl.getParameter(gl.MAX_DRAW_BUFFERS);
    const queued = [], before = performance.now();
    const renderer = createRenderer(gl, {...image.options, scene: image.scene, samples, noiseThreshold: 0, samplesPerDraw, tileSize: tile, progressive: false, passes, onProgress: () => queued.push(performance.now())});
    // Only this version tells how many renders the passes take.
    if (Boolean(other) === 'renders' in renderer) throw Error(`The ${other ? 'other' : 'current'} version is not the one that loaded`);
    const channel = new MessageChannel();
    while (!renderer.step()) await new Promise(resolve => { channel.port1.onmessage = resolve; channel.port2.postMessage(0); });
    const done = performance.now(), tiles = Math.ceil(size / tile) ** 2;
    // The driver finishes compiling at the first draw. It takes one sample of one tile. Two draws are queued at once, so the
    // third is queued when the first is done.
    const result = {gpu, most, renders: renderer.renders, draws: queued.length, setup: (queued[2] - before) / 1000, sample: (done - queued[2]) / (tiles * samples - 1) * tiles};
    if (read) {
        const {aovs, tiles, ...all} = passes.length ? renderer.readPasses() : {};
        result.passes = Object.fromEntries(Object.entries(all).filter(([, value]) => value instanceof Float32Array).map(([name, value]) => [name, Array.from(value, v => Number.isFinite(v) ? v : -1)]));
        const pixels = new Uint8Array(size * size * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        result.picture = Array.from(pixels);
    }
    const error = gl.getError();
    renderer.dispose();
    if (error) throw Error(`WebGL error 0x${error.toString(16)}`);
    return result;
}

async function run(scene, variant, options = {}) {
    const page = await browser.newPage();
    page.setDefaultTimeout(0);
    try {
        // A page that only holds the module graph, so nothing else draws.
        await page.route('**/empty.html', route => route.fulfill({contentType: 'text/html', body: '<!doctype html>'}));
        await page.goto(`${base}/empty.html`);
        return await page.evaluate(render, {root: process.cwd(), scene, ...variants[variant], ...flags, ...options});
    } finally {
        await page.close();
    }
}

const results = {when: new Date().toISOString(), flags, checks: [], times: []};
const save = () => fs.writeFileSync(new URL('results.json', import.meta.url), JSON.stringify(results, null, 1));
const say = line => console.log(line);
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const difference = (a, b) => a.reduce((most, value, i) => Math.max(most, Math.abs(value - b[i])), 0);
/** The largest difference, as a share of values above 1. */
const worst = (a, b) => a.reduce((most, value, i) => Math.max(most, Math.abs(value - b[i]) / Math.max(1, Math.abs(b[i]))), 0);
const median = values => [...values].sort((a, b) => a - b)[values.length >> 1];
const until = Date.now() + flags.minutes * 60_000;
const skipped = [];
try {
    // Small pictures first: do the passes add up, leave beauty alone, and match with several samples a draw?
    const checkPasses = async (scene, fog) => {
        try {
            const small = {size: Math.min(flags.size, 256), read: true, ...fog && {tile: 64}};
            const plain = await run(scene, 'no passes', small), all = await run(scene, 'all passes', small), eight = fog ? all : await run(scene, 'all passes, 8 a draw', small);
            const other = flags.against && await run(scene, 'other version', small);
            if (!results.gpu) say(`${results.gpu = all.gpu}, ${results.most = all.most} images at once`);
            const beauty = all.passes.beauty.filter((_, i) => i % 4 < 3);
            const sums = all.passes.beauty.map((_, i) => LIGHT.reduce((sum, name) => sum + (all.passes[name]?.[i] ?? 0), 0)).filter((_, i) => i % 4 < 3);
            const check = {
                scene, renders: all.renders, draws: [all.draws, eight.draws],
                // A pass's average, and how far it is off with several samples a draw.
                means: Object.fromEntries(Object.entries(all.passes).map(([name, values]) => [name, mean(values)])),
                worstSum: worst(sums, beauty),
                worstEight: Object.fromEntries(Object.entries(all.passes).map(([name, values]) => [name, worst(eight.passes[name], values)])),
                // In canvas levels, of which there are 256.
                picture: difference(all.picture, plain.picture), ...other && {other: difference(plain.picture, other.picture)},
            };
            results.checks.push(check);
            const eightOff = Math.max(...Object.values(check.worstEight));
            say(`${check.worstSum < 1e-3 && eightOff < 1e-2 && check.picture <= 1 && !(check.other > 1) ? 'pass' : 'LOOK'}  ${scene}: light adds up to within ${check.worstSum.toExponential(1)}. ${fog ? '' : `With 8 samples a draw (${check.draws.join(' to ')} draws), passes differ by up to ${eightOff.toExponential(1)}. `}Canvas levels off: ${check.picture} with passes${other ? `, ${check.other} from the other version` : ''}. Means: ${LIGHT.filter(name => name in check.means).map(name => `${name} ${check.means[name].toPrecision(3)}`).join(', ')}`);
        } catch (error) {
            say(`FAIL  ${scene}: ${String(error).split('\n')[0]}`);
            results.checks.push({scene, error: String(error)});
        }
        save();
    };
    for (const scene of [...scenes, ...glowing]) await checkPasses(scene);
    // Take turns, so that anything else the computer does falls on every variant alike. Round 0 only compiles the shaders.
    for (let round = 0; round <= flags.rounds; round++) {
        for (const scene of scenes) for (const variant of round % 2 ? Object.keys(variants) : Object.keys(variants).reverse()) {
            if (Date.now() > until) { skipped.push(`${scene} ${variant}`); continue; }
            try {
                const {setup, sample, draws} = await run(scene, variant, round ? {} : {samples: 2});
                results.times.push({round, scene, variant, setup, sample, draws});
            } catch (error) {
                say(`FAIL  ${scene}, ${variant}: ${String(error).split('\n')[0]}`);
                results.times.push({round, scene, variant, error: String(error)});
            }
            save();
        }
    }
    say(`\nMedian milliseconds a sample at ${flags.size} px, with the spread, against ${Object.keys(variants)[0] === 'no passes' ? 'no passes' : 'the other version'}. Then seconds until the first draw is done.`);
    for (const scene of scenes) {
        let plain;
        for (const variant of Object.keys(variants)) {
            const runs = results.times.filter(time => time.scene === scene && time.variant === variant && time.round && !time.error);
            if (!runs.length) continue;
            const times = runs.map(({sample}) => sample), middle = median(times);
            plain ??= middle;
            say(`${scene.padEnd(14)} ${variant.padEnd(24)} ${middle.toFixed(1).padStart(8)} (${Math.min(...times).toFixed(1)} to ${Math.max(...times).toFixed(1)})  ${(middle / plain).toFixed(2)}x  starts in ${median(runs.map(({setup}) => setup)).toFixed(1)} s, ${runs.length} rounds`);
        }
    }
    if (skipped.length) say(`Out of time, so ${skipped.length} jobs were left out.`);
    say('');
    for (const scene of foggy) await checkPasses(scene, true);
} finally {
    save();
    await browser.close();
    await server.close();
}
