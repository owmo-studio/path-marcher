#!/usr/bin/env node
// Join PNG files of a picture's regions into one PNG file, without changing a pixel. It reads and writes a few rows at a time, so
// the picture can be larger than any canvas and than the memory. List the files in the order of listRegions(): from the lower
// left to the right, then up.
//
//     npx join-regions 2x2 picture.png region-1.png region-2.png region-3.png region-4.png
import {createReadStream, createWriteStream} from 'node:fs';
import {rename, rm} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {crc32, createDeflate, createInflate} from 'node:zlib';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
// What says how to show the colors, and the size on paper.
const KEPT = ['cHRM', 'cICP', 'gAMA', 'iCCP', 'pHYs', 'sRGB'];
const CHANNELS = {0: 1, 2: 3, 4: 2, 6: 4};

/** Take exact numbers of bytes from a stream, whatever pieces it comes in. */
function makeReader(stream) {
    const pieces = stream[Symbol.asyncIterator]();
    let rest = Buffer.alloc(0);
    return async size => {
        const parts = [rest];
        let length = rest.length;
        while (length < size) {
            const {value, done} = await pieces.next();
            if (done) throw Error('the file ends too early');
            parts.push(value);
            length += value.length;
        }
        const all = parts.length > 1 ? Buffer.concat(parts, length) : rest;
        rest = all.subarray(size);
        return all.subarray(0, size);
    };
}

/** The predictor that suits rendered pictures best: whichever of the left, upper and upper left neighbor is closest to left + up - upper left. */
function paeth(left, up, corner) {
    const a = Math.abs(up - corner), b = Math.abs(left - corner), c = Math.abs(left + up - 2 * corner);
    return a <= b && a <= c ? left : b <= c ? up : corner;
}

/** Open a PNG file. `rows` gives its rows of pixels from the top. */
async function openPicture(path) {
    const file = createReadStream(path, {highWaterMark: 1 << 18}), read = makeReader(file);
    if (!(await read(8)).equals(SIGNATURE)) throw Error('this is not a PNG file');
    const kept = [];
    let header, length, name;
    for (;;) {
        const start = await read(8);
        length = start.readUInt32BE(0);
        name = start.toString('latin1', 4);
        if (name === 'IDAT') break;
        const data = Buffer.from(await read(length));
        await read(4);
        if (name === 'IHDR') header = data;
        if (KEPT.includes(name)) kept.push([name, data]);
    }
    const width = header.readUInt32BE(0), height = header.readUInt32BE(4), [depth, color, , , interlaced] = header.subarray(8);
    if (depth < 8 || !CHANNELS[color] || interlaced) throw Error('only PNG files with 8 or 16 bits a channel, without a palette or interlacing, can be joined');
    const pixelBytes = CHANNELS[color] * depth / 8;

    async function* compressed() {
        while (name === 'IDAT') {
            for (let left = length; left > 0;) {
                const size = Math.min(left, 1 << 16);
                yield Buffer.from(await read(size));
                left -= size;
            }
            await read(4);
            const start = await read(8);
            length = start.readUInt32BE(0);
            name = start.toString('latin1', 4);
        }
    }
    async function* rows() {
        const inflate = createInflate();
        // An error on the way in also ends the reading below.
        const feeding = pipeline(compressed, inflate).catch(() => {});
        const take = makeReader(inflate), size = width * pixelBytes;
        let above = Buffer.alloc(size);
        for (let y = 0; y < height; y++) {
            const line = await take(size + 1), filter = line[0], row = Buffer.from(line.subarray(1));
            if (filter > 4) throw Error('a row of pixels is damaged');
            for (let i = 0; filter && i < size; i++) {
                const left = i < pixelBytes ? 0 : row[i - pixelBytes], up = above[i], corner = i < pixelBytes ? 0 : above[i - pixelBytes];
                row[i] += filter === 1 ? left : filter === 2 ? up : filter === 3 ? left + up >> 1 : paeth(left, up, corner);
            }
            yield above = row;
        }
        await feeding;
    }
    return {path, width, height, header, kept, pixelBytes, rows, close: () => file.destroy()};
}

const chunk = (name, data) => {
    const bytes = Buffer.alloc(data.length + 12);
    bytes.writeUInt32BE(data.length, 0);
    bytes.write(name, 4, 'latin1');
    data.copy(bytes, 8);
    bytes.writeUInt32BE(crc32(bytes.subarray(4, data.length + 8)), data.length + 8);
    return bytes;
};

async function joinRegions(columns, rows, target, paths) {
    if (paths.length !== columns * rows) throw Error(`${columns} × ${rows} regions need ${columns * rows} files, received ${paths.length}`);
    if (paths.includes(target)) throw Error('The joined picture needs a name of its own');
    const open = async path => {
        try {
            return await openPicture(path);
        } catch (error) {
            throw Error(`${path}: ${error.message}`);
        }
    };
    const parts = [];
    const unfinished = `${target}.part`;
    try {
        for (const path of paths) parts.push(await open(path));
        parts.forEach((part, i) => {
            const below = parts[i % columns], beside = parts[i - i % columns];
            if (part.width !== below.width || part.height !== beside.height) {
                throw Error(`${part.path} is ${part.width} × ${part.height} pixels and doesn't line up with ${part.width !== below.width ? below.path : beside.path}. The order is from the lower left to the right, then up`);
            }
            if (!part.header.subarray(8).equals(parts[0].header.subarray(8))) throw Error(`${part.path} stores its colors in another format than ${parts[0].path}`);
        });
        const {header, kept, pixelBytes} = parts[0], full = Buffer.from(header);
        const width = parts.slice(0, columns).reduce((sum, part) => sum + part.width, 0);
        const height = parts.filter((_, i) => i % columns === 0).reduce((sum, part) => sum + part.height, 0);
        full.writeUInt32BE(width, 0);
        full.writeUInt32BE(height, 4);

        async function* filtered() {
            let above = Buffer.alloc(width * pixelBytes);
            for (let row = rows - 1; row >= 0; row--) {
                const beside = parts.slice(row * columns, (row + 1) * columns), sources = beside.map(part => part.rows());
                for (let y = 0; y < beside[0].height; y++) {
                    const pixels = Buffer.concat(await Promise.all(sources.map(async (source, i) => {
                        try {
                            return (await source.next()).value;
                        } catch (error) {
                            throw Error(`${beside[i].path}: ${error.message}`);
                        }
                    })));
                    const line = Buffer.alloc(pixels.length + 1, 4);
                    for (let i = 0; i < pixels.length; i++) {
                        const first = i < pixelBytes;
                        line[i + 1] = pixels[i] - paeth(first ? 0 : pixels[i - pixelBytes], above[i], first ? 0 : above[i - pixelBytes]);
                    }
                    above = pixels;
                    yield line;
                }
            }
        }
        async function* chunks(compressed) {
            yield Buffer.concat([SIGNATURE, chunk('IHDR', full), ...kept.map(([name, data]) => chunk(name, data))]);
            for await (const piece of compressed) yield chunk('IDAT', piece);
            yield chunk('IEND', Buffer.alloc(0));
        }
        // Until the last pixel is in, the file has another name, so that a half picture can't pass for a whole one.
        await pipeline(filtered, createDeflate({chunkSize: 1 << 18}), chunks, createWriteStream(unfinished));
        await rename(unfinished, target);
        return {width, height};
    } catch (error) {
        await rm(unfinished, {force: true});
        throw error;
    } finally {
        parts.forEach(part => part.close());
    }
}

const [grid = '', target, ...paths] = process.argv.slice(2), [, columns, rows] = grid.match(/^([1-9]\d*)x([1-9]\d*)$/) ?? [];
try {
    if (!columns || !target) throw Error('Usage: join-regions <columns>x<rows> <joined.png> <region.png> ..., with the regions from the lower left to the right, then up');
    const {width, height} = await joinRegions(Number(columns), Number(rows), target, paths);
    console.log(`${target}: ${width} × ${height} pixels`);
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
