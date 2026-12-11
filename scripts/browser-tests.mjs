// Run every material case and the lifecycle page in headless Chromium.
// SwiftShader (software WebGL) fails a few precision-sensitive cases on main; those are
// listed in known-swiftshader-failures.json. Any other failure fails the run.
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const known = new Set(JSON.parse(readFileSync(new URL('./known-swiftshader-failures.json', import.meta.url), 'utf8')));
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
        await page.goto(base + path);
        const result = await page.waitForSelector('#result[data-status]', {timeout: 600_000});
        return {status: await result.getAttribute('data-status'), text: (await result.textContent()) ?? ''};
    } catch (error) {
        return {status: 'failed', text: String(error)};
    } finally {
        await page.close();
    }
}

const unexpected = [], fixed = [];
try {
    const list = await run('/tests/materials.html?case=list');
    if (list.status !== 'passed') throw Error('Could not list cases: ' + list.text);
    const cases = JSON.parse(list.text);
    for (const name of cases) {
        const {status, text} = await run(`/tests/materials.html?case=${name}`);
        const passed = status === 'passed';
        console.log(`${passed ? 'pass' : known.has(name) ? 'known' : 'FAIL'}  ${name}: ${text.split('\n')[0].slice(0, 200)}`);
        if (!passed && !known.has(name)) unexpected.push(name);
        if (passed && known.has(name)) fixed.push(name);
    }
    const lifecycle = await run('/tests/lifecycle.html');
    console.log(`${lifecycle.status === 'passed' ? 'pass' : 'FAIL'}  lifecycle: ${lifecycle.text.slice(0, 200)}`);
    if (lifecycle.status !== 'passed') unexpected.push('lifecycle');
} finally {
    await browser.close();
    await server.close();
}
if (fixed.length) console.log(`Now passing under SwiftShader, remove from the known list: ${fixed.join(', ')}`);
if (unexpected.length) {
    console.error(`Unexpected failures: ${unexpected.join(', ')}`);
    process.exit(1);
}
