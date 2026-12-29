import {framePath, loadTexture} from '../load-textures';
import {createRenderer, type SceneTexture} from '../path-marcher';
import {CONTEXT_ATTRIBUTES} from '../ts/context';
import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

const unpack = (base64: string) => Uint8Array.from(atob(base64), c => c.charCodeAt(0));
// One column with two rows, from the top: 201, 101, 51 at alpha 3, and 10, 20, 30 at alpha 0. It also
// says that its colors are linear, which must not change them.
const PNG = unpack('iVBORw0KGgoAAAANSUhEUgAAAAEAAAACCAYAAACZgbYnAAAABGdBTUEAAYagMeiWXwAAABJJREFUeJxjOJlqzMzAJSLHAAAMWgGhKNOMjAAAAABJRU5ErkJggg==');
const PNG_16_BIT = unpack('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABEAYAAABPhRjKAAAABGdBTUEAAYagMeiWXwAAAAtJREFUeJxjYIACAAAJAAH7UripAAAAAElFTkSuQmCC');

async function gzip(bytes: Uint8Array<ArrayBuffer>) {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
}

/** A one-color PNG. */
async function plainPng(color: string) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2;
    const context = canvas.getContext('2d')!;
    context.fillStyle = color;
    context.fillRect(0, 0, 2, 2);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve));
    return new Uint8Array(await blob!.arrayBuffer());
}

const ascii = (text: string) => Array.from(text, c => c.charCodeAt(0));
const hdr = (body: number[], size = '-Y 2 +X 8', header = '#?RADIANCE\n# a comment\nFORMAT=32-bit_rle_rgbe\nEXPOSURE=1\n\n') => new Uint8Array([...ascii(`${header}${size}\n`), ...body]);
// Eight pixels a row. In the top row, red and blue are packed as runs, green as loose bytes, and the exponents as
// both. The bottom row is all black but for its first pixel.
const HDR_ROWS = [
    [2, 2, 0, 8, 136, 128, 8, 128, 64, 32, 16, 8, 4, 2, 1, 131, 0, 133, 255, 131, 129, 5, 136, 160, 128, 113, 1],
    [2, 2, 0, 8, 1, 200, 135, 0, 1, 100, 135, 0, 1, 50, 135, 0, 1, 130, 135, 0],
];
const HDR = hdr(HDR_ROWS.flat());
// The same bottom row twice, as plain pixels.
const plainRow = [200, 100, 50, 130, ...Array<number>(28).fill(0)];
const HDR_PLAIN = hdr([...plainRow, ...plainRow], undefined, '#?RGBE\n\n');

/** Answer requests from a list of files while `run` works. Anything else is missing. */
async function serve(files: Record<string, Uint8Array<ArrayBuffer>>, run: () => Promise<void>) {
    const original = globalThis.fetch;
    globalThis.fetch = async input => {
        const name = String(input);
        if (name.startsWith('start-page/')) return new Response('<!doctype html>', {headers: {'content-type': 'text/html'}});
        return files[name] ? new Response(files[name]) : new Response(null, {status: 404});
    };
    try {
        await run();
    } finally {
        globalThis.fetch = original;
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

function expectSame(label: string, actual: ArrayLike<number>, expected: ArrayLike<number>) {
    if (actual.length !== expected.length || Array.from(expected).some((v, i) => Math.abs(actual[i] - v) > 1e-6)) {
        throw Error(`${label}: received ${Array.from(actual)}, expected ${Array.from(expected)}`);
    }
}

async function testFramePath() {
    const cases: [string, number, string][] = [
        ['myTexture.N.png', 7, 'myTexture.7.png'], ['myTexture.N.png', 12345, 'myTexture.12345.png'],
        ['myTexture.NNNN.png', 7, 'myTexture.0007.png'], ['myTexture.NNNN.png', 12345, 'myTexture.12345.png'],
        ['myTexture_NN.png', 7, 'myTexture_07.png'], ['myTexture_NN.png', 12345, 'myTexture_12345.png'],
        ['NIGHT.NNNN.png', 0, 'NIGHT.0000.png'], ['NNNN.png', 3, '0003.png'], ['a-NN-b.raw.gz', 3, 'a-03-b.raw.gz'],
        ['N.N.NN.png', 3, 'N.N.03.png'], ['NN/shot.NN/color.NNN.png', 3, 'NN/shot.NN/color.003.png'],
        ['color.NN.png?v=N.N#N', 3, 'color.03.png?v=N.N#N'],
    ];
    for (const [pattern, frame, expected] of cases) {
        const path = framePath(pattern, frame);
        if (path !== expected) throw Error(`framePath("${pattern}", ${frame}) gave ${path}, expected ${expected}`);
    }
    for (const pattern of ['NIGHT.png', 'NN/color.png', 'color.png?v=N']) await expectError(() => framePath(pattern, 1), /needs N's/);
    for (const frame of [-1, 1.5, NaN, undefined as unknown as number]) await expectError(() => framePath('a.N.png', frame), /framePath\("a\.N\.png"\): frame must be a whole number/);
    return cases.length;
}

// Render a sequence as an artwork would: a new renderer for each frame, with that frame's own files.
async function testSequence() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2;
    const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES)!;
    try {
        for (const frame of [0, 1, 2]) {
            const color = await loadTexture(framePath('paint/color.NNNN.png', frame));
            const glow = await loadTexture(framePath('paint/glow.N.raw.gz', frame), {width: 1, height: 1, depth: 1, format: 'r16f'});
            const renderer = createRenderer(canvas, {
                maxSamples: 1,
                scene: {
                    textures: {color, glow},
                    map: 'SDF map(vec3 p) { return SDF(float(MAX_DISTANCE), vec3(0)); }',
                    environment: 'vec3 environment(vec3 d) { return vec3(texture(color, vec2(0.5)).rg, texture(glow, vec3(0.5)).r); }',
                },
                displayTransform: 'vec3 displayTransform(vec4 hdr) { return hdr.rgb; }',
            });
            try {
                const deadline = performance.now() + 10_000;
                while (!renderer.step()) {
                    if (performance.now() > deadline) throw Error('The sequence did not finish');
                    await new Promise(resolve => setTimeout(resolve));
                }
                const pixel = new Uint8Array(4);
                gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
                expectSame(`frame ${frame}`, pixel, [frame * 100, 50, frame === 1 ? 255 : 0, 255]);
            } finally {
                renderer.dispose();
            }
        }
    } finally {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
}

export async function testLoadTextures(gl: WebGL2RenderingContext) {
    const patterns = await testFramePath();
    const bytes = new Uint8Array([1, 2, 3, 4, 5, 6]);
    const halves = new Uint8Array(new Uint16Array([0x3c00, 0xc000]).buffer);
    const looksPacked = new Uint8Array([0x1f, 0x8b, 8, 0]);
    const packed = await gzip(bytes);
    const read = (data: SceneTexture, place: string) => {
        const {vert, pass} = makeShaders({textures: {data}});
        const main = `void main() { out_rgba = texture(data, ${place}); }`;
        return readMaterialSamples(gl, vert.quad, pass.draw.replace('void main()', 'void originalMain()') + main, 1, {data}).subarray(0, 4);
    };

    const files: Record<string, Uint8Array<ArrayBuffer>> = {
        'a.png': PNG, 'rock_N.png': PNG, 'A.PNG?v=2': PNG, 'deep.png': PNG_16_BIT, 'fake.png': bytes, 'fake.hdr': bytes, 'cut.png': PNG.slice(0, 50),
        'a.raw': bytes, 'a.raw.gz': packed, 'unpacked.raw.gz': bytes, 'odd.raw.gz': looksPacked, 'cut.raw.gz': packed.slice(0, 15),
        'half.raw': halves, 'a.hdr': HDR, 'A.HDR?v=2': HDR, 'plain.hdr': HDR_PLAIN,
        'cut.hdr': HDR.slice(0, -2), 'cut-plain.hdr': HDR_PLAIN.slice(0, -2), 'cut-header.hdr': HDR.slice(0, 20), 'long.hdr': hdr([2, 2, 0, 8, 137, 1]),
        'xyz.hdr': hdr([], undefined, '#?RADIANCE\nFORMAT=32-bit_rle_xyze\n\n'), 'turned.hdr': hdr([], '+X 8 -Y 2'),
    };
    for (const frame of [0, 1, 2]) {
        files[`paint/color.000${frame}.png`] = await plainPng(`rgb(${frame * 100}, 50, 0)`);
        files[`paint/glow.${frame}.raw.gz`] = await gzip(new Uint8Array(new Uint16Array([frame === 1 ? 0x3c00 : 0]).buffer));
    }
    await serve(files, async () => {
        for (const name of ['a.png', 'rock_N.png', 'A.PNG?v=2']) {
            const texture = await loadTexture(name, {filter: 'nearest'});
            expectSame(`${name}, top`, read(texture, 'vec2(0.5, 0.75)'), [201, 101, 51, 3].map(v => v / 255));
            expectSame(`${name}, bottom`, read(texture, 'vec2(0.5, 0.25)'), [10, 20, 30, 0].map(v => v / 255));
        }
        const size = {width: 3, height: 1, depth: 2, format: 'r8'} as const;
        for (const name of ['a.raw', 'a.raw.gz', 'unpacked.raw.gz']) {
            const {data, ...settings} = await loadTexture(name, size);
            expectSame(name, data as Uint8Array, bytes);
            if (JSON.stringify(settings) !== JSON.stringify(size)) throw Error(`${name} changed its settings`);
        }
        expectSame('numbers that look packed', (await loadTexture('odd.raw.gz', {width: 2, height: 2, format: 'r8'})).data as Uint8Array, looksPacked);
        const half = (await loadTexture('half.raw', {width: 1, height: 1, format: 'rg16f'})).data;
        if (!(half instanceof Uint16Array)) throw Error('Half floats should load as a Uint16Array');
        expectSame('half floats', half, [0x3c00, 0xc000]);

        // The top row reaches past the brightest and dimmest values that a half float can hold.
        for (const [name, rows] of [['a.hdr', 2], ['A.HDR?v=2', 2], ['plain.hdr', 1]] as const) {
            const photo = await loadTexture(name, {filter: 'nearest'});
            if (photo.width !== 8 || photo.height !== 2 || photo.format !== 'rgba16f') throw Error(`${name} loaded as ${photo.width} × ${photo.height} ${photo.format}`);
            const pixel = (x: number, y: number) => read(photo, `vec2(${x}.5 / 8.0, ${y}.5 / 2.0)`);
            expectSame(`${name}, bottom left`, pixel(0, 0), [200, 100, 50].map(v => v / 64).concat(1));
            expectSame(`${name}, bottom right`, pixel(7, 0), [0, 0, 0, 1]);
            if (rows === 1) continue;
            // Red, green and blue share an exponent: 128, 128 and 0 at 129, which divides by 128.
            expectSame(`${name}, top left`, pixel(0, 1), [1, 1, 0, 1]);
            expectSame(`${name}, brighter than a half float`, pixel(4, 1), [65504, 65504, 65504, 1]);
            const top = (x: number) => (photo.data as Uint16Array).subarray((8 + x) * 4, (8 + x) * 4 + 4);
            expectSame(`${name}, 128, 4 and 255 out of 256`, top(5), [0x3800, 0x2400, 0x3bf8, 0x3c00]);
            // Multiples of the smallest half float, 2 ** -24. Dimmer pixels are black.
            expectSame(`${name}, very dim`, top(6), [256, 4, 510, 0x3c00]);
            expectSame(`${name}, too dim`, top(7), [0, 0, 0, 0x3c00]);
        }

        const mistakes: [string, Parameters<typeof loadTexture>[1], RegExp][] = [
            ['paint/color.0003.png', {}, /loadTexture\("paint\/color\.0003\.png"\): could not load the file: the server answered 404/],
            ['color.NNNN.png', {}, /loadTexture\("color\.NNNN\.png"\): could not load/],
            ['start-page/a.png', {}, /the server sent a web page instead/],
            ['deep.png', {}, /cut 16-bit PNG files down to 8 bits/],
            ['fake.png', {}, /not a PNG file/],
            ['cut.png', {}, /the PNG file is damaged/],
            ['a.exr', {}, /only \.png, \.hdr, \.raw and \.raw\.gz/],
            ['fake.hdr', {}, /loadTexture\("fake\.hdr"\): this is not a Radiance \.hdr file/],
            ['cut.hdr', {}, /the \.hdr file is damaged/], ['cut-plain.hdr', {}, /the \.hdr file is damaged/],
            ['cut-header.hdr', {}, /the \.hdr file is damaged/], ['long.hdr', {}, /the \.hdr file is damaged/],
            ['xyz.hdr', {}, /only RGB \.hdr files .* FORMAT=32-bit_rle_xyze/], ['turned.hdr', {}, /rows from top to bottom/],
            ['a.raw', {width: 3, height: 2}, /needs its width, height and format/],
            ['a.raw', {...size, depth: 3}, /3 × 1 × 3 texels of r8 take 9 bytes, but the file has 6/],
            ['half.raw', {width: 1, height: 1, format: 'r16f'}, /take 2 bytes, but the file has 4\. It may hold 32-bit floats/],
            ['cut.raw.gz', size, /the compressed file is damaged/],
        ];
        for (const [name, settings, pattern] of mistakes) await expectError(() => loadTexture(name, settings), pattern);
        await testSequence();
    });
    return `${patterns} frame names, PNG, HDR, raw and compressed files and a three-frame sequence load; mistakes name the file.`;
}
