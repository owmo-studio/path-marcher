// Run every material case, the lifecycle page and the join-regions command in headless Chromium with SwiftShader
// (software WebGL). Any failure fails the run. To test a real GPU, open
// /tests/materials.html from `npm run dev` in a browser.
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const server = await createServer({configFile: new URL('../vite.config.js', import.meta.url).pathname, server: {port: 5199, strictPort: false}});
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, '');
const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

async function run(path) {
    const page = await browser.newPage();
    try {
        // The page only counts as loaded once its test ends, which can take minutes. Don't wait for that here.
        await page.goto(base + path, {waitUntil: 'commit'});
        const result = await page.waitForSelector('#result[data-status]', {timeout: 600_000});
        return {status: await result.getAttribute('data-status'), text: (await result.textContent()) ?? ''};
    } catch (error) {
        return {status: 'failed', text: String(error)};
    } finally {
        await page.close();
    }
}

/** Join PNG files that the browser wrote, and let the browser compare the result with the picture that they came from. */
async function testJoining() {
    const folder = mkdtempSync(join(tmpdir(), 'join-regions-')), page = await browser.newPage();
    const command = (grid, target, files) => execFileSync(process.execPath, [fileURLToPath(new URL('join-regions.mjs', import.meta.url)), grid, target, ...files], {stdio: 'pipe'});
    try {
        const pictures = await page.evaluate(() => {
            const [width, height] = [301, 203], canvas = document.createElement('canvas'), context = canvas.getContext('2d');
            // Smooth, noisy and flat areas, so that the files use all ways to store a row.
            const pixels = new Uint8ClampedArray(width * height * 4).map((_, i) => {
                const x = (i >> 2) % width, y = Math.floor((i >> 2) / width), c = i % 4;
                return c === 3 ? 255 : y % 90 < 30 ? x + y * c : y % 90 < 60 ? Math.random() * 256 : 40 * c;
            });
            window.whole = new ImageData(pixels, width, height);
            const cut = (x, bottom, w, h) => {
                Object.assign(canvas, {width: w, height: h});
                context.putImageData(window.whole, -x, bottom + h - height);
                return canvas.toDataURL('image/png').split(',')[1];
            };
            return [0, 101].flatMap(y => [[0, 100], [100, 101], [201, 100]].map(([x, w]) => cut(x, y, w, y ? 102 : 101)));
        });
        const files = pictures.map((data, i) => join(folder, `region-${i + 1}.png`)), target = join(folder, 'joined.png');
        files.forEach((file, i) => writeFileSync(file, Buffer.from(pictures[i], 'base64')));
        command('3x2', target, files);
        const differ = await page.evaluate(async data => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), {width, height, data: whole} = window.whole;
            if (image.width !== width || image.height !== height) return `the size is ${image.width} × ${image.height}`;
            const context = Object.assign(document.createElement('canvas'), {width, height}).getContext('2d');
            context.drawImage(image, 0, 0);
            const joined = context.getImageData(0, 0, width, height).data;
            return whole.reduce((count, value, i) => count + (value === joined[i] ? 0 : 1), 0);
        }, readFileSync(target).toString('base64'));
        if (differ) return {status: 'failed', text: `The joined picture differs: ${differ}`};
        try {
            command('3x2', target, [1, 0, 2, 3, 4, 5].map(i => files[i]));
            return {status: 'failed', text: 'Regions in the wrong order were joined'};
        } catch (error) {
            if (!/doesn't line up/.test(error.stderr)) throw error;
        }
        return {status: 'passed', text: 'Six PNG files joined into exactly the picture that they came from.'};
    } catch (error) {
        return {status: 'failed', text: String(error)};
    } finally {
        await page.close();
        rmSync(folder, {recursive: true});
    }
}

const failures = [];
try {
    const list = await run('/tests/materials.html?case=list');
    if (list.status !== 'passed') throw Error('Could not list cases: ' + list.text);
    const cases = JSON.parse(list.text);
    for (const name of cases) {
        const {status, text} = await run(`/tests/materials.html?case=${name}`);
        const passed = status === 'passed';
        console.log(`${passed ? 'pass' : 'FAIL'}  ${name}: ${text.split('\n')[0].slice(0, 200)}`);
        if (!passed) failures.push(name);
    }
    const lifecycle = await run('/tests/lifecycle.html');
    console.log(`${lifecycle.status === 'passed' ? 'pass' : 'FAIL'}  lifecycle: ${lifecycle.text.slice(0, 200)}`);
    if (lifecycle.status !== 'passed') failures.push('lifecycle');
    const joining = await testJoining();
    console.log(`${joining.status === 'passed' ? 'pass' : 'FAIL'}  join-regions: ${joining.text.slice(0, 200)}`);
    if (joining.status !== 'passed') failures.push('join-regions');
} finally {
    await browser.close();
    await server.close();
}
if (failures.length) {
    console.error(`Failed: ${failures.join(', ')}`);
    process.exit(1);
}
