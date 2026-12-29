/** Largest value a GLSL highp int literal or uniform can hold. */
export declare const MAX_GLSL_INT = 2147483647;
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
export declare function glslCount(name: string, value: number): number;
/** Apply defaults and reject values that would not compile or would silently render nothing. */
export declare function resolveBounces({ minBounces, maxBounces }?: Bounces): Required<Bounces>;
