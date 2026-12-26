import {MAX_GLSL_INT} from './bounce-limits.js';

export const DEFAULT_MAX_STEPS = 2048;
export const DEFAULT_MAX_DISTANCE = 128;
export const DEFAULT_STEP_SCALE = 1;
export const DEFAULT_CUT_FACE_REACH = 15;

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
export function resolveMarchLimits(limits: MarchLimits = {}): Required<MarchLimits> {
    const {
        maxSteps = DEFAULT_MAX_STEPS, maxDistance = DEFAULT_MAX_DISTANCE,
        stepScale = DEFAULT_STEP_SCALE, cutFaceReach = DEFAULT_CUT_FACE_REACH, longerSteps = false,
    } = limits;
    if (!Number.isSafeInteger(maxSteps) || maxSteps < 1 || maxSteps > MAX_GLSL_INT) {
        throw Error(`marchLimits.maxSteps must be an integer from 1 to ${MAX_GLSL_INT}, received ${maxSteps}`);
    }
    // Keep the distance within single-precision range so it survives as a GLSL float.
    if (!(Number.isFinite(maxDistance) && maxDistance > 0 && maxDistance <= 3.4e38)) {
        throw Error(`marchLimits.maxDistance must be a positive finite number, received ${maxDistance}`);
    }
    if (!(Number.isFinite(stepScale) && stepScale >= 1e-3 && stepScale <= 1)) {
        throw Error(`marchLimits.stepScale must be a number from 0.001 to 1, received ${stepScale}`);
    }
    if (!(Number.isFinite(cutFaceReach) && cutFaceReach > 0 && cutFaceReach <= 3.4e38)) {
        throw Error(`marchLimits.cutFaceReach must be a positive finite number, received ${cutFaceReach}`);
    }
    if (typeof longerSteps !== 'boolean') throw Error(`marchLimits.longerSteps must be true or false, received ${longerSteps}`);
    return {maxSteps, maxDistance, stepScale, cutFaceReach, longerSteps};
}
