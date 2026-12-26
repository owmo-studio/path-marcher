// A page of the stress test in a browser of its own, with the repository's source.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import glsl from 'vite-plugin-glsl';

const root = fileURLToPath(new URL('..', import.meta.url));

export async function openPage(address) {
    const cacheDir = path.join(root, 'node_modules/.vite-stress-' + process.pid);
    const server = await createServer({
        configFile: false, root, logLevel: 'error', plugins: [glsl()], optimizeDeps: {noDiscovery: true}, cacheDir,
        server: {host: '127.0.0.1', port: 5340, strictPort: false, hmr: false, watch: null},
    });
    await server.listen();
    const browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_PATH || undefined,
        args: [process.platform === 'darwin' ? '--use-angle=metal' : process.env.SOFTWARE_GL ? '--use-angle=swiftshader' : '--use-angle=default', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
    });
    return {
        /** Work in a new page, so that nothing is left over from the one before. A lost GPU context gets two more tries. */
        async inPage(work) {
            for (let attempt = 1; ; attempt++) {
                const page = await browser.newPage();
                page.setDefaultTimeout(0);
                try {
                    await page.goto(server.resolvedUrls.local[0] + address);
                    await page.waitForFunction('window.ready', null, {timeout: 60_000});
                    return await work(page);
                } catch (error) {
                    if (attempt === 3 || !String(error).includes('context lost')) throw error;
                } finally {
                    await page.close();
                }
            }
        },
        async close() {
            await browser.close();
            await server.close();
            fs.rmSync(cacheDir, {recursive: true, force: true});
        },
    };
}
