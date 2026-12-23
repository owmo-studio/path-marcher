/** Mist that fills the air of a scene. It never fills glass. */
export interface Fog {
    /** How often light meets the mist, per scene unit. After 1 / density units, 37% gets through. */
    density: number;
    /** Linear RGB share of the light that survives each scatter, from 0 to 1. Default: white. */
    color?: [number, number, number];
    /**
     * How quickly the fog thins with height, per scene unit. `density` then applies at y = 0, and falls
     * to 37% at 1 / falloff units above it. Default: 0, the same everywhere.
     */
    falloff?: number;
}
/** Check the scene's fog and turn it into GLSL constants. No fog gives no code. */
export declare function fogConstants(fog?: Fog): string;
