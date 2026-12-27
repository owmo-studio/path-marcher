type Vec3 = [number, number, number];
/** The lowest and highest corners of a box, in scene units. A side can be Infinity. */
export interface Bounds {
    min?: Vec3;
    max?: Vec3;
}
/** Check a scene's bounds and turn them into GLSL constants. No bounds give no code. */
export declare function boundsConstants({ min, max }?: Bounds): string;
export {};
