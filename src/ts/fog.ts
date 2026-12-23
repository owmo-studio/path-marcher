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
export function fogConstants(fog?: Fog) {
    if (!fog) return '';
    const {density, color = [1, 1, 1], falloff = 0} = fog;
    if (!(Number.isFinite(density) && density >= 0)) throw Error(`fog.density must be 0 or more, received ${density}`);
    if (!(Number.isFinite(falloff) && falloff >= 0)) throw Error(`fog.falloff must be 0 or more, received ${falloff}`);
    if (!(Array.isArray(color) && color.length === 3 && color.every(channel => channel >= 0 && channel <= 1))) {
        throw Error('fog.color must be three numbers from 0 to 1');
    }
    if (density === 0) return '';
    const float = (value: number) => value.toExponential(9);
    return `#define FOG
const float FOG_DENSITY = ${float(density)}, FOG_FALLOFF = ${float(falloff)};
const vec3 FOG_COLOR = vec3(${color.map(float).join(', ')});`;
}
