import type {RenderSize} from './render-buckets.js';
import type {ShaderDefines} from './shaders.js';

const OUTPUTS = ['light', 'albedo', 'normal', 'depth', 'custom'] as const;

/**
 * What a render can hand over besides the canvas, averaged over the same samples as the light. All but
 * `light` describe the surface that the camera sees first, or the glass itself where that is glass.
 */
export type OutputName = typeof OUTPUTS[number];

/** Part of the image in pixels. y counts up from the bottom row. */
export interface OutputRegion {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** The outputs that were asked for, bottom row first. All but `depth` have four numbers a pixel. */
export interface RenderOutputs extends OutputRegion {
    /** The fewest samples per pixel anywhere in the region. Tiles differ while a render is under way. */
    samples: number;
    /** Each tile's part of the region, with the samples per pixel behind it. 0 means nothing is finished there yet. */
    tiles: (OutputRegion & {samples: number})[];
    /** Linear RGB with no upper limit, then the facing total that displayTransform receives as alpha. */
    light?: Float32Array;
    /** Surface color, then the share of samples that landed on a surface. The rest count as black. */
    albedo?: Float32Array;
    /** Direction out of the surface in scene axes, from -1 to 1, then 0. Samples that landed on nothing count as zero. */
    normal?: Float32Array;
    /** One number a pixel: distance straight ahead of the camera, over the samples that landed. Infinity where none did. */
    depth?: Float32Array;
    /** What the scene's customOutput() returns. Samples that landed on nothing count as zero. */
    custom?: Float32Array;
}

/**
 * The images that the draw pass averages. Light is always the first. The others share: `surface` holds the
 * color and the share that landed, and `angle` the direction and depth. WebGL 2 promises four at once.
 */
export type ImageName = 'light' | 'surface' | 'angle' | 'custom';

export function checkOutputs(outputs: readonly string[]) {
    for (const name of outputs) {
        if (!(OUTPUTS as readonly string[]).includes(name)) throw Error(`outputs: "${name}" is not available. Choose from ${OUTPUTS.join(', ')}`);
    }
}

export function drawnImages(outputs: readonly OutputName[] = []): ImageName[] {
    const asks = (...names: OutputName[]) => names.some(name => outputs.includes(name));
    const images: ImageName[] = ['light'];
    // Depth is averaged over the samples that landed, so it needs their share.
    if (asks('albedo', 'depth')) images.push('surface');
    if (asks('normal', 'depth')) images.push('angle');
    if (asks('custom')) images.push('custom');
    return images;
}

/** Each extra image's place among the draw pass's outputs, such as SURFACE_IMAGE 1. */
export function imageDefines(images: readonly ImageName[]): ShaderDefines {
    const extra = images.slice(1).map((name, i): [string, number] => [`${name.toUpperCase()}_IMAGE`, i + 1]);
    return extra.length ? {RECORDS_LANDING: true, ...Object.fromEntries(extra)} : {};
}

/** Turn averaged images into the outputs that were asked for. */
export function collectOutputs(outputs: readonly OutputName[], read: (image: ImageName) => Float32Array) {
    const collected: Partial<Record<OutputName, Float32Array>> = {};
    const [, ...extra] = drawnImages(outputs);
    const images = Object.fromEntries(extra.map(name => [name, read(name)])) as Partial<Record<ImageName, Float32Array>>;
    const {surface, angle, custom} = images;
    if (outputs.includes('light')) collected.light = read('light');
    if (outputs.includes('albedo')) collected.albedo = surface;
    if (outputs.includes('depth')) {
        collected.depth = Float32Array.from({length: angle!.length / 4}, (_, i) => surface![i * 4 + 3] > 0 ? angle![i * 4 + 3] / surface![i * 4 + 3] : Infinity);
    }
    if (outputs.includes('normal')) {
        for (let i = 3; i < angle!.length; i += 4) angle![i] = 0;
        collected.normal = angle;
    }
    if (outputs.includes('custom')) collected.custom = custom;
    return collected;
}

/** Fill in a region, which reaches the far edges of the image unless it says otherwise. */
export function resolveRegion(task: string, image: RenderSize, region: Partial<OutputRegion> = {}): OutputRegion {
    const {x = 0, y = 0} = region;
    const {width = image.width - x, height = image.height - y} = region;
    const fits = (start: number, size: number, limit: number) =>
        Number.isInteger(start) && Number.isInteger(size) && start >= 0 && size >= 1 && start + size <= limit;
    if (!fits(x, width, image.width) || !fits(y, height, image.height)) {
        throw Error(`${task}: the region ${width} × ${height} at ${x}, ${y} doesn't fit in the ${image.width} × ${image.height} image`);
    }
    return {x, y, width, height};
}
