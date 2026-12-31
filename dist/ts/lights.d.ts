type Vec3 = [number, number, number];
/** A sun or another distant light. */
export interface SunLight {
    type: 'sun';
    /** Direction from the scene toward the center of the sun, of any length. */
    direction: Vec3;
    /**
     * Degrees across the whole sun, or across the part at least half as bright as its middle when environment() draws it. Above 0,
     * up to 180. Default: 0.53, as seen from the earth. A sun that environment() draws has no default.
     */
    angle?: number;
    /** Linear RGB brightness of the sun's disc. Leave it out when environment() already draws the sun. */
    emission?: Vec3;
    /** How far the glow fades in from the edge of the disc, from 0, a hard edge, to 1, from the middle out. Needs `emission`. Default: 0. */
    feather?: number;
    /** Whether the camera sees the light directly. Reflections and glass always show it. Needs `emission`. Default: false. */
    visible?: boolean;
}
/** A glowing ball. */
export interface SphereLight {
    type: 'sphere';
    position: Vec3;
    radius: number;
    /** Linear RGB brightness of the surface. Leave it out when the scene's own shape glows here. */
    emission?: Vec3;
    /** How far the glow fades in from the outline, from 0, a hard edge, to 1, from the middle out. Needs `emission`. Default: 0. */
    feather?: number;
    /** Whether the camera sees the light directly. Reflections and glass always show it. Needs `emission`. Default: false. */
    visible?: boolean;
}
/** A glowing rectangle that shines from one side, toward `lookAt`. It is invisible from behind. */
export interface RectLight {
    type: 'rect';
    /** The middle of the rectangle. */
    position: Vec3;
    /** A point that the rectangle faces. Its width stays level, as with a camera. Facing straight up or down, its width runs along x. */
    lookAt: Vec3;
    width: number;
    height: number;
    /** Linear RGB brightness of the surface. Leave it out when the scene's own shape glows here. */
    emission?: Vec3;
    /** How round the corners are, from 0, sharp, to 1, which makes a circle or a pill. Needs `emission`. Default: 0. */
    rounded?: number;
    /** How far the glow fades in from the edges, from 0, a hard edge, to 1, from the middle out. Needs `emission`. Default: 0. */
    feather?: number;
    /**
     * Degrees across the directions that every point of the rectangle shines in, around straight ahead. Near 0,
     * the light leaves as a straight column. Above 0, up to 180. The total light stays the same, so a
     * narrow beam is brighter. Needs `emission`. Default: 180.
     */
    spread?: number;
    /** Whether the camera sees the light directly. Reflections and glass always show it. Needs `emission`. Default: false. */
    visible?: boolean;
}
/** A glowing tube, such as a neon or fluorescent light. */
export interface TubeLight {
    type: 'tube';
    /** The middle of one end. */
    from: Vec3;
    /** The middle of the other end. */
    to: Vec3;
    radius: number;
    /** Linear RGB brightness of the surface. Leave it out when the scene's own shape glows here. */
    emission?: Vec3;
    /** How round the ends are, from 0, flat, to 1, half a ball. The length stays the same. Needs `emission`. Default: 0. */
    rounded?: number;
    /** How far the glow fades in from the sides and ends, from 0, a hard edge, to 1, from the middle out. Needs `emission`. Default: 0. */
    feather?: number;
    /**
     * Degrees across the directions that the tube shines in along its length, around straight out from its
     * side. Near 0, it only lights a band as wide as the tube is long. Above 0, up to 180. The total light
     * stays the same, so a narrow tube is brighter. Needs `emission`. Default: 180.
     */
    spread?: number;
    /** Whether the camera sees the light directly. Reflections and glass always show it. Needs `emission`. Default: false. */
    visible?: boolean;
}
/** A glowing ball that shines in a beam. It is invisible from outside the beam. */
export interface SpotLight {
    type: 'spot';
    position: Vec3;
    radius: number;
    /** A point in the middle of the beam. */
    lookAt: Vec3;
    /** Degrees across the whole beam, from edge to edge. Above 0, up to 360. */
    spread: number;
    /** How far the beam fades in from its edge, from 0, a hard edge, to 1, from the middle out. Default: 0. */
    feather?: number;
    /** Linear RGB brightness of the surface in the middle of the beam. */
    emission: Vec3;
    /** Whether the camera sees the light directly. Reflections and glass always show it. Default: false. */
    visible?: boolean;
}
/** All that environment() draws, once the renderer has measured it. See sky-light.ts. */
export interface SkyLight {
    /** Average brightness, over all directions. */
    average: number;
    /** The solid angle of its bright parts together. */
    size: number;
}
export type Light = SunLight | SphereLight | RectLight | TubeLight | SpotLight;
/** A shape to aim some bounces at. It adds neither a surface nor light. Rectangles face lookAt. */
export type SamplingTarget = (Pick<RectLight, 'type' | 'position' | 'lookAt' | 'width' | 'height'> | Pick<SphereLight, 'type' | 'position' | 'radius'> | Pick<TubeLight, 'type' | 'from' | 'to' | 'radius'>) & {
    emission?: never;
};
/** Keep targets in the same order as appending them to lights, before any automatically detected suns. */
export declare function lightConstants(lights?: Light[], targets?: SamplingTarget[], environment?: SkyLight | SunLight[]): string;
export {};
