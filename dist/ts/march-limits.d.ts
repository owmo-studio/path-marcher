export declare const DEFAULT_MAX_STEPS = 2048;
export declare const DEFAULT_MAX_DISTANCE = 128;
export interface MarchLimits {
    /** Sphere-tracing steps per ray segment. A segment that uses them all ends its path as absorbed. */
    maxSteps?: number;
    /** Distance in scene units from a segment's origin beyond which the ray counts as a miss. */
    maxDistance?: number;
}
/** Apply defaults and reject values that would not compile or would march nowhere. */
export declare function resolveMarchLimits(limits?: MarchLimits): Required<MarchLimits>;
