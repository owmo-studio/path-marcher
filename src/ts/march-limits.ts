import {MAX_GLSL_INT} from './bounce-limits.js';

export const DEFAULT_MAX_STEPS = 2048;
export const DEFAULT_MAX_DISTANCE = 128;

export interface MarchLimits {
    /** Sphere-tracing steps per ray segment. A segment that uses them all ends its path as absorbed. */
    maxSteps?: number;
    /** Distance in scene units from a segment's origin beyond which the ray counts as a miss. */
    maxDistance?: number;
}

/** Apply defaults and reject values that would not compile or would march nowhere. */
export function resolveMarchLimits(limits: MarchLimits = {}): Required<MarchLimits> {
    const {maxSteps = DEFAULT_MAX_STEPS, maxDistance = DEFAULT_MAX_DISTANCE} = limits;
    if (!Number.isSafeInteger(maxSteps) || maxSteps < 1 || maxSteps > MAX_GLSL_INT) {
        throw Error(`marchLimits.maxSteps must be an integer from 1 to ${MAX_GLSL_INT}, received ${maxSteps}`);
    }
    // Keep the distance within single-precision range so it survives as a GLSL float.
    if (!(Number.isFinite(maxDistance) && maxDistance > 0 && maxDistance <= 3.4e38)) {
        throw Error(`marchLimits.maxDistance must be a positive finite number, received ${maxDistance}`);
    }
    return {maxSteps, maxDistance};
}
