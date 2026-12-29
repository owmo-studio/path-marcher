import {MAX_GLSL_INT} from './bounces.js';
import {OLD_MARCHING, rejectOldNames, rejectUnknownNames, settingNames} from './old-names.js';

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

const NAMES = settingNames<RayMarching>({maxSteps: true, maxDistance: true, stepScale: true, cellWallReach: true, longerSteps: true});

/** Stop at a name that rayMarching doesn't have. For the settings as they were passed, before others join them. */
export function checkRayMarchingNames(settings?: RayMarching) {
    rejectOldNames(settings, OLD_MARCHING, 'rayMarching.');
    rejectUnknownNames(settings, NAMES, 'rayMarching.');
}

/** Apply defaults and reject values that would not compile or would march nowhere. */
export function resolveRayMarching(settings: RayMarching = {}): Required<RayMarching> {
    rejectOldNames(settings, OLD_MARCHING, 'rayMarching.');
    const {maxSteps = 2048, maxDistance = 128, stepScale = 1, cellWallReach = 15, longerSteps = false} = settings;
    if (!Number.isSafeInteger(maxSteps) || maxSteps < 1 || maxSteps > MAX_GLSL_INT) {
        throw Error(`rayMarching.maxSteps must be an integer from 1 to ${MAX_GLSL_INT}, received ${maxSteps}`);
    }
    // Keep the distance within single-precision range so it survives as a GLSL float.
    if (!(Number.isFinite(maxDistance) && maxDistance > 0 && maxDistance <= 3.4e38)) {
        throw Error(`rayMarching.maxDistance must be a positive finite number, received ${maxDistance}`);
    }
    if (!(Number.isFinite(stepScale) && stepScale >= 1e-3 && stepScale <= 1)) {
        throw Error(`rayMarching.stepScale must be a number from 0.001 to 1, received ${stepScale}`);
    }
    if (!(Number.isFinite(cellWallReach) && cellWallReach > 0 && cellWallReach <= 3.4e38)) {
        throw Error(`rayMarching.cellWallReach must be a positive finite number, received ${cellWallReach}`);
    }
    if (typeof longerSteps !== 'boolean') throw Error(`rayMarching.longerSteps must be true or false, received ${longerSteps}`);
    return {maxSteps, maxDistance, stepScale, cellWallReach, longerSteps};
}
