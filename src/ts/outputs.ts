import type {RenderSize} from './render-buckets.js';

const OUTPUTS = ['light'] as const;

/** `light` is average linear RGB with no upper limit, then the facing total that displayTransform receives as alpha. */
export type OutputName = typeof OUTPUTS[number];

/** Part of the image in pixels. y counts up from the bottom row. */
export interface OutputRegion {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface RenderOutputs extends OutputRegion {
    /** The fewest samples per pixel anywhere in the region. Tiles differ while a render is under way. */
    samples: number;
    /** Each tile's part of the region, with the samples per pixel behind it. 0 means nothing is finished there yet. */
    tiles: (OutputRegion & {samples: number})[];
    /** Four numbers a pixel, bottom row first. */
    light: Float32Array;
}

export function checkOutputs(outputs: readonly string[]) {
    for (const name of outputs) {
        if (!(OUTPUTS as readonly string[]).includes(name)) throw Error(`outputs: "${name}" is not available. Choose from ${OUTPUTS.join(', ')}`);
    }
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
