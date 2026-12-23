// Run every material case and the lifecycle page in headless Chromium with SwiftShader
// (software WebGL). Any failure fails the run. To test a real GPU, open
// /tests/materials.html from `npm run dev` in a browser.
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
} finally {
    await browser.close();
    await server.close();
}
if (failures.length) {
    console.error(`Failed: ${failures.join(', ')}`);
    process.exit(1);
}
