export declare const DEFAULT_ROULETTE_DEPTH = 4;
export declare const DEFAULT_MAX_SURFACE_HITS = 64;
/** Largest value a GLSL highp int literal or uniform can hold. */
export declare const MAX_GLSL_INT = 2147483647;
export interface BounceLimits {
    rouletteDepth?: number;
    maxSurfaceHits?: number;
}
/** Reject counts that would not compile or would silently render nothing. */
export declare function glslCount(name: string, value: number): number;
/** Apply defaults and reject values that would not compile or would silently render nothing. */
export declare function resolveBounceLimits(limits?: BounceLimits): Required<BounceLimits>;
