export interface RayMarching {
    /** Sphere-tracing steps per ray segment. A segment that uses them all ends its path as absorbed. Default: 2048. */
    maxSteps?: number;
    /** Distance in scene units from a segment's origin beyond which the ray counts as a miss. Default: 128. */
    maxDistance?: number;
    /**
     * Fraction of the signed distance to advance per step, from 0.001 to 1. Lower it when a
     * distorted map overestimates distance and leaves holes. Smaller steps cost render time. Default: 1.
     */
    stepScale?: number;
    /**
     * Distance from a surface, in scene units, within which a march stops at each cell wall
     * from nextCellWall. Lower is faster. Too low skips geometry across a wall.
     * Scenes without nextCellWall ignore it. Default: 15.
     */
    cellWallReach?: number;
    /**
     * Let rays take steps longer than the distance to the nearest shape, and go back when a step was too long. This is
     * faster where rays pass close to surfaces. It needs a map that never overestimates the distance. Bent or
     * stretched shapes can lose thin parts and edges. Default: false.
     */
    longerSteps?: boolean;
}
/** Stop at a name that rayMarching doesn't have. For the settings as they were passed, before others join them. */
export declare function checkRayMarchingNames(settings?: RayMarching): void;
/** Apply defaults and reject values that would not compile or would march nowhere. */
export declare function resolveRayMarching(settings?: RayMarching): Required<RayMarching>;
