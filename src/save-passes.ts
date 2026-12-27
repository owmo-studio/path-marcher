import type {RenderPasses} from './path-marcher.js';

// Blocks of this many pixels a side are compressed and stored on their own, as a tiled EXR file does.
const BLOCK = 64;
const LIGHT = ['background', 'emission', 'volume', 'diffuse', 'specular', 'transmission'] as const;

export interface PassFileOptions {
    /** Size of the whole image in pixels. */
    width: number;
    height: number;
    /**
     * Bits in each number of the color passes. 32 (default) keeps them exactly. 16 takes about half the space, is
     * exact to about 0.05%, and holds values up to 65504. The other passes always use 32.
     */
    colorBits?: 16 | 32;
}

export interface PassFile {
    /**
     * Add the passes of the whole image or of one tile, in any order: what readPasses() returns, or what
     * onTile receives. Every pixel must arrive once, with the same passes. The arrays can be changed afterwards.
     */
    add(passes: RenderPasses): void;
    /** The finished file, once every pixel has arrived. */
    finish(): Promise<Blob>;
}

/** One channel of the file, and where its numbers are. */
interface Channel {
    name: string;
    half: boolean;
    values: (passes: RenderPasses) => Float32Array | undefined;
    /** Numbers a pixel in the array, and which of them this is. Past the last, the channel holds 0. */
    stride: number;
    offset: number;
}

// Blender 5.3 reads a layer of two channels as zero, so those get a third, which stays 0.
const COMPONENTS: Record<number, string[]> = {1: ['Y'], 2: ['X', 'Y', 'Z'], 3: ['R', 'G', 'B'], 4: ['R', 'G', 'B', 'A']};

/** Every channel that these passes hold, in the order that the format asks for. */
function listChannels(passes: RenderPasses, half: boolean): Channel[] {
    const channels: Channel[] = [];
    const add = (names: string[], stride: number, values: Channel['values'], small = false, first = 0) => {
        if (values(passes)) names.forEach((name, i) => channels.push({name, half: small, values, stride, offset: first + i}));
    };
    const layer = (label: string, parts: string[]) => parts.map(part => `${label}.${part}`);
    // Programs show the channels without a layer name first.
    add(['R', 'G', 'B'], 4, p => p.beauty, half);
    add(['A'], 1, p => p.alpha);
    for (const name of LIGHT) add(layer(name, ['R', 'G', 'B']), 4, p => p[name], half);
    add(layer('albedo', ['R', 'G', 'B']), 4, p => p.albedo, half);
    add(layer('normal', ['X', 'Y', 'Z']), 4, p => p.normal);
    add(layer('averageDepth', ['Z']), 1, p => p.averageDepth);
    for (const [label, values] of Object.entries(passes.aovs)) {
        const stride = values.length / (passes.width * passes.height);
        add(layer(label, COMPONENTS[stride]), stride, p => p.aovs[label]);
    }
    return channels.sort((a, b) => a.name < b.name ? -1 : 1);
}

const floatView = new Float32Array(1), bitsView = new Uint32Array(floatView.buffer);
/** The nearest half float. Larger numbers than it can hold become the largest one, instead of infinity. */
function toHalf(value: number) {
    if (Number.isNaN(value)) return 0x7e00;
    floatView[0] = Math.max(-65504, Math.min(65504, value));
    const bits = bitsView[0], sign = bits >>> 16 & 0x8000, magnitude = bits & 0x7fffffff;
    // Below the smallest normal half, count in steps of the smallest one.
    if (magnitude < 0x38800000) return sign | Math.round(Math.abs(floatView[0]) * 2 ** 24);
    // Round to even, as the format does. A carry moves on to the exponent by itself.
    const rounded = magnitude - 0x38000000 + 0xfff + (magnitude >>> 13 & 1);
    return sign | rounded >>> 13;
}

/** Order the bytes so that they compress well, as the ZIP method of the format asks for, then compress them. */
async function compress(raw: Uint8Array<ArrayBuffer>): Promise<Blob> {
    const ordered = new Uint8Array(raw.length), middle = raw.length + 1 >> 1;
    for (let i = 0; i < raw.length; i++) ordered[(i & 1 ? middle : 0) + (i >> 1)] = raw[i];
    for (let i = raw.length - 1; i > 0; i--) ordered[i] = ordered[i] - ordered[i - 1] + 128;
    const stream = new Blob([ordered]).stream().pipeThrough(new CompressionStream('deflate'));
    const packed = await new Response(stream).blob();
    // Readers take a block of the full size as uncompressed.
    return packed.size < raw.length ? packed : new Blob([raw]);
}

/** The bytes in front of the blocks: what the file holds and how. */
function fileHeader(channels: Channel[], width: number, height: number) {
    const bytes: number[] = [];
    const text = (value: string) => { bytes.push(...new TextEncoder().encode(value), 0); };
    const int32 = (value: number) => [0, 8, 16, 24].map(shift => value >>> shift & 255);
    const number = (value: number) => { bytes.push(...int32(value)); };
    const float = (value: number) => { bytes.push(...new Uint8Array(new Float32Array([value]).buffer)); };
    const attribute = (name: string, type: string, write: () => void) => {
        text(name);
        text(type);
        const start = bytes.length;
        write();
        bytes.splice(start, 0, ...int32(bytes.length - start));
    };
    const window = () => [0, 0, width - 1, height - 1].forEach(value => number(value));
    number(20000630);
    // Version 2, in one part of blocks. Names above 31 characters need a mark.
    number(2 | 0x200 | (channels.some(({name}) => name.length > 31) ? 0x400 : 0));
    attribute('channels', 'chlist', () => {
        for (const {name, half} of channels) {
            text(name);
            [half ? 1 : 2, 0, 1, 1].forEach(value => number(value));
        }
        bytes.push(0);
    });
    // Rec. 709 primaries and white, the same as sRGB.
    attribute('chromaticities', 'chromaticities', () => [0.64, 0.33, 0.3, 0.6, 0.15, 0.06, 0.3127, 0.329].forEach(value => float(value)));
    attribute('compression', 'compression', () => bytes.push(3)); // ZIP
    attribute('dataWindow', 'box2i', window);
    attribute('displayWindow', 'box2i', window);
    attribute('lineOrder', 'lineOrder', () => bytes.push(0));
    attribute('pixelAspectRatio', 'float', () => float(1));
    attribute('screenWindowCenter', 'v2f', () => [0, 0].forEach(value => float(value)));
    attribute('screenWindowWidth', 'float', () => float(1));
    attribute('tiles', 'tiledesc', () => {
        number(BLOCK);
        number(BLOCK);
        bytes.push(0);
    });
    bytes.push(0);
    return new Uint8Array(bytes);
}

/**
 * Put the passes of a render in one OpenEXR file, which Nuke, Blender and other compositing programs read. `beauty`
 * becomes its main image, `alpha` that image's alpha channel, and every other pass a layer with its own name. The fourth
 * number of `beauty` is not kept. Blocks are compressed as soon as they are complete, so with `onTile` the
 * passes of a large print never need to be in memory all at once.
 */
export function createPassFile({width, height, colorBits = 32}: PassFileOptions): PassFile {
    if (![width, height].every(size => Number.isInteger(size) && size > 0)) throw Error(`createPassFile: width and height must be whole numbers above 0, received ${width} × ${height}`);
    if (colorBits !== 16 && colorBits !== 32) throw Error(`createPassFile: colorBits must be 16 or 32, received ${colorBits}`);
    const across = Math.ceil(width / BLOCK), down = Math.ceil(height / BLOCK);
    const blocks = new Map<number, {view: DataView<ArrayBuffer>; missing: number}>();
    const packed: Promise<Blob>[] = [];
    let channels: Channel[] | undefined, pixelBytes = 0;

    return {
        add(passes) {
            const found = listChannels(passes, colorBits === 16);
            if (!found.length) throw Error('createPassFile: there are no passes to add');
            if (channels && channels.map(({name}) => name).join() !== found.map(({name}) => name).join()) {
                throw Error('createPassFile: every tile needs the same passes');
            }
            channels = found;
            pixelBytes = found.reduce((sum, {half}) => sum + (half ? 2 : 4), 0);
            const {x, y, width: w, height: h} = passes;
            if (x < 0 || y < 0 || x + w > width || y + h > height) throw Error(`createPassFile: ${w} × ${h} pixels at ${x}, ${y} don't fit in ${width} × ${height}`);

            // The file starts with the top row, and passes with the bottom one.
            const top = height - y - h;
            for (let row = Math.floor(top / BLOCK); row * BLOCK < top + h; row++) {
                for (let column = Math.floor(x / BLOCK); column * BLOCK < x + w; column++) {
                    const left = column * BLOCK, start = row * BLOCK, index = row * across + column;
                    const blockWidth = Math.min(BLOCK, width - left), blockHeight = Math.min(BLOCK, height - start);
                    let block = blocks.get(index);
                    if (!block) {
                        if (index in packed) throw Error(`createPassFile: the pixels at ${x}, ${y} arrived twice`);
                        block = {view: new DataView(new ArrayBuffer(blockWidth * blockHeight * pixelBytes)), missing: blockWidth * blockHeight};
                        blocks.set(index, block);
                    }
                    const {view} = block;
                    const x0 = Math.max(left, x), x1 = Math.min(left + blockWidth, x + w);
                    const y0 = Math.max(start, top), y1 = Math.min(start + blockHeight, top + h);
                    for (let line = y0; line < y1; line++) {
                        const from = (height - 1 - line - y) * w - x;
                        // Each line holds its first channel from left to right, then the next.
                        let to = (line - start) * blockWidth * pixelBytes;
                        for (const {half, values, stride, offset} of channels) {
                            const source = values(passes)!, size = half ? 2 : 4;
                            for (let column = x0; offset < stride && column < x1; column++) {
                                const value = source[(from + column) * stride + offset], at = to + (column - left) * size;
                                if (half) view.setUint16(at, toHalf(value), true);
                                else view.setFloat32(at, value, true);
                            }
                            to += blockWidth * size;
                        }
                    }
                    block.missing -= (x1 - x0) * (y1 - y0);
                    if (block.missing > 0) continue;
                    blocks.delete(index);
                    packed[index] = compress(new Uint8Array(view.buffer));
                }
            }
        },
        async finish() {
            if (!channels || blocks.size || Object.keys(packed).length !== across * down) throw Error('createPassFile: some pixels have not arrived yet');
            const parts = await Promise.all(packed);
            const header = fileHeader(channels, width, height);
            const offsets = new DataView(new ArrayBuffer(parts.length * 8));
            let position = header.length + offsets.byteLength;
            const body = parts.flatMap((part, i) => {
                offsets.setBigUint64(i * 8, BigInt(position), true);
                position += 20 + part.size;
                return [new Int32Array([i % across, Math.floor(i / across), 0, 0, part.size]), part];
            });
            return new Blob([header, offsets, ...body], {type: 'image/x-exr'});
        },
    };
}

/** Offer a file as a download in the browser. */
export function downloadFile(file: Blob, name: string) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    // The download needs the address for a moment after the click.
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
