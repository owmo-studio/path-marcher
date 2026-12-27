// Time the render passes on this computer's GPU, and check that they come out right on it. Not part of the package.
// Run `npm ci` once, close other programs that use the GPU, then:
//
//   node prototypes/pass-timing/time.mjs [scene ...] [--size 1024] [--samples 16] [--rounds 4] [--tile 256] [--minutes 17]
//
// --rounds -1 only checks the passes, and times nothing.
//
// Scenes are pictures from docs/scenes. It opens the installed Chrome by itself, starts no new job after --minutes, and
// keeps everything it measured in results.json. SOFTWARE=1 tries the script without a GPU.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

process.chdir(fileURLToPath(new URL('../..', import.meta.url)));
const flags = {size: 1024, samples: 16, rounds: 4, tile: 256, minutes: 17}, scenes = [];
for (const words = process.argv.slice(2); words.length;) {
    const word = words.shift();
    if (word.startsWith('--')) flags[word.slice(2)] = Number(words.shift());
    else scenes.push(word);
}
if (!scenes.length) scenes.push('home-hero', 'glass-hero', 'light-hero', 'study-beeswax');

const LIGHT = ['background', 'emission', 'volume', 'diffuse', 'specular', 'transmission'];
const every = ['beauty', ...LIGHT, 'albedo', 'alpha', 'normal', 'averageDepth'];
const variants = {
    none: {passes: []},
    beauty: {passes: ['beauty']},
    light: {passes: ['beauty', ...LIGHT]},
    all: {passes: every},
    'all, 4 at once': {passes: every, limit: 4},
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

/** Runs in the page. Renders one scene and returns its timing, and its passes if asked. */
async function render({root, scene, passes, limit, size, samples, tile, read}) {
    const {createRenderer, CONTEXT_ATTRIBUTES} = await import('/path-marcher.ts');
    const {images} = await import(`/@fs${root}/docs/scenes/index.js`);
    const image = images[scene];
    if (!image) throw Error(`No scene called ${scene}. Choose from ${Object.keys(images).join(', ')}`);
    const canvas = Object.assign(document.createElement('canvas'), {width: size, height: size});
    const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES);
    const info = gl.getExtension('WEBGL_debug_renderer_info'), parameter = gl.getParameter.bind(gl);
    const gpu = parameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), most = parameter(gl.MAX_DRAW_BUFFERS);
    if (limit) gl.getParameter = name => name === gl.MAX_DRAW_BUFFERS ? limit : parameter(name);
    const queued = [], before = performance.now();
    const renderer = createRenderer(gl, {...image.options, scene: image.scene, samples, tileSize: tile, progressive: false, passes, onProgress: () => queued.push(performance.now())});
    const channel = new MessageChannel();
    while (!renderer.step()) await new Promise(resolve => { channel.port1.onmessage = resolve; channel.port2.postMessage(0); });
    const done = performance.now(), tiles = Math.ceil(size / tile) ** 2;
    // The driver finishes compiling at the first draw. Two draws are queued at once, so the third is queued when the first is done.
    const result = {gpu, most, renders: renderer.renders, setup: (queued[2] - before) / 1000, sample: (done - queued[2]) / (queued.length - 1) * tiles};
    if (read) {
        const {aovs, tiles, ...all} = renderer.readPasses();
        result.passes = Object.fromEntries(Object.entries(all).filter(([, value]) => value instanceof Float32Array).map(([name, value]) => [name, Array.from(value, v => Number.isFinite(v) ? v : -1)]));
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
const median = values => [...values].sort((a, b) => a - b)[values.length >> 1];
const until = Date.now() + flags.minutes * 60_000;
const skipped = [];
try {
    for (const scene of scenes) {
        // Small pictures first: do the passes add up, leave beauty alone, and match when split over more draws?
        try {
            const small = {size: Math.min(flags.size, 256), read: true};
            const alone = await run(scene, 'beauty', small), all = await run(scene, 'all', small), split = await run(scene, 'all, 4 at once', small);
            if (!results.gpu) say(`${results.gpu = all.gpu}, ${results.most = all.most} images at once`);
            const color = (_, i) => i % 4 < 3, beauty = all.passes.beauty.filter(color);
            const sums = all.passes.beauty.map((_, i) => LIGHT.reduce((sum, name) => sum + (all.passes[name]?.[i] ?? 0), 0)).filter(color);
            const percent = (a, b) => 100 * (mean(a) / mean(b) - 1);
            const check = {
                scene, renders: [all.renders, split.renders],
                worstSum: sums.reduce((worst, value, i) => Math.max(worst, Math.abs(value - beauty[i]) / Math.max(1, beauty[i])), 0),
                beautyBias: percent(beauty, alone.passes.beauty.filter(color)),
                splitBias: Object.fromEntries(Object.keys(all.passes).filter(name => mean(all.passes[name].map(Math.abs)) > 1e-6).map(name => [name, percent(split.passes[name].map(Math.abs), all.passes[name].map(Math.abs))])),
            };
            results.checks.push(check);
            say(`${check.worstSum < 1e-3 && Math.abs(check.beautyBias) < 0.1 && Object.values(check.splitBias).every(v => Math.abs(v) < 0.1) ? 'pass' : 'LOOK'}  ${scene}: light adds up to within ${check.worstSum.toExponential(1)}, beauty off by ${check.beautyBias.toFixed(4)}%, ${check.renders.join(' or ')} renders, largest difference between them ${Math.max(...Object.values(check.splitBias).map(Math.abs)).toFixed(4)}%`);
        } catch (error) {
            say(`FAIL  ${scene}: ${String(error).split('\n')[0]}`);
            results.checks.push({scene, error: String(error)});
        }
        save();
    }
    // Take turns, so that anything else the computer does falls on every variant alike. Round 0 warms up.
    for (let round = 0; round <= flags.rounds; round++) {
        for (const scene of scenes) for (const variant of round % 2 ? Object.keys(variants) : Object.keys(variants).reverse()) {
            if (Date.now() > until) { skipped.push(`${scene} ${variant}`); continue; }
            try {
                const {setup, sample, renders} = await run(scene, variant);
                results.times.push({round, scene, variant, setup, sample, renders});
            } catch (error) {
                say(`FAIL  ${scene}, ${variant}: ${String(error).split('\n')[0]}`);
                results.times.push({round, scene, variant, error: String(error)});
            }
            save();
        }
    }
    say(`\nMedian milliseconds a sample at ${flags.size} px, with the spread, against no passes. Then seconds until the first draw is done.`);
    for (const scene of scenes) {
        let plain;
        for (const variant of Object.keys(variants)) {
            const runs = results.times.filter(time => time.scene === scene && time.variant === variant && time.round && !time.error);
            if (!runs.length) continue;
            const times = runs.map(({sample}) => sample), middle = median(times);
            plain ??= middle;
            say(`${scene.padEnd(12)} ${variant.padEnd(15)} ${middle.toFixed(1).padStart(8)} (${Math.min(...times).toFixed(1)} to ${Math.max(...times).toFixed(1)})  ${(middle / plain).toFixed(2)}x  starts in ${median(runs.map(({setup}) => setup)).toFixed(1)} s, ${runs.length} rounds`);
        }
    }
    if (skipped.length) say(`Out of time, so ${skipped.length} jobs were left out.`);
} finally {
    save();
    await browser.close();
    await server.close();
}
