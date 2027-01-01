import type {SceneTexture, TextureFormat} from './path-marcher.js';

const BYTES_PER_TEXEL: Record<TextureFormat, number> = {r8: 1, rg8: 2, rgba8: 4, r16f: 2, rg16f: 4, rgba16f: 8, rgba32f: 16};

/** Everything about a scene texture except its data. PNG and HDR files need no size or format. */
export type TextureSettings = Omit<SceneTexture, 'data'>;

/**
 * The name of one file in a numbered sequence. N's stand for the frame number, padded with zeros to at
 * least that length: framePath('paint/color.NNNN.png', 7) is 'paint/color.0007.png'. Only the file name
 * counts, and the N's must stand alone between dots, underscores or hyphens. The last such run is used.
 */
export function framePath(pattern: string, frame: number): string {
    if (!Number.isSafeInteger(frame) || frame < 0) {
        throw Error(`framePath("${pattern}"): frame must be a whole number of 0 or more, received ${frame}`);
    }
    const [address] = pattern.split(/[?#]/, 1);
    const start = address.lastIndexOf('/') + 1;
    const runs = [...address.slice(start).matchAll(/(^|[._-])(N+)(?=[._-]|$)/g)];
    if (!runs.length) throw Error(`framePath("${pattern}"): the file name needs N's for the frame number, such as color.NNNN.png`);
    const {index, 1: before, 2: run} = runs[runs.length - 1];
    const first = start + index + before.length;
    return pattern.slice(0, first) + String(frame).padStart(run.length, '0') + pattern.slice(first + run.length);
}

/** Every pair of a color byte and an exponent byte in a Radiance file, as a half float. */
function radianceHalves() {
    const halves = new Uint16Array(65536);
    for (let exponent = 1; exponent < 256; exponent++) for (let color = 1; color < 256; color++) {
        // The value is color * 2 ** (exponent - 136). A color has at most 8 bits, so a half float holds it exactly.
        const highest = 31 - Math.clz32(color), power = highest + exponent - 136 + 15;
        halves[exponent << 8 | color] = power > 30 ? 0x7bff // the largest half float, 65504
            : power > 0 ? power << 10 | (color << 10 - highest & 0x3ff)
            : Math.round(color * 2 ** (exponent - 136 + 24));
    }
    return halves;
}

/** Decode a Radiance .hdr file to rgba16f, with its bottom row first. */
function decodeRadiance(bytes: Uint8Array): Pick<SceneTexture, 'width' | 'height' | 'format' | 'data'> {
    let at = 0;
    const line = () => {
        const end = bytes.indexOf(10, at);
        if (end < 0) throw Error('the .hdr file is damaged');
        const text = String.fromCharCode(...bytes.subarray(at, Math.min(end, at + 1000)));
        at = end + 1;
        return text.trim();
    };
    if (bytes[0] !== 0x23 || bytes[1] !== 0x3f) throw Error('this is not a Radiance .hdr file');
    for (let text = line(); text; text = line()) {
        if (/^FORMAT=/.test(text) && text !== 'FORMAT=32-bit_rle_rgbe') throw Error(`only RGB .hdr files can be loaded, and this one has ${text}`);
    }
    const [, height, width] = /^-Y (\d+) \+X (\d+)$/.exec(line())?.map(Number) ?? [];
    if (!width || !height) throw Error('only .hdr files with rows from top to bottom and left to right can be loaded');

    const halves = radianceHalves(), data = new Uint16Array(width * height * 4), row = new Uint8Array(width * 4);
    for (let y = height - 1; y >= 0; y--) {
        if (bytes[at] === 2 && bytes[at + 1] === 2 && (bytes[at + 2] << 8 | bytes[at + 3]) === width && width < 32768) {
            // One channel after the other, in runs. Above 128, the next byte repeats. Otherwise, that many bytes follow.
            at += 4;
            for (let i = 0; i < row.length;) {
                const code = bytes[at++], repeats = code > 128, count = repeats ? code - 128 : code;
                if (!count || i % width + count > width || at + (repeats ? 1 : count) > bytes.length) throw Error('the .hdr file is damaged');
                if (repeats) row.fill(bytes[at++], i, i + count);
                else row.set(bytes.subarray(at, at += count), i);
                i += count;
            }
            for (let x = 0, to = y * width * 4; x < width; x++, to += 4) {
                const exponent = row[3 * width + x] << 8;
                data[to] = halves[exponent | row[x]];
                data[to + 1] = halves[exponent | row[width + x]];
                data[to + 2] = halves[exponent | row[2 * width + x]];
                data[to + 3] = 0x3c00;
            }
        } else {
            // Plain pixels.
            if (at + 4 * width > bytes.length) throw Error('the .hdr file is damaged');
            for (let x = 0, to = y * width * 4; x < width; x++, to += 4, at += 4) {
                for (let channel = 0; channel < 3; channel++) data[to + channel] = halves[bytes[at + 3] << 8 | bytes[at + channel]];
                data[to + 3] = 0x3c00;
            }
        }
    }
    return {width, height, format: 'rgba16f', data};
}

async function gunzip(bytes: Uint8Array<ArrayBuffer>) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Load a file as a scene texture. A .png becomes 2D rgba8 with its values as stored and its first row at
 * the top. A .hdr (Radiance) becomes 2D rgba16f in linear light, also with its first row at the top. Light above
 * 65504 counts as 65504. A .raw or .raw.gz holds just the numbers, in the order that SceneTexture describes, with
 * 16-bit formats as little-endian half floats. Those need `width`, `height`, `format` and, in 3D, `depth`.
 */
export async function loadTexture(url: string | URL, settings: TextureSettings = {}): Promise<SceneTexture> {
    const fail = (message: string) => Error(`loadTexture("${url}"): ${message}`);
    const type = /\.(png|hdr|raw|raw\.gz)$/i.exec(String(url).split(/[?#]/, 1)[0])?.[1].toLowerCase();
    if (!type) throw fail('only .png, .hdr, .raw and .raw.gz files can be loaded. Decode other types yourself and pass their data to the scene');
    const {width, height, depth = 1, format} = settings;
    if (type.startsWith('raw') && !(width && height && format && Object.prototype.hasOwnProperty.call(BYTES_PER_TEXEL, format))) {
        throw fail(`a raw file needs its width, height and format (${Object.keys(BYTES_PER_TEXEL).join(', ')})`);
    }

    let bytes: Uint8Array<ArrayBuffer>;
    try {
        const response = await fetch(url);
        if (!response.ok) throw Error(`the server answered ${response.status}`);
        // Development servers often answer a missing file with their start page.
        if (response.headers.get('content-type')?.startsWith('text/html')) throw Error('the server sent a web page instead');
        bytes = new Uint8Array(await response.arrayBuffer());
    } catch (error) {
        throw fail(`could not load the file: ${error instanceof Error ? error.message : error}`);
    }

    if (type === 'png') {
        const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
        if (!signature.every((value, i) => bytes[i] === value)) throw fail('this is not a PNG file');
        // The header, which always comes first, gives the bits in each channel.
        if (bytes[24] === 16) throw fail('browsers cut 16-bit PNG files down to 8 bits. Use a .raw file to keep the detail');
        try {
            const data = await createImageBitmap(new Blob([bytes], {type: 'image/png'}), {
                imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none',
            });
            return {...settings, data};
        } catch {
            throw fail('the PNG file is damaged');
        }
    }

    if (type === 'hdr') {
        try {
            return {...settings, ...decodeRadiance(bytes)};
        } catch (error) {
            throw fail(error instanceof Error ? error.message : String(error));
        }
    }

    const expected = width! * height! * depth * BYTES_PER_TEXEL[format!];
    // Some servers have the browser unpack .gz files on arrival, so go by the contents.
    if (type === 'raw.gz' && bytes[0] === 0x1f && bytes[1] === 0x8b) {
        try {
            bytes = await gunzip(bytes);
        } catch {
            // Numbers that were already unpacked can start like a packed file.
            if (bytes.length !== expected) throw fail('the compressed file is damaged');
        }
    }
    const half = format!.endsWith('16f');
    if (bytes.length !== expected) {
        const size = [width, height, ...settings.depth === undefined ? [] : [depth]].join(' × ');
        const hint = half && bytes.length === 2 * expected ? '. It may hold 32-bit floats, which need converting to 16-bit' : '';
        throw fail(`${size} texels of ${format} take ${expected} bytes, but the file has ${bytes.length}${hint}`);
    }
    if (format === 'rgba32f') return {filter:'nearest', ...settings, data: new Float32Array(bytes.buffer)};
    return {...settings, data: half ? new Uint16Array(bytes.buffer) : bytes};
}
