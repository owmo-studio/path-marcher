import { type SDF, type Vec2, type Vec3 } from './geometry.js';
export declare function translate(child: SDF, by: Vec3): SDF;
/** Rotate about a pivot in the current space, defaulting to the origin. Angles are XYZ radians. */
export declare function rotate(child: SDF, angles: Vec3, { pivot }?: {
    pivot?: Vec3;
}): SDF;
/** Uniform scale about the origin or the given pivot, including distances. */
export declare function scale(child: SDF, factor: number, { pivot }?: {
    pivot?: Vec3;
}): SDF;
export type AxisOptions = {
    axis: 'x' | 'y' | 'z';
    offset?: number;
} | {
    axis: {
        point: Vec3;
        normal: Vec3;
    };
    offset?: never;
};
export type MirrorOptions = AxisOptions & {
    spacing?: number;
    clip?: boolean;
    keep?: 'positive' | 'negative';
};
export type RepeatOptions = AxisOptions & {
    spacing: number;
    range?: Vec2;
    mirror?: boolean;
    clip?: boolean;
};
/** Keep the source and its reflection. clip folds only the selected half. spacing is the total gap added. */
export declare function mirror(child: SDF, options: MirrorOptions): SDF;
/**
 * Repeat along one axis, optionally mirroring alternate copies. Indices are inclusive
 * and default to both directions without end. For an open range, supply a field with
 * bounds along that axis or clip to the cell. Finite ranges also support unbounded fields.
 */
export declare function repeat(child: SDF, options: RepeatOptions): SDF;
