type Vec3 = [number, number, number];
/** A sun or another distant light. */
export interface SunLight {
    type: 'sun';
    /** Direction from the scene toward the center of the sun, of any length. */
    direction: Vec3;
    /** Degrees from the sun's center to its edge, or to half brightness when environment() draws it. Above 0, up to 90. */
    angle: number;
    /** Linear RGB brightness of the sun's disc. Leave it out when environment() already draws the sun. */
    radiance?: Vec3;
    /** Whether the camera sees the light directly. Reflections and glass always show it. Needs `radiance`. Default: false. */
    visible?: boolean;
}
/** A glowing ball. */
export interface SphereLight {
    type: 'sphere';
    position: Vec3;
    radius: number;
    /** Linear RGB brightness of the surface. Leave it out when the scene's own shape glows here. */
    radiance?: Vec3;
    /** Whether the camera sees the light directly. Reflections and glass always show it. Needs `radiance`. Default: false. */
    visible?: boolean;
}
/** A glowing panel that shines from one side, toward cross(u, v). It is invisible from behind. */
export interface RectLight {
    type: 'rect';
    center: Vec3;
    /** From the center to the middle of one edge. */
    u: Vec3;
    /** From the center to the middle of a neighboring edge. */
    v: Vec3;
    /** Linear RGB brightness of the surface. Leave it out when the scene's own shape glows here. */
    radiance?: Vec3;
    /** Whether the camera sees the light directly. Reflections and glass always show it. Needs `radiance`. Default: false. */
    visible?: boolean;
}
/** A glowing ball that shines in a beam. It is invisible from outside the beam. */
export interface SpotLight {
    type: 'spot';
    position: Vec3;
    radius: number;
    /** Direction the beam points, of any length. */
    direction: Vec3;
    /** Degrees from the middle of the beam to where it falls to half brightness. Above 0, up to 90. */
    angle: number;
    /** Degrees over which the edge of the beam fades. Default: 5. */
    softness?: number;
    /** Linear RGB brightness of the surface in the middle of the beam. */
    radiance: Vec3;
    /** Whether the camera sees the light directly. Reflections and glass always show it. Default: false. */
    visible?: boolean;
}
export type Light = SunLight | SphereLight | RectLight | SpotLight;
/** Check the scene's lights and turn them into GLSL constants. No lights gives no code. */
export declare function lightConstants(lights?: Light[]): string;
export {};
