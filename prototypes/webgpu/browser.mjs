// Opens the prototype's page: on a Mac in Chrome with its GPU, and in software with SOFTWARE=1.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import glsl from 'vite-plugin-glsl';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../..');

async function serve(source, name) {
    const server = await createServer({
        configFile: false, root, logLevel: 'error', plugins: [glsl({root: '/', warnDuplicatedImports: false})],
        resolve: {alias: {'@marcher': source}},
        optimizeDeps: {noDiscovery: true}, cacheDir: path.join(here, `node_modules/.vite-${name}`),
        server: {host: '127.0.0.1', port: 5330, strictPort: false, hmr: false, watch: null, fs: {strict: false}},
    });
    await server.listen();
    return server;
}

/** `sources` names the checkouts of Path Marcher to run. A job picks one by its `source`, or gets the first. */
export async function openPage(sources = {today: root}) {
    const servers = {};
    for (const [name, checkout] of Object.entries(sources)) servers[name] = await serve(path.join(path.resolve(checkout), 'src'), name);
    const first = Object.keys(sources)[0];

    const software = Boolean(process.env.SOFTWARE);
    const browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_PATH || undefined,
        channel: process.env.CHROMIUM_PATH || software ? undefined : 'chrome',
        args: software
            ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan', '--disable-gpu-watchdog']
            : ['--use-angle=metal', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
    });
    const close = async () => {
        await browser.close();
        await Promise.all(Object.values(servers).map(server => server.close()));
    };
    /** Run one job in a page of its own, so that nothing carries over. */
    async function run({source = first, ...job}) {
        const page = await browser.newPage();
        page.setDefaultTimeout(0);
        const said = [];
        page.on('console', message => {
            if (process.env.VERBOSE) console.log(message.text().slice(0, 2000));
            if (message.type() === 'error') said.push(message.text());
        });
        page.on('pageerror', error => said.push(String(error)));
        try {
            await page.goto(`${servers[source].resolvedUrls.local[0]}prototypes/webgpu/page.html`);
            await page.waitForFunction('window.ready', null, {timeout: 60_000});
            const {picture, ...result} = await page.evaluate(job => window.run(job), job);
            if (picture) {
                const bytes = Buffer.from(picture, 'base64');
                result.picture = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
            }
            return result;
        } catch (error) {
            throw Error([String(error), ...said.map(text => text.slice(-4000))].join('\n'));
        } finally {
            await page.close();
        }
    }
    return {run, close, version: browser.version()};
}
