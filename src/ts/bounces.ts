/** Largest value a GLSL highp int literal or uniform can hold. */
export const MAX_GLSL_INT = 0x7fffffff;

export interface Bounces {
    /**
     * How many surfaces a path hits before chance can end it. From then on, paths that carry little light mostly end early, and
     * the others make up for it, so the brightness stays the same. Default: 4.
     */
    minBounces?: number;
    /** The most surfaces that a path hits, including the first. Closed, bright rooms need more, such as 512. Default: 64. */
    maxBounces?: number;
}

/** Reject counts that would not compile or would silently render nothing. */
export function glslCount(name: string, value: number) {
    if (!Number.isSafeInteger(value) || value < 1 || value > MAX_GLSL_INT) {
        throw Error(`${name} must be an integer from 1 to ${MAX_GLSL_INT}, received ${value}`);
    }
    return value;
}

/** Apply defaults and reject values that would not compile or would silently render nothing. */
export function resolveBounces({minBounces = 4, maxBounces = 64}: Bounces = {}): Required<Bounces> {
    return {minBounces: glslCount('minBounces', minBounces), maxBounces: glslCount('maxBounces', maxBounces)};
}
