import {rejectUnknownNames, settingNames} from './old-names.js';

type Vec3 = [number, number, number];

/** The lowest and highest corners of a box, in scene units. A side can be Infinity. */
export interface Bounds {
    min?: Vec3;
    max?: Vec3;
}

const NAMES = settingNames<Bounds>({min: true, max: true});
// Beyond any scene, but small enough to divide by the least part of a direction.
const ENDLESS = 1e9;

/** Check a scene's bounds and turn them into GLSL constants. No bounds give no code. */
export function boundsConstants(bounds: Bounds = {}) {
    rejectUnknownNames(bounds, NAMES, 'bounds.');
    const {min = [-Infinity, -Infinity, -Infinity], max = [Infinity, Infinity, Infinity]} = bounds;
    for (const [name, corner] of Object.entries({min, max})) {
        if (!Array.isArray(corner) || corner.length !== 3 || !corner.every(side => typeof side === 'number' && !Number.isNaN(side))) {
            throw Error(`bounds.${name} must be three numbers, which can be Infinity, received ${corner}`);
        }
    }
    if (!min.every((low, axis) => low < max[axis])) throw Error('bounds.min must be below bounds.max on every axis');
    if (![...min, ...max].some(Number.isFinite)) return '';
    // A surface can lie exactly on the box. Leave room, so that rays start clearly outside it.
    const corner = (sides: number[], way: number) =>
        `vec3(${sides.map(side => Math.min(ENDLESS, Math.max(-ENDLESS, side + way * 1e-3 * Math.max(1, Math.abs(side)))).toExponential(9)).join(', ')})`;
    return `#define SCENE_HAS_BOUNDS\nconst vec3 BOUNDS_LOW = ${corner(min, -1)}, BOUNDS_HIGH = ${corner(max, 1)};`;
}
