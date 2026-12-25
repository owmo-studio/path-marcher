export const DEFAULT_ROULETTE_DEPTH = 4;
export const DEFAULT_MAX_SURFACE_HITS = 64;

/** Largest value a GLSL highp int literal or uniform can hold. */
export const MAX_GLSL_INT = 0x7fffffff;

export interface BounceLimits {
    rouletteDepth?: number;
    maxSurfaceHits?: number;
}

/** Reject counts that would not compile or would silently render nothing. */
export function glslCount(name: string, value: number) {
    if (!Number.isSafeInteger(value) || value < 1 || value > MAX_GLSL_INT) {
        throw Error(`${name} must be an integer from 1 to ${MAX_GLSL_INT}, received ${value}`);
    }
    return value;
}

/** Apply defaults and reject values that would not compile or would silently render nothing. */
export function resolveBounceLimits(limits: BounceLimits = {}): Required<BounceLimits> {
    return {
        rouletteDepth: glslCount('bounceLimits.rouletteDepth', limits.rouletteDepth ?? DEFAULT_ROULETTE_DEPTH),
        maxSurfaceHits: glslCount('bounceLimits.maxSurfaceHits', limits.maxSurfaceHits ?? DEFAULT_MAX_SURFACE_HITS),
    };
}
