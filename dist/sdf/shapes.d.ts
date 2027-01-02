import { type Placement, type SDFBounds, type Vec2, type Vec3 } from './geometry.js';
type Solid = Placement & {
    matID?: Vec3;
};
export declare function sphere(options: Solid & {
    radius: number;
}): import("./geometry.js").SDF;
export declare function box(options: Solid & {
    halfSize: Vec3;
}): import("./geometry.js").SDF;
/** Centred on the Y axis. */
export declare function cylinder(options: Solid & {
    radius: number;
    halfHeight: number;
}): import("./geometry.js").SDF;
/** Ring in XZ, with major radius and tube radius. */
export declare function torus(options: Solid & {
    radius: number;
    tube: number;
}): import("./geometry.js").SDF;
/** The XZ plane, positive above it. */
export declare function plane(options?: Solid): import("./geometry.js").SDF;
/** Convex perimeter in local XY, with rounded edges extending halfThickness on either side. */
export declare function quad(options: Solid & {
    vertices: [Vec2, Vec2, Vec2, Vec2];
    halfThickness: number;
}): import("./geometry.js").SDF;
/** Supply SDF name(vec3 p), including its material ID. */
export declare function custom(options: Placement & {
    name: string;
    glsl: string;
    bounds?: SDFBounds;
}): import("./geometry.js").SDF;
export {};
