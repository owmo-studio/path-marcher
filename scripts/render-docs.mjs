// Render the documentation's pictures from docs/scenes on this computer's GPU.
//
//   npm run docs:render                      every picture that doesn't exist yet
//   npm run docs:render -- fog-hero glass-   only names that start with these
//   npm run docs:render -- --again fog-hero  replace pictures that exist
//   npm run docs:render -- --plan            only say how many samples each picture needs
//   npm run docs:render -- --originals DIR   also keep an uncompressed PNG of each, to compress again later
//   npm run docs:render -- --from DIR        only compress those again, without rendering
//   npm run docs:render -- --samples 32 --scale 0.5 --out drafts --png    quick drafts elsewhere
//
// Without --samples, a small test first measures how grainy each picture is, and the picture then gets the
// samples it needs to come out clean: a power of two between 256 and --most. If it still has bright dots,
// it gets four times as many.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import glsl from 'vite-plugin-glsl';
import {images} from '../docs/scenes/index.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const flags = {scale: 1, out: path.join(root, 'docs/assets/img'), quality: 0.98, grain: 2, specks: 50, most: 4096};
const wanted = [];
for (let args = process.argv.slice(2); args.length;) {
    const word = args.shift();
    if (['--again', '--png', '--plan'].includes(word)) flags[word.slice(2)] = true;
    else if (word.startsWith('--')) flags[word.slice(2)] = args.shift();
    else wanted.push(word);
}
const extension = flags.png ? 'png' : 'webp';
const names = Object.keys(images).filter(name => !wanted.length || wanted.some(start => name.startsWith(start)));
fs.mkdirSync(flags.out, {recursive: true});
if (flags.originals) fs.mkdirSync(flags.originals, {recursive: true});

const server = await createServer({
    configFile: false, root, logLevel: 'error', plugins: [glsl()], optimizeDeps: {noDiscovery: true},
    cacheDir: path.join(root, 'node_modules/.vite-docs-' + process.pid),
    server: {host: '127.0.0.1', port: 5320, strictPort: false, hmr: false, watch: null},
});
await server.listen();
const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=default', '--disable-background-timer-throttling'],
});
const inPage = async work => {
    const page = await browser.newPage();
    page.setDefaultTimeout(0);
    try {
        await page.goto(server.resolvedUrls.local[0] + 'scripts/render-docs.html');
        await page.waitForFunction('window.ready', null, {timeout: 60_000});
        return await work(page);
    } finally {
        await page.close();
    }
};
let failed = 0;
try {
    if (flags.from) await inPage(async page => {
        for (const name of names) {
            const original = path.join(flags.from, `${name}.png`);
            if (!fs.existsSync(original)) continue;
            const url = 'data:image/png;base64,' + fs.readFileSync(original, 'base64');
            const small = await page.evaluate(([url, options]) => window.compressImage(url, options), [url, {type: `image/${extension}`, quality: Number(flags.quality)}]);
            fs.writeFileSync(path.join(flags.out, `${name}.${extension}`), Buffer.from(small.split(',')[1], 'base64'));
        }
    });
    else for (const name of names) {
        const file = path.join(flags.out, `${name}.${extension}`);
        if (fs.existsSync(file) && !flags.again) continue;
        const options = {scale: Number(flags.scale), quality: Number(flags.quality), type: `image/${extension}`, original: Boolean(flags.originals), allowed: Number(flags.specks)};
        const {exact, samples: own} = images[name];
        // A busy GPU can drop the page's WebGL context. Start that picture again, twice at most.
        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                let samples = Number((exact && own) || flags.samples || own), needed;
                if (!samples) {
                    needed = await inPage(page => page.evaluate(([name, grain]) => window.samplesNeeded(name, grain), [name, Number(flags.grain)]));
                    samples = Math.min(Math.max(2 ** Math.ceil(Math.log2(needed / 1.2)), 256), Number(flags.most));
                    if (flags.plan) { console.log(`${name}  needs ${Math.round(needed)}, gets ${samples}`); break; }
                }
                for (;;) {
                    const {url, original, specks, seconds, setup} = await inPage(page => page.evaluate(([name, options]) => window.renderImage(name, options), [name, {...options, samples}]));
                    const data = Buffer.from(url.split(',')[1], 'base64');
                    fs.writeFileSync(file, data);
                    if (original) fs.writeFileSync(path.join(flags.originals, `${name}.png`), Buffer.from(original.split(',')[1], 'base64'));
                    console.log(`${new Date().toTimeString().slice(0, 5)}  ${name}  ${samples} samples${needed ? ` (needs ${Math.round(needed)})` : ''}  ${seconds.toFixed(1)} s (+${setup.toFixed(1)} s to start)  ${specks} specks  ${Math.round(data.length / 1024)} KB`);
                    // Bright dots get dimmer with every sample, so start over with more.
                    if (!needed || specks <= Number(flags.specks) || samples >= Number(flags.most)) break;
                    samples = Math.min(samples * 4, Number(flags.most));
                }
                break;
            } catch (error) {
                const last = attempt === 3 || !String(error).includes('context lost');
                console.log(`${last ? 'FAILED' : 'Again'}  ${name}: ${String(error).slice(0, 900)}`);
                if (last) { failed++; break; }
            }
        }
    }
} finally {
    await browser.close();
    await server.close();
    fs.rmSync(path.join(root, 'node_modules/.vite-docs-' + process.pid), {recursive: true, force: true});
}
process.exitCode = failed ? 1 : 0;
