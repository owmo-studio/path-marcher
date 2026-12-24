import type {SceneTexture, TextureFormat} from './path-marcher.js';

const BYTES_PER_TEXEL: Record<TextureFormat, number> = {r8: 1, rg8: 2, rgba8: 4, r16f: 2, rg16f: 4, rgba16f: 8};

/** Everything about a scene texture except its data. PNG files need no size or format. */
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

async function gunzip(bytes: Uint8Array<ArrayBuffer>) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Load a file as a scene texture. A .png becomes 2D rgba8 with its values as stored and its first row at
 * the top. A .raw or .raw.gz holds just the numbers, in the order that SceneTexture describes, with 16-bit
 * formats as little-endian half floats. Those need `width`, `height`, `format` and, in 3D, `depth`.
 */
export async function loadTexture(url: string | URL, settings: TextureSettings = {}): Promise<SceneTexture> {
    const fail = (message: string) => Error(`loadTexture("${url}"): ${message}`);
    const type = /\.(png|raw|raw\.gz)$/i.exec(String(url).split(/[?#]/, 1)[0])?.[1].toLowerCase();
    if (!type) throw fail('only .png, .raw and .raw.gz files can be loaded. Decode other types yourself and pass their data to the scene');
    const {width, height, depth = 1, format} = settings;
    if (type !== 'png' && !(width && height && format && Object.prototype.hasOwnProperty.call(BYTES_PER_TEXEL, format))) {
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
    return {...settings, data: half ? new Uint16Array(bytes.buffer) : bytes};
}
