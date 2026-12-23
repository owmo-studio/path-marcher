/** A sun or another distant light that the scene's environment() draws. */
export interface SunLight {
    type: 'sun';
    /** Direction from the scene toward the center of the sun, of any length. */
    direction: [number, number, number];
    /** Degrees from the sun's center to where its brightness falls to half, above 0 and up to 90. */
    angle: number;
}
export type Light = SunLight;
/** Check the scene's lights and turn them into GLSL constants. No lights gives no code. */
export declare function lightConstants(lights?: Light[]): string;
