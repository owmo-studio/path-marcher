/** Mist that fills the air of a scene. It never fills glass. */
export interface Fog {
    /** How often light meets the mist, per scene unit. After 1 / density units, 37% gets through. */
    density: number;
    /** Linear RGB share of the light that survives each scatter, from 0 to 1. Default: white. */
    color?: [number, number, number];
    /**
     * How quickly the fog thins with height, per scene unit. It falls to 37% of `density` at 1 / falloff
     * units above the ground. 0 is the same everywhere, which hides the sky. Default: 1.
     */
    falloff?: number;
    /** Height (y) of the ground, where `density` applies. Fog gets thicker below it. Default: 0. */
    ground?: number;
    /**
     * Which way light scatters, from -1 to 1. Above 0 it mostly goes on ahead, as in real fog, which glows
     * around lights and the sun. Below 0 it mostly turns back. Default: 0, evenly in every direction.
     */
    forward?: number;
    /**
     * How many times light can scatter in the mist. Once keeps lamps and beams free of bright dots, but makes
     * thick fog in daylight dark and grey. 4 is enough for most mist, and 8 for very thick fog. Default: 1.
     */
    maxScatters?: number;
}
/** Check the scene's fog and turn it into GLSL constants. No fog gives no code. */
export declare function fogConstants(fog?: Fog): string;
