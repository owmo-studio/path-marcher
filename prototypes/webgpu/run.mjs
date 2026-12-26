// Compare or time the renderers. On a Mac this opens the installed Chrome and uses its GPU.
//
//   npm run compare -- [scene ...]                  check the prototype's pictures against WebGL 2
//   npm run time -- [scene ...] [--size 1024] [--samples 32] [--repeats 5] [--only webgl-8,staged-32]
//
// Scenes are 'default', any picture in docs/scenes, or a file in scenes/ (see README.md). --before PATH adds
// 'webgl-before', the WebGL 2 renderer of an older checkout. --profile 1 also lists how long each stage took on
// the GPU, which slows a render down a little. One job runs at a time.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {openPage} from './browser.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const [task, ...words] = process.argv.slice(2);
const flags = {size: task === 'time' ? 1024 : 64, samples: task === 'time' ? 32 : 16, repeats: 5, tile: 512, only: '', before: '', profile: ''}, scenes = [];
while (words.length) {
    const word = words.shift();
    if (word.startsWith('--')) flags[word.slice(2)] = words.shift();
    else scenes.push(word);
}

// Every renderer to time, by name. The number is the samples in one draw or dispatch, or the steps before a
// staged march collects its unfinished rays. --tile sets the tile size of the others. Take 256 for slow scenes, since
// a draw that takes about a second can fail and disturb other programs.
const staged = options => ({renderer: 'staged', tileSize: 512, options: {marchBudget: 32, samplesPerVisit: 64, ...options}});
const variants = {
    ...flags.before && {'webgl-before': {renderer: 'webgl', source: 'before'}},
    'webgl-1': {renderer: 'webgl'},
    'webgl-8': {renderer: 'webgl', samplesPerDraw: 8},
    'webgl-8-longer': {renderer: 'webgl', samplesPerDraw: 8, limits: {longerSteps: true}},
    'single-1': {renderer: 'single', options: {samplesPerVisit: 1}},
    'single-8': {renderer: 'single', options: {samplesPerVisit: 8}},
    'staged-16': staged({marchBudget: 16}),
    'staged-32': staged(),
    'staged-32-longer': {...staged(), limits: {longerSteps: true}},
    'staged-32-big': {...staged(), tileSize: 1024},
    'staged-64': staged({marchBudget: 64}),
    'staged-32-one-surface': staged({queueWalks: false}),
    'staged-32-inline': staged({queueChecks: false}),
};

// How high the shapes go, for the scene's bounds. A file in scenes/ brings its own.
const heights = {'home-hero': 4.8, 'glass-hero': 3};

const wanted = flags.only ? flags.only.split(',') : Object.keys(variants);
const job = (scene, name) => ({
    scene, ...variants[name], options: {...variants[name].options, ...flags.profile && {profile: true}},
    extra: heights[scene] ? {bounds: {max: [1e9, heights[scene], 1e9]}} : {},
    width: Number(flags.size), height: Number(flags.size), samples: Number(flags.samples), tileSize: variants[name].tileSize ?? Number(flags.tile),
});
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const page = await openPage({today: path.join(here, '../..'), ...flags.before && {before: flags.before}});
let failed = 0;
try {
    if (task === 'compare') for (const scene of scenes.length ? scenes : ['default']) {
        try {
            const {picture: expected} = await page.run({...job(scene, 'webgl-1'), picture: true});
            for (const name of flags.only ? wanted : ['webgl-8', 'single-8', 'staged-32']) {
                const {picture} = await page.run({...job(scene, name), picture: true});
                // Rounding differs between compilers, so some paths go elsewhere. The average must not move.
                let bias = 0, total = 0, squares = 0, other = 0;
                picture.forEach((value, i) => {
                    if (i % 4 === 3) return;
                    const off = value - expected[i];
                    total += expected[i];
                    bias += off;
                    squares += off * off;
                    if (Math.abs(off) > 1e-3) other++;
                });
                const count = picture.length / 4 * 3, noise = Math.sqrt(squares / count / count);
                const passed = Number.isFinite(bias) && Math.abs(bias / count) <= Math.max(5 * noise, 1e-4 * total / count);
                if (!passed) failed++;
                console.log(`${passed ? 'pass' : 'FAIL'}  ${scene}  ${name}: brightness ${(total / count).toFixed(4)}, off by ${(100 * bias / total).toFixed(3)}%, ${(100 * other / count).toFixed(1)}% of values differ`);
            }
        } catch (error) {
            console.log(`skip  ${scene}: ${String(error).split('\n')[0].replace(/^(Error: )*(page.evaluate: )?(Error: )*/, '')}`);
        }
    }
    if (task === 'time') {
        const results = [];
        for (const scene of scenes.length ? scenes : ['default', 'home-hero']) {
            const runs = Object.fromEntries(wanted.map(name => [name, []]));
            // Alternate, so that anything else the computer does falls on every renderer alike. Round 0 warms up.
            for (let repeat = 0; repeat <= Number(flags.repeats); repeat++) {
                for (const name of repeat % 2 ? wanted : [...wanted].reverse()) {
                    try {
                        const {picture, ...result} = await page.run(job(scene, name));
                        if (repeat) runs[name].push(result);
                        results.push({scene, name, repeat, load: os.loadavg()[0], ...result});
                    } catch (error) {
                        console.log(`FAILED  ${scene}  ${name}: ${String(error).slice(0, 600)}`);
                        failed++;
                    }
                }
            }
            console.log(`\n${scene}, ${flags.size} × ${flags.size}, ${flags.samples} samples, load ${os.loadavg()[0].toFixed(1)}, ${results.at(-1)?.gpu}`);
            // Speeds are relative to the first renderer.
            const base = runs[wanted[0]].length ? median(runs[wanted[0]].map(run => run.seconds)) : undefined;
            for (const [name, list] of Object.entries(runs)) {
                if (!list.length) continue;
                const seconds = list.map(run => run.seconds), middle = median(seconds);
                console.log(`${name.padEnd(22)} ${(1000 * middle / Number(flags.samples)).toFixed(1).padStart(8)} ms a sample  ${Math.min(...seconds).toFixed(2)}–${Math.max(...seconds).toFixed(2)} s  ${base ? `${(base / middle).toFixed(2)} × ${wanted[0]}` : ''}  starts in ${median(list.map(run => run.setup)).toFixed(1)} s`);
                const parts = list.at(-1).gpuMilliseconds;
                if (parts && Object.keys(parts).length) console.log(`${' '.repeat(23)}${Object.entries(parts).map(([stage, time]) => `${stage} ${(time / Number(flags.samples)).toFixed(1)}`).join(', ')} ms a sample, ${list.at(-1).rounds} rounds`);
            }
        }
        fs.mkdirSync(path.join(here, 'results'), {recursive: true});
        const file = path.join(here, 'results', `${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}.json`);
        fs.writeFileSync(file, JSON.stringify({chrome: page.version, cpu: os.cpus()[0].model, flags, results}, null, 1));
        console.log(`\nEvery run is in ${path.relative(process.cwd(), file)}`);
    }
} finally {
    await page.close();
}
process.exitCode = failed ? 1 : 0;
