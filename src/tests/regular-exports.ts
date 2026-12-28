import {createRenderer, type RenderOptions, type RenderPasses} from '../path-marcher.js';
import {completeRender} from './complete-render';

const scene: RenderOptions['scene'] = {
    map: 'SDF map(vec3 p) { return SDF(sdSphere(p, 1.0), vec3(0)); }',
    environment: 'vec3 environment(vec3 d) { return d.y > 0.0 ? vec3(6.0, 3.0, 1.5) : vec3(0.0, 0.1, 0.4); }',
};

function expectSame(label: string, actual: ArrayLike<number>, expected: ArrayLike<number>, tolerance = 0) {
    if (actual.length !== expected.length) throw Error(`${label}: received ${actual.length} values, expected ${expected.length}`);
    for (let i = 0; i < expected.length; i++) {
        if (actual[i] !== expected[i] && !(Math.abs(actual[i] - expected[i]) <= tolerance)) throw Error(`${label}: value ${i} is ${actual[i]}, expected ${expected[i]}`);
    }
}

async function expectError(run: () => unknown, pattern: RegExp) {
    let message = 'no error';
    try {
        await run();
    } catch (error) {
        message = error instanceof Error ? error.message : String(error);
    }
    if (!pattern.test(message)) throw Error(`Expected ${pattern}, received "${message}"`);
}

/** Exports come at every so many samples, hold what a render of that many samples gives, and leave the final picture alone. */
export async function testRegularExports(gl: WebGL2RenderingContext) {
    const settings: RenderOptions = {scene, samples: 20, tileSize: 13, passes: ['beauty', 'normal', 'averageDepth']};
    const canvas = () => {
        const rgba = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
        gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
        return rgba;
    };
    async function render(options: Partial<RenderOptions>) {
        const renderer = createRenderer(gl, {...settings, ...options});
        try {
            await completeRender(renderer);
            return {picture: canvas(), passes: renderer.readPasses()};
        } finally {
            renderer.dispose();
        }
    }
    const compare = (label: string, actual: RenderPasses, expected: RenderPasses, tolerance = 0) => {
        for (const name of ['beauty', 'normal', 'averageDepth'] as const) expectSame(`${label}, ${name}`, actual[name]!, expected[name]!, tolerance);
    };

    // What plain renders of each length give. An export must match them, whatever the tiles and their order.
    const plain = new Map<number, Awaited<ReturnType<typeof render>>>();
    for (const samples of [6, 7, 12, 14, 18, 20]) plain.set(samples, await render({samples}));
    const layouts: Record<string, Partial<RenderOptions>> = {
        tiles: {}, serial: {progressive: false}, 'one tile': {tileSize: 64}, 'one serial tile': {tileSize: 64, progressive: false}, 'several per draw': {samplesPerDraw: 4},
    };
    for (const [label, options] of Object.entries(layouts)) {
        // Several samples in one draw add up in another order.
        const tolerance = options.samplesPerDraw ? 1e-5 : 0;
        const exports: RenderPasses[] = [];
        let last = 0, totalSweeps = 0;
        const {picture, passes} = await render({
            ...options, exportEvery: 6, onExport: passes => exports.push(passes), onProgress: progress => { last = progress.sweep; totalSweeps = progress.totalSweeps; },
        });
        if (exports.map(({samples}) => samples).join() !== '6,12,18,20') throw Error(`${label}: exported after ${exports.map(({samples}) => samples)} samples`);
        if (last !== totalSweeps) throw Error(`${label}: finished in sweep ${last} of ${totalSweeps}`);
        for (const exported of exports) {
            if (exported.tiles.some(({samples}) => samples !== exported.samples)) throw Error(`${label}: an export mixes sample counts`);
            compare(`${label}, ${exported.samples} samples`, exported, plain.get(exported.samples)!.passes, tolerance);
        }
        compare(`${label}, final passes`, passes, plain.get(20)!.passes, tolerance);
        expectSame(`${label}, final picture`, picture, plain.get(20)!.picture, tolerance && 1);
    }

    // A total that is a multiple is exported once, and a longer interval leaves only the last export.
    for (const [exportEvery, expected] of [[7, '7,14'], [14, '14'], [100, '14']] as const) {
        const counts: number[] = [];
        const {picture} = await render({samples: 14, exportEvery, onExport: ({samples}) => { counts.push(samples); }});
        if (counts.join() !== expected) throw Error(`Every ${exportEvery} of 14 exported after ${counts} samples`);
        expectSame(`every ${exportEvery}`, picture, plain.get(14)!.picture);
    }

    // The render waits for a promise, so a picture shown meanwhile stays, and the last one is there when it completes.
    const wait = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
    let working = false, handled = 0, black!: Uint8Array;
    const patient = createRenderer(gl, {
        ...settings, samples: 14, exportEvery: 7,
        onProgress: () => { if (working) throw Error('Drew during an export'); },
        async onExport({beauty}) {
            working = true;
            patient.present(beauty!.fill(0));
            black = canvas();
            for (let i = 0; i < 5; i++) {
                await wait(5);
                if (patient.step()) throw Error('Completed during an export');
            }
            expectSame('picture during an export', canvas(), black);
            working = false;
            handled++;
        },
    });
    try {
        await completeRender(patient);
        if (handled !== 2) throw Error(`Completed after ${handled} of 2 exports`);
        expectSame('picture from the last export', canvas(), black);
    } finally {
        patient.dispose();
    }

    // An error reaches whoever calls step(), then and later.
    for (const onExport of [() => { throw Error('disk full'); }, async () => { await wait(); throw Error('disk full'); }]) {
        const failing = createRenderer(gl, {...settings, samples: 2, exportEvery: 1, onExport});
        try {
            await expectError(() => completeRender(failing), /^disk full$/);
            await expectError(() => failing.step(), /^disk full$/);
        } finally {
            failing.dispose();
        }
    }

    // An export can end the render.
    let exports = 0;
    const stopped = createRenderer(gl, {...settings, exportEvery: 4, onExport: () => { exports++; stopped.dispose(); }});
    await expectError(() => completeRender(stopped), /Renderer has been disposed/);
    if (exports !== 1) throw Error(`Exported ${exports} times after dispose()`);

    const onExport = () => {};
    for (const exportEvery of [0, -8, 1.5, NaN, Infinity]) await expectError(() => createRenderer(gl, {...settings, exportEvery, onExport}), /exportEvery must be a positive integer/);
    await expectError(() => createRenderer(gl, {...settings, exportEvery: 8}), /need each other/);
    await expectError(() => createRenderer(gl, {...settings, onExport}), /need each other/);
    await expectError(() => createRenderer(gl, {...settings, passes: undefined, exportEvery: 8, onExport}), /exportEvery needs passes/);
    await expectError(() => createRenderer(gl, {...settings, exportEvery: 8, onExport, onTile: () => {}}), /cannot be combined/);
    if (gl.getError() !== gl.NO_ERROR) throw Error('Exports raised a WebGL error');
    return 'Exports match renders of the same length, leave the final picture as it is, and hold the render until they finish.';
}
