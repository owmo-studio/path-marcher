export declare const DEFAULT_MAX_STEPS = 2048;
export declare const DEFAULT_MAX_DISTANCE = 128;
export declare const DEFAULT_STEP_SCALE = 1;
export declare const DEFAULT_CUT_FACE_REACH = 15;
export interface MarchLimits {
    /** Sphere-tracing steps per ray segment. A segment that uses them all ends its path as absorbed. */
    maxSteps?: number;
    /** Distance in scene units from a segment's origin beyond which the ray counts as a miss. */
    maxDistance?: number;
    /**
     * Fraction of the signed distance to advance per step, from 0.001 to 1. Lower it when a
     * distorted map overestimates distance and leaves holes. Smaller steps cost render time.
     */
    stepScale?: number;
    /**
     * Distance from a surface, in scene units, within which a march stops at each cell plane
     * from nextCutFace. Lower is faster. Too low skips geometry across a cell boundary.
     * Scenes without nextCutFace ignore it.
     */
    cutFaceReach?: number;
    /**
     * Let rays take steps longer than the distance to the nearest shape, and go back when a step was too long. This is
     * faster where rays pass close to surfaces. It needs a map that never overestimates the distance. Bent or
     * stretched shapes can lose thin parts and edges. Default: false.
     */
    longerSteps?: boolean;
}
/** Apply defaults and reject values that would not compile or would march nowhere. */
export declare function resolveMarchLimits(limits?: MarchLimits): Required<MarchLimits>;
