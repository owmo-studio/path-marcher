import type {ShaderDefines} from './shaders.js';

/** The passes that beauty splits into. */
const LIGHT = ['background', 'emission', 'volume', 'diffuse', 'specular', 'transmission'] as const;
const STANDARD = ['beauty', 'albedo', 'alpha', 'normal', 'averageDepth', ...LIGHT] as const;
// Kept for passes to come, so that adding them won't clash with a scene's own labels.
const RESERVED = ['depth', 'position'];
const NUMBERS: Record<string, number> = {float: 1, vec2: 2, vec3: 3, vec4: 4};

/**
 * A pass that a render can hand over besides the canvas: one of these, or a label from the scene's `aovs`.
 * All are averaged over the same samples. `background`, `emission`, `volume`, `diffuse`, `specular` and
 * `transmission` add up to `beauty`. The others describe the surface that the camera sees first, or the
 * glass itself where that is glass.
 */
export type PassName = typeof STANDARD[number] | (string & {});
type LightName = typeof LIGHT[number];

/** Part of the image in pixels. y counts up from the bottom row. */
export interface PassRegion {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** The passes that were asked for, bottom row first. */
export interface RenderPasses extends PassRegion {
    /**
     * The samples per pixel that the whole region has. Clean parts stop at fewer, unless noiseThreshold is 0, so this is the most that
     * any pixel has. 0 while part of it has none.
     */
    samples: number;
    /** Each tile's part of the region, with the samples per pixel behind it. 0 means nothing is finished there yet. */
    tiles: (PassRegion & {samples: number})[];
    /**
     * The full render before exposure and displayTransform, four numbers a pixel: linear RGB with no upper limit, then the
     * facing total that displayTransform receives as alpha. Read the color as linear Rec. 709 (sRGB) primaries.
     */
    beauty?: Float32Array;
    /** Four numbers a pixel: linear surface color, then the share of samples that landed on a surface. The rest count as black. */
    albedo?: Float32Array;
    /** One number a pixel: the share of samples that landed on a surface, the same as the fourth of `albedo`. */
    alpha?: Float32Array;
    /** Four numbers a pixel: direction out of the surface in world space, from -1 to 1, then 0. Samples that landed on nothing count as zero. */
    normal?: Float32Array;
    /**
     * One number a pixel: distance straight ahead of the camera, averaged over the samples that landed.
     * Infinity where none did. Edges blend near and far, unlike a depth pass that holds the nearest surface.
     */
    averageDepth?: Float32Array;
    /**
     * The light passes, four numbers a pixel: linear RGB with no upper limit, then 0. What the camera sees first
     * decides which pass a sample's light goes to, with all the light that reaches it from elsewhere.
     * Together they add up to the color of `beauty`. A pass that the scene can't have is left out: `volume` without
     * fog, and `emission` or `transmission` if its code never mentions them.
     *
     * The sky, and lights seen directly.
     */
    background?: Float32Array;
    /** Glowing surfaces seen directly. */
    emission?: Float32Array;
    /** Light that fog scatters toward the camera. */
    volume?: Float32Array;
    /** Matte light, including light from below the surface (`subsurface`). */
    diffuse?: Float32Array;
    /** Reflections, including `clearcoat` and `sheen`. */
    specular?: Float32Array;
    /** Everything seen through glass. */
    transmission?: Float32Array;
    /** The scene's own passes by label, with as many numbers a pixel as each returns. Samples that landed on nothing count as zero. */
    aovs: Record<string, Float32Array>;
}

/**
 * The images that the draw pass averages. Beauty is always the first. Each light pass has its own. The others
 * share: `surface` holds the color and the share that landed, and `angle` the direction and depth.
 */
export type ImageName = 'beauty' | LightName | 'surface' | 'angle' | 'aovs';

/** How many images every WebGL 2 device can write at once. */
export const PROMISED_IMAGES = 4;

/** One of the scene's passes, and where its numbers start in the image that they share. */
interface Label {
    name: string;
    numbers: number;
    start: number;
}

export interface PassPlan {
    names: readonly PassName[];
    images: ImageName[];
    /** The images that each draw writes. Draws after the first repeat the same samples for those that didn't fit. */
    draws: ImageName[][];
    labels: Label[];
}

const isLight = (image: ImageName): image is LightName => (LIGHT as readonly string[]).includes(image);
const followsLight = (image: ImageName) => image === 'beauty' || isLight(image);

/** How many of the draws follow whole paths. The rest stop at the first surface, which takes far less time. */
export const countRenders = ({draws}: PassPlan) => draws.filter(images => images.some(followsLight)).length;

/** How many numbers a scene's pass returns, from the function that has its label as a name. */
function countNumbers(label: string, code: string) {
    if (!/^[A-Za-z_]\w*$/.test(label)) throw Error(`aovs: "${label}" is not a valid GLSL name`);
    if ([...STANDARD, ...RESERVED].includes(label)) throw Error(`aovs: "${label}" is the name of a standard pass. Choose another label`);
    const plain = code.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ' ');
    const type = plain.match(new RegExp(`\\b(float|vec[234])\\s+${label}\\s*\\(`))?.[1];
    if (!type) throw Error(`aovs.${label}: expected a function such as float ${label}(Hit hit), returning a float, vec2, vec3 or vec4`);
    return NUMBERS[type];
}

/**
 * Check the passes that were asked for, and choose the images that hold them. `absent` lists light passes that
 * the scene can't have. `fits` tells whether the device can write a number of images at once.
 */
export function planPasses(
    names: readonly PassName[] = [],
    aovs: Record<string, string> = {},
    {absent = [], fits = count => count <= PROMISED_IMAGES}: {absent?: readonly string[]; fits?: (count: number) => boolean} = {},
): PassPlan {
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

    const images: ImageName[] = ['beauty', ...LIGHT.filter(name => names.includes(name) && !absent.includes(name))];
    // Depth is averaged over the samples that landed, so it needs their share.
    if (['albedo', 'alpha', 'averageDepth'].some(name => names.includes(name))) images.push('surface');
    if (names.includes('normal') || names.includes('averageDepth')) images.push('angle');
    if (labels.length) images.push('aovs');

    let most = images.length;
    while (most > PROMISED_IMAGES && !fits(most)) most--;
    // The light comes first, so that as few draws as possible follow whole paths.
    const draws: ImageName[][] = [];
    for (let i = 0; i < images.length; i += most) draws.push(images.slice(i, i + most));
    return {names, images, draws, labels};
}

/** The uniform that holds an image's average so far. */
export type HistoryUniform = 'uTexture' | `u${Capitalize<Exclude<ImageName, 'beauty'>>}History`;
export const historyUniform = (image: ImageName) =>
    (image === 'beauty' ? 'uTexture' : `u${image[0].toUpperCase()}${image.slice(1)}History`) as HistoryUniform;

/** What a draw writes, and each image's place among its outputs, such as SURFACE_IMAGE 1. */
export function imageDefines(images: readonly ImageName[]): ShaderDefines {
    const defines: ShaderDefines = {};
    if (images[0] !== 'beauty') defines.SKIPS_BEAUTY = true;
    if (images.some(isLight)) defines.SPLITS_LIGHT = true;
    if (!images.some(followsLight)) defines.STOPS_AT_LANDING = true;
    images.forEach((name, i) => {
        if (followsLight(name)) return;
        defines.RECORDS_LANDING = true;
        defines[`${name.toUpperCase()}_IMAGE`] = i;
    });
    return defines;
}

/** GLSL that declares the light passes of a draw, reads their averages, adds a sample to each and writes them. */
export function splitImageCode(images: readonly ImageName[]) {
    const light = images.flatMap((name, i) => isLight(name) ? [{name, i, history: historyUniform(name)}] : []);
    if (!light.length) return '';
    const each = (line: (image: typeof light[number]) => string) => light.map(line).join('\n');
    return `${each(({name, i, history}) => `layout(location = ${i}) out vec4 out_${name};\nuniform sampler2D ${history};\nvec4 average_${name};`)}
void readSplit() {
${each(({name, history}) => `    average_${name} = texture(${history}, vTexcoord);`)}
}
void averageSplit() {
${each(({name}) => `    averageLight(average_${name}, lightSplit.${name});`)}
}
void writeSplit() {
${each(({name}) => `    out_${name} = average_${name};`)}
}`;
}

/** GLSL that runs the requested passes of the scene and puts their numbers side by side. */
export function aovCode({labels}: PassPlan, aovs: Record<string, string> = {}) {
    const used = labels.reduce((sum, {numbers}) => sum + numbers, 0);
    const values = [...labels.map(({name}) => `${name}(hit)`), ...Array(4 - used).fill('0.0')];
    return `${Object.values(aovs).join('\n')}\nvec4 sceneAovs(Hit hit) { return vec4(${values.join(', ')}); }`;
}

/** Turn averaged images into the passes that were asked for. */
export function collectPasses({names, images, labels}: PassPlan, read: (image: ImageName) => Float32Array) {
    const collected: Pick<RenderPasses, typeof STANDARD[number] | 'aovs'> = {aovs: {}};
    if (names.includes('beauty')) collected.beauty = read('beauty');
    for (const name of LIGHT) if (images.includes(name)) collected[name] = read(name);
    const surface = images.includes('surface') ? read('surface') : undefined;
    const angle = images.includes('angle') ? read('angle') : undefined;
    if (names.includes('albedo')) collected.albedo = surface;
    if (names.includes('alpha')) collected.alpha = Float32Array.from({length: surface!.length / 4}, (_, i) => surface![i * 4 + 3]);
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

/** Fill in a region, which reaches the far edges of the image unless it says otherwise. The image can itself be part of a larger one. */
export function resolveRegion(task: string, image: PassRegion, region: Partial<PassRegion> = {}): PassRegion {
    const {x = image.x, y = image.y} = region;
    const {width = image.x + image.width - x, height = image.y + image.height - y} = region;
    const fits = (start: number, size: number, first: number, limit: number) =>
        Number.isInteger(start) && Number.isInteger(size) && start >= first && size >= 1 && start + size <= first + limit;
    if (!fits(x, width, image.x, image.width) || !fits(y, height, image.y, image.height)) {
        const place = image.x || image.y ? ` at ${image.x}, ${image.y}` : '';
        throw Error(`${task}: the region ${width} × ${height} at ${x}, ${y} doesn't fit in the ${image.width} × ${image.height} image${place}`);
    }
    return {x, y, width, height};
}
