import type {RenderSize} from './render-buckets.js';
import type {ShaderDefines} from './shaders.js';

const STANDARD = ['beauty', 'albedo', 'normal', 'averageDepth'] as const;
// Kept for passes to come, so that adding them won't clash with a scene's own labels.
const RESERVED = ['depth', 'position', 'alpha', 'background', 'emission', 'diffuse', 'specular', 'transmission', 'volume'];
const NUMBERS: Record<string, number> = {float: 1, vec2: 2, vec3: 3, vec4: 4};

/**
 * A pass that a render can hand over besides the canvas: one of these, or a label from the scene's `aovs`.
 * All are averaged over the same samples. All but `beauty` describe the surface that the camera sees
 * first, or the glass itself where that is glass.
 */
export type PassName = typeof STANDARD[number] | (string & {});

/** Part of the image in pixels. y counts up from the bottom row. */
export interface PassRegion {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** The passes that were asked for, bottom row first. */
export interface RenderPasses extends PassRegion {
    /** The fewest samples per pixel anywhere in the region. Tiles differ while a render is under way. */
    samples: number;
    /** Each tile's part of the region, with the samples per pixel behind it. 0 means nothing is finished there yet. */
    tiles: (PassRegion & {samples: number})[];
    /**
     * The full render before displayTransform, four numbers a pixel: linear RGB with no upper limit, then the
     * facing total that displayTransform receives as alpha. Read the color as linear Rec. 709 (sRGB) primaries.
     */
    beauty?: Float32Array;
    /** Four numbers a pixel: linear surface color, then the share of samples that landed on a surface. The rest count as black. */
    albedo?: Float32Array;
    /** Four numbers a pixel: direction out of the surface in world space, from -1 to 1, then 0. Samples that landed on nothing count as zero. */
    normal?: Float32Array;
    /**
     * One number a pixel: distance straight ahead of the camera, averaged over the samples that landed.
     * Infinity where none did. Edges blend near and far, unlike a depth pass that holds the nearest surface.
     */
    averageDepth?: Float32Array;
    /** The scene's own passes by label, with as many numbers a pixel as each returns. Samples that landed on nothing count as zero. */
    aovs: Record<string, Float32Array>;
}

/**
 * The images that the draw pass averages. Beauty is always the first. The others share: `surface` holds the
 * color and the share that landed, and `angle` the direction and depth. WebGL 2 promises four at once.
 */
export type ImageName = 'beauty' | 'surface' | 'angle' | 'aovs';

/** One of the scene's passes, and where its numbers start in the image that they share. */
interface Label {
    name: string;
    numbers: number;
    start: number;
}

export interface PassPlan {
    names: readonly PassName[];
    images: ImageName[];
    labels: Label[];
}

/** How many numbers a scene's pass returns, from the function that has its label as a name. */
function countNumbers(label: string, code: string) {
    if (!/^[A-Za-z_]\w*$/.test(label)) throw Error(`aovs: "${label}" is not a valid GLSL name`);
    if ([...STANDARD, ...RESERVED].includes(label)) throw Error(`aovs: "${label}" is the name of a standard pass. Choose another label`);
    const plain = code.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ' ');
    const type = plain.match(new RegExp(`\\b(float|vec[234])\\s+${label}\\s*\\(`))?.[1];
    if (!type) throw Error(`aovs.${label}: expected a function such as float ${label}(Hit hit), returning a float, vec2, vec3 or vec4`);
    return NUMBERS[type];
}

/** Check the passes that were asked for, and choose the images that hold them. */
export function planPasses(names: readonly PassName[] = [], aovs: Record<string, string> = {}): PassPlan {
    const counts = new Map(Object.entries(aovs).map(([label, code]) => [label, countNumbers(label, code)]));
    const labels: Label[] = [];
    let start = 0;
    for (const name of new Set(names)) {
        if ((STANDARD as readonly string[]).includes(name)) continue;
        const numbers = counts.get(name);
        if (!numbers) throw Error(`passes: "${name}" is not available. Choose from ${[...STANDARD, ...counts.keys()].join(', ')}`);
        labels.push({name, numbers, start});
        start += numbers;
    }
    if (start > 4) {
        throw Error(`passes: the scene's own passes share four numbers a pixel, but these need ${start}: ${labels.map(({name, numbers}) => `${name} (${numbers})`).join(', ')}`);
    }

    const images: ImageName[] = ['beauty'];
    // Depth is averaged over the samples that landed, so it needs their share.
    if (names.includes('albedo') || names.includes('averageDepth')) images.push('surface');
    if (names.includes('normal') || names.includes('averageDepth')) images.push('angle');
    if (labels.length) images.push('aovs');
    return {names, images, labels};
}

/** Each extra image's place among the draw pass's outputs, such as SURFACE_IMAGE 1. */
export function imageDefines(images: readonly ImageName[]): ShaderDefines {
    const extra = images.slice(1).map((name, i): [string, number] => [`${name.toUpperCase()}_IMAGE`, i + 1]);
    return extra.length ? {RECORDS_LANDING: true, ...Object.fromEntries(extra)} : {};
}

/** GLSL that runs the requested passes of the scene and puts their numbers side by side. */
export function aovCode({labels}: PassPlan, aovs: Record<string, string> = {}) {
    const used = labels.reduce((sum, {numbers}) => sum + numbers, 0);
    const values = [...labels.map(({name}) => `${name}(hit)`), ...Array(4 - used).fill('0.0')];
    return `${Object.values(aovs).join('\n')}\nvec4 sceneAovs(Hit hit) { return vec4(${values.join(', ')}); }`;
}

/** Turn averaged images into the passes that were asked for. */
export function collectPasses({names, images, labels}: PassPlan, read: (image: ImageName) => Float32Array) {
    const collected: Pick<RenderPasses, 'beauty' | 'albedo' | 'normal' | 'averageDepth' | 'aovs'> = {aovs: {}};
    if (names.includes('beauty')) collected.beauty = read('beauty');
    const surface = images.includes('surface') ? read('surface') : undefined;
    const angle = images.includes('angle') ? read('angle') : undefined;
    if (names.includes('albedo')) collected.albedo = surface;
    if (names.includes('averageDepth')) {
        collected.averageDepth = Float32Array.from({length: angle!.length / 4}, (_, i) => surface![i * 4 + 3] > 0 ? angle![i * 4 + 3] / surface![i * 4 + 3] : Infinity);
    }
    if (names.includes('normal')) {
        for (let i = 3; i < angle!.length; i += 4) angle![i] = 0;
        collected.normal = angle;
    }
    if (labels.length) {
        const shared = read('aovs');
        for (const {name, numbers, start} of labels) {
            const values = new Float32Array(shared.length / 4 * numbers);
            for (let i = 0; i < values.length; i++) values[i] = shared[Math.floor(i / numbers) * 4 + start + i % numbers];
            collected.aovs[name] = values;
        }
    }
    return collected;
}

/** Fill in a region, which reaches the far edges of the image unless it says otherwise. */
export function resolveRegion(task: string, image: RenderSize, region: Partial<PassRegion> = {}): PassRegion {
    const {x = 0, y = 0} = region;
    const {width = image.width - x, height = image.height - y} = region;
    const fits = (start: number, size: number, limit: number) =>
        Number.isInteger(start) && Number.isInteger(size) && start >= 0 && size >= 1 && start + size <= limit;
    if (!fits(x, width, image.width) || !fits(y, height, image.height)) {
        throw Error(`${task}: the region ${width} × ${height} at ${x}, ${y} doesn't fit in the ${image.width} × ${image.height} image`);
    }
    return {x, y, width, height};
}
