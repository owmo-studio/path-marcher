import { type SDF, type Vec2, type Vec3 } from './geometry.js';
export declare function translate(child: SDF, by: Vec3): SDF;
export declare function rotate(child: SDF, angles: Vec3, { pivot }?: {
    pivot?: Vec3;
}): SDF;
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
export declare function mirror(child: SDF, options: MirrorOptions): SDF;
export declare function repeat(child: SDF, options: RepeatOptions): SDF;
