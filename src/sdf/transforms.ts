import {make, origin, scalar, vec3, type SDF, type Vec2, type Vec3} from './geometry.js';

export function translate(child: SDF, by: Vec3) {
    return make({kind: 'translate', child, by: vec3(by, 'translation')});
}
/** Rotate about a pivot in the current space, defaulting to the origin. Angles are XYZ radians. */
export function rotate(child: SDF, angles: Vec3, {pivot = origin}: {pivot?: Vec3} = {}) {
    return make({kind: 'rotate', child, angles: vec3(angles, 'rotation'), pivot: vec3(pivot, 'pivot')});
}
/** Uniform scale about the origin or the given pivot, including distances. */
export function scale(child: SDF, factor: number, {pivot = origin}: {pivot?: Vec3} = {}) {
    return make({kind: 'scale', child, factor: scalar(factor, 'scale', true), pivot: vec3(pivot, 'pivot')});
}

export type AxisOptions = {axis: 'x' | 'y' | 'z'; offset?: number} | {axis: {point: Vec3; normal: Vec3}; offset?: never};
export type MirrorOptions = AxisOptions & {spacing?: number; clip?: boolean; keep?: 'positive' | 'negative'};
export type RepeatOptions = AxisOptions & {spacing: number; range?: Vec2; mirror?: boolean; clip?: boolean};

function plane({axis, offset}: AxisOptions) {
    if (typeof axis === 'string') {
        if (!['x','y','z'].includes(axis)) throw Error('Unknown axis');
        const normal: Vec3 = [0,0,0];
        normal['xyz'.indexOf(axis)] = 1;
        return {normal, offset: scalar(offset ?? 0, 'offset')};
    }
    if (offset !== undefined) throw Error('Use axis.point instead of offset with a custom plane');
    const n = vec3(axis.normal, 'normal'), length = Math.hypot(...n);
    if (!length) throw Error('Expected nonzero plane normal');
    const normal = n.map(v => v/length) as Vec3;
    return {normal, offset: scalar(vec3(axis.point, 'point').reduce((s,v,i) => s + v*normal[i], 0), 'point')};
}
/** Keep the source and its reflection. clip folds only the selected half. spacing is the total gap added. */
export function mirror(child: SDF, options: MirrorOptions) {
    const {keep = 'positive', clip = false, spacing = 0} = options;
    if (scalar(spacing, 'spacing') < 0) throw Error('Negative mirror spacing');
    if (keep !== 'positive' && keep !== 'negative') throw Error('Unknown side to keep');
    return make({kind: 'mirror', child, ...plane(options), clip, spacing, side: clip && keep === 'negative' ? -1 : 1});
}
/**
 * Repeat along one axis, optionally mirroring alternate copies. Indices are inclusive
 * and default to both directions without end. For an open range, supply a field with
 * bounds along that axis or clip to the cell. Finite ranges also support unbounded fields.
 */
export function repeat(child: SDF, options: RepeatOptions) {
    const {range = [-Infinity, Infinity], mirror = false, clip = false} = options;
    const valid = (n: number) => Number.isInteger(n) && Math.abs(n) < 2**24;
    if (range.length !== 2 || !(valid(range[0]) || range[0] === -Infinity) ||
        !(valid(range[1]) || range[1] === Infinity) || range[0] > range[1])
        throw Error('Invalid repeat range: expected ordered cell indices');
    return make({kind: 'repeat', child, ...plane(options), mirror, clip, range: [...range],
        spacing: scalar(options.spacing, 'spacing', true)});
}
