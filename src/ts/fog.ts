import {glslCount} from './bounces.js';
import {rejectUnknownNames, settingNames} from './old-names.js';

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

const NAMES = settingNames<Fog>({density: true, color: true, falloff: true, ground: true, forward: true, maxScatters: true});

/** Check the scene's fog and turn it into GLSL constants. No fog gives no code. */
export function fogConstants(fog?: Fog) {
    if (!fog) return '';
    rejectUnknownNames(fog, NAMES, 'fog.');
    const {density, color = [1, 1, 1], falloff = 1, ground = 0, forward = 0, maxScatters = 1} = fog;
    if (!(Number.isFinite(density) && density >= 0)) throw Error(`fog.density must be 0 or more, received ${density}`);
    if (!(Number.isFinite(falloff) && falloff >= 0)) throw Error(`fog.falloff must be 0 or more, received ${falloff}`);
    if (!Number.isFinite(ground)) throw Error(`fog.ground must be a number, received ${ground}`);
    if (!(forward >= -1 && forward <= 1)) throw Error(`fog.forward must be from -1 to 1, received ${forward}`);
    if (!(Array.isArray(color) && color.length === 3 && color.every(channel => channel >= 0 && channel <= 1))) {
        throw Error('fog.color must be three numbers from 0 to 1');
    }
    glslCount('fog.maxScatters', maxScatters);
    if (density === 0) return '';
    const float = (value: number) => value.toExponential(9);
    return `#define FOG
const int FOG_MAX_SCATTERS = ${maxScatters};
const float FOG_DENSITY = ${float(density)}, FOG_FALLOFF = ${float(falloff)}, FOG_GROUND = ${float(ground)};
// At exactly 1 or -1, light would never turn aside at all.
const float FOG_FORWARD = ${float(Math.abs(forward) < 1e-3 ? 0 : Math.max(-0.99, Math.min(0.99, forward)))};
const vec3 FOG_COLOR = vec3(${color.map(float).join(', ')});`;
}
