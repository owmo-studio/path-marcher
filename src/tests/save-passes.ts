import {createPassFile} from '../save-passes.js';
import type {RenderPasses} from '../path-marcher.js';

const LAYERS = ['background', 'emission', 'volume', 'diffuse', 'specular', 'transmission', 'albedo'] as const;
type Area = {x: number; y: number; width: number; height: number};

/** Read back a file of compressed blocks with one or more channels, as the format describes it. */
async function readFile(file: Blob) {
    const buffer = await file.arrayBuffer(), view = new DataView(buffer), bytes = new Uint8Array(buffer);
    let at = 8;
    const text = () => {
        const start = at;
        while (bytes[at]) at++;
        return new TextDecoder().decode(bytes.subarray(start, at++));
    };
    if (view.getInt32(0, true) !== 20000630 || (view.getInt32(4, true) & 0x2ff) !== 0x202) throw Error('Not a tiled EXR file');
    const attributes: Record<string, number> = {};
    for (let name = text(); name; name = text()) {
        text();
        attributes[name] = at + 4;
        at += 4 + view.getInt32(at, true);
    }
    const table = at;
    const width = view.getInt32(attributes.dataWindow + 8, true) + 1, height = view.getInt32(attributes.dataWindow + 12, true) + 1;
    const block = view.getInt32(attributes.tiles, true);
    const channels: {name: string; half: boolean; pixels: Float32Array}[] = [];
    at = attributes.channels;
    for (let name = text(); name; name = text()) {
        channels.push({name, half: view.getInt32(at, true) === 1, pixels: new Float32Array(width * height)});
        at += 16;
    }
    const pixelBytes = channels.reduce((sum, {half}) => sum + (half ? 2 : 4), 0);
    const fromHalf = (bits: number) => {
        const exponent = bits >> 10 & 31, fraction = bits & 1023, sign = bits >> 15 ? -1 : 1;
        return sign * (exponent ? 2 ** (exponent - 15) * (1 + fraction / 1024) : fraction * 2 ** -24);
    };
    const blocks = Math.ceil(width / block) * Math.ceil(height / block);
    for (let i = 0; i < blocks; i++) {
        at = Number(view.getBigUint64(table + i * 8, true));
        const left = view.getInt32(at, true) * block, top = view.getInt32(at + 4, true) * block, size = view.getInt32(at + 16, true);
        const w = Math.min(block, width - left), h = Math.min(block, height - top);
        let raw = bytes.slice(at + 20, at + 20 + size);
        if (size < w * h * pixelBytes) {
            const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'));
            const ordered = new Uint8Array(await new Response(stream).arrayBuffer()), middle = ordered.length + 1 >> 1;
            for (let j = 1; j < ordered.length; j++) ordered[j] += ordered[j - 1] - 128;
            raw = ordered.map((_, j) => ordered[(j & 1 ? middle : 0) + (j >> 1)]);
        }
        const values = new DataView(raw.buffer);
        let place = 0;
        for (let y = 0; y < h; y++) for (const {half, pixels} of channels) for (let x = 0; x < w; x++, place += half ? 2 : 4) {
            pixels[(top + y) * width + left + x] = half ? fromHalf(values.getUint16(place, true)) : values.getFloat32(place, true);
        }
    }
    return {width, height, channels};
}

export async function testSavePasses() {
    const width = 150, height = 109;
    // Smooth, noisy, tiny and huge numbers, each different, with the pixel's place worked into them.
    const number = (x: number, y: number, c: number) => (x + y * width) % 5 ? Math.sin(x * 0.7 + y * 1.3 + c) * 10 ** (x % 9 - 5) : x + y * 1000 + c * 0.25;
    const make = ({x, y, width: w, height: h}: Area): RenderPasses => {
        const fill = (stride: number, seed: number) => Float32Array.from({length: w * h * stride}, (_, i) =>
            number(x + Math.floor(i / stride) % w, y + Math.floor(i / stride / w), seed + i % stride));
        const passes: RenderPasses = {
            x, y, width: w, height: h, samples: 1, tiles: [], beauty: fill(4, 0), alpha: fill(1, 40), normal: fill(4, 50), averageDepth: fill(1, 60),
            aovs: {mask: fill(1, 70), pair: fill(2, 80), aPassWithAVeryLongNameIndeedForAFile: fill(3, 90)},
        };
        LAYERS.forEach((name, i) => { passes[name] = fill(4, 100 + i * 10); });
        if (x + w > 149 && y === 0) passes.averageDepth![w - 1] = Infinity;
        return passes;
    };
    const seeds: Record<string, number> = {normal: 50, averageDepth: 60, mask: 70, pair: 80, aPassWithAVeryLongNameIndeedForAFile: 90, ...Object.fromEntries(LAYERS.map((name, i) => [name, 100 + i * 10]))};
    const whole = {x: 0, y: 0, width, height};
    // Tiles from the bottom left, in columns, as a render makes them.
    const tiles: Area[] = [];
    for (let x = 0; x < width; x += 47) for (let y = 0; y < height; y += 47) tiles.push({x, y, width: Math.min(47, width - x), height: Math.min(47, height - y)});

    const sizes: number[] = [];
    for (const [label, areas, colorBits] of [['whole', [whole], 32], ['tiles', tiles, 32], ['16 bits', tiles, 16]] as const) {
        const file = createPassFile({width, height, colorBits});
        for (const area of areas) file.add(make(area));
        const blob = await file.finish(), read = await readFile(blob);
        sizes.push(blob.size);
        if (read.width !== width || read.height !== height || read.channels.length !== 3 + 1 + 7 * 3 + 3 + 1 + 1 + 3 + 3) throw Error(`${label}: wrong size or channels`);
        const names = read.channels.map(({name}) => name);
        if (names.join() !== [...names].sort().join()) throw Error(`${label}: channels are out of order`);
        for (const {name, half, pixels} of read.channels) {
            const [layer, part] = name.includes('.') ? name.split('.') : ['', name];
            const color = layer === '' ? name !== 'A' : (LAYERS as readonly string[]).includes(layer);
            if (half !== (color && colorBits === 16)) throw Error(`${label}: ${name} has the wrong number of bits`);
            const index = part === 'A' || layer === 'averageDepth' || layer === 'mask' ? 0 : 'RGB'.includes(part) ? 'RGB'.indexOf(part) : 'XYZ'.indexOf(part);
            const seed = (name === 'A' ? 40 : layer ? seeds[layer] : 0) + index;
            pixels.forEach((value, i) => {
                const x = i % width, y = height - 1 - Math.floor(i / width);
                let expected = layer === 'averageDepth' && x === 149 && y === 0 ? Infinity : name === 'pair.Z' ? 0 : Math.fround(number(x, y, seed));
                if (half) expected = Math.max(-65504, Math.min(65504, expected));
                const tolerance = half ? Math.max(Math.abs(expected) / 2048, 2 ** -25) : 0;
                if (value !== expected && !(Math.abs(value - expected) <= tolerance)) throw Error(`${label}: ${name} at ${x}, ${y} is ${value}, expected ${expected}`);
            });
        }
    }

    const expectError = async (run: () => unknown, pattern: RegExp) => {
        let message = 'no error';
        try {
            await run();
        } catch (error) {
            message = (error as Error).message;
        }
        if (!pattern.test(message)) throw Error(`Expected ${pattern}, received "${message}"`);
    };
    const partial = createPassFile({width, height});
    partial.add(make(tiles[0]));
    await expectError(() => partial.finish(), /have not arrived yet/);
    await expectError(() => partial.add({...make(tiles[1]), alpha: undefined}), /every tile needs the same passes/);
    await expectError(() => partial.add(make({x: 140, y: 0, width: 11, height: 1})), /don't fit/);
    const complete = createPassFile({width, height});
    complete.add(make(whole));
    await expectError(() => complete.add(make(tiles[0])), /arrived twice/);
    await expectError(() => createPassFile({width: 0, height}), /whole numbers above 0/);
    return `Every pass comes back from the file, whole or from tiles, with 32-bit colors exact. File sizes: ${sizes.join(', ')} bytes.`;
}
