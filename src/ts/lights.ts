type Vec3 = [number, number, number];

/** A sun or another distant light. */
export interface SunLight {
    type: 'sun';
    /** Direction from the scene toward the center of the sun, of any length. */
    direction: Vec3;
    /** Degrees across the whole sun, or across the part at least half as bright as its middle when environment() draws it. Above 0, up to 180. */
    angle: number;
    /** Linear RGB brightness of the sun's disc. Leave it out when environment() already draws the sun. */
    radiance?: Vec3;
    /** How far the glow fades in from the edge of the disc, from 0, a hard edge, to 1, from the middle out. Needs `radiance`. Default: 0. */
    feather?: number;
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
    /** How far the glow fades in from the outline, from 0, a hard edge, to 1, from the middle out. Needs `radiance`. Default: 0. */
    feather?: number;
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
    /** How round the corners are, from 0, sharp, to 1, which makes a circle or a pill. Needs `radiance`. Default: 0. */
    rounded?: number;
    /** How far the glow fades in from the edges, from 0, a hard edge, to 1, from the middle out. Needs `radiance`. Default: 0. */
    feather?: number;
    /**
     * Degrees across the directions that every point of the panel shines in, around straight ahead. Near 0,
     * the light leaves as a straight column. Above 0, up to 180. The total light stays the same, so a
     * narrow panel is brighter. Needs `radiance`. Default: 180.
     */
    spread?: number;
    /** Whether the camera sees the light directly. Reflections and glass always show it. Needs `radiance`. Default: false. */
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
    radiance?: Vec3;
    /** How round the ends are, from 0, flat, to 1, half a ball. The length stays the same. Needs `radiance`. Default: 0. */
    rounded?: number;
    /** How far the glow fades in from the sides and ends, from 0, a hard edge, to 1, from the middle out. Needs `radiance`. Default: 0. */
    feather?: number;
    /**
     * Degrees across the directions that the tube shines in along its length, around straight out from its
     * side. Near 0, it only lights a band as wide as the tube is long. Above 0, up to 180. The total light
     * stays the same, so a narrow tube is brighter. Needs `radiance`. Default: 180.
     */
    spread?: number;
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
    /** Degrees across the whole beam, from edge to edge. Above 0, up to 360. */
    angle: number;
    /** How far the beam fades in from its edge, from 0, a hard edge, to 1, from the middle out. Default: 0. */
    feather?: number;
    /** Linear RGB brightness of the surface in the middle of the beam. */
    radiance: Vec3;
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

const float = (value: number) => value.toExponential(9);
const vec = (values: number[]) => `vec${values.length}(${values.map(float).join(', ')})`;
const NONE = [0, 0, 0];

/** How fast a panel or a tube dims away from straight ahead, and how much brighter it gets to make up for it. */
interface Spread { focus: number; gain: number }
const EVEN: Spread = {focus: 0, gain: 1};

function panelSpread(degrees: number): Spread {
    if (degrees === 180) return EVEN;
    // The light that leaves in every direction, 1 - focus * tan(a), adds up to this share of an even panel's.
    const half = degrees * Math.PI / 360, focus = 1 / Math.tan(half);
    return {focus, gain: 1 / (1 - half * focus)};
}

function tubeSpread(degrees: number, straight: number, curve: number, radius: number): Spread {
    if (degrees === 180) return EVEN;
    const steps = 1000;
    // Add up brightness times how large the tube looks, over the directions between its side and its ends.
    const total = (half: number, focus: number) => {
        let sum = 0;
        for (let i = 0; i < steps; i++) {
            const a = (i + 0.5) / steps * half;
            const size = 4 * straight * radius * Math.cos(a) + Math.PI * radius * Math.hypot(radius * Math.sin(a), curve * Math.cos(a));
            sum += Math.max(0, 1 - focus * Math.tan(a)) * size * Math.cos(a) * half / steps;
        }
        return sum;
    };
    const half = degrees * Math.PI / 360, focus = 1 / Math.tan(half);
    return {focus, gain: total(Math.PI / 2, 0) / total(half, focus)};
}

/** Check one light and write it as a GLSL Light. See lights.glsl for the fields. */
function lightConstant(light: Light, index: number) {
    const fail = (message: string): never => {
        throw Error(`lights[${index}]${message}`);
    };
    const vector = (name: string, value: unknown): number[] =>
        Array.isArray(value) && value.length === 3 && value.every(Number.isFinite)
            ? value : fail(`.${name} must be three finite numbers`);
    const unit = (name: string, value: unknown) => {
        const v = vector(name, value), length = Math.hypot(...v);
        return length > 0 && Number.isFinite(length) ? v.map(component => component / length) : fail(`.${name} must not be zero`);
    };
    const number = (name: string, value: unknown, above: number, most: number, unitName = ''): number =>
        typeof value === 'number' && Number.isFinite(value) && value > above && value <= most ? value
            : fail(`.${name} must be more than ${above}${most < Infinity ? ` and at most ${most}` : ''}${unitName}, received ${value}`);
    const glow = () => {
        if (light.radiance === undefined) return undefined;
        const value = vector('radiance', light.radiance);
        return value.every(channel => channel >= 0) ? value : fail('.radiance must not be negative');
    };
    if (light?.visible !== undefined) {
        if (typeof light.visible !== 'boolean') fail(`.visible must be true or false, received ${light.visible}`);
        if (light.radiance === undefined) fail('.visible only works with radiance, for lights that the renderer draws');
    }
    const share = (name: 'feather' | 'rounded') => {
        const value = (light as {feather?: number; rounded?: number})[name];
        if (value === undefined) return 0;
        if (!(typeof value === 'number' && value >= 0 && value <= 1)) fail(`.${name} must be from 0 to 1, received ${value}`);
        if (light.radiance === undefined) fail(`.${name} only works with radiance, for lights that the renderer draws`);
        return value;
    };
    const spread = () => {
        const {spread: value} = light as {spread?: number};
        if (value === undefined) return 180;
        if (light.radiance === undefined) fail('.spread only works with radiance, for lights that the renderer draws');
        return number('spread', value, 0, 180, ' degrees');
    };
    if ((light as {spread?: number})?.spread !== undefined && light.type !== 'rect' && light.type !== 'tube') fail('.spread only works on a rect or a tube');
    const write = (kind: string, center: number[], radiance: number[] | undefined,
        {u = NONE, v = NONE, size = 0, beam = [10, 11], feather = share('feather'), spread: {focus, gain} = EVEN}:
        {u?: number[]; v?: number[]; size?: number; beam?: number[]; feather?: number; spread?: Spread}) =>
        `Light(${kind}, ${vec(center)}, ${vec(u)}, ${vec(v)}, ${float(size)}, ${vec(beam)}, ${float(feather)}, ${float(focus)}, ${vec((radiance ?? NONE).map(channel => channel * gain))}, ${light.visible === true}, ${radiance !== undefined})`;

    switch (light?.type) {
        case 'sun': {
            const direction = unit('direction', light.direction), radiance = glow();
            // From the middle to the edge is a = angle / 2. 1 - cos(a) = 2 sin²(a / 2) stays precise for small angles.
            const drop = 2 * Math.sin(number('angle', light.angle, 0, 180, ' degrees') * Math.PI / 720) ** 2;
            if (radiance) return write('SUN_DISC', direction, radiance, {size: drop});
            // exp(-size * (1 - cos)) falls to half at this edge.
            return write('SUN_LOBE', direction, radiance, {size: Math.LN2 / drop});
        }
        case 'sphere':
            return write('BALL', vector('position', light.position), glow(), {size: number('radius', light.radius, 0, Infinity)});
        case 'rect': {
            const u = vector('u', light.u), v = vector('v', light.v);
            const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
            if (!(area > 1e-6 * Math.hypot(...u) * Math.hypot(...v))) fail('.u and .v must not be zero or parallel');
            return write('PANEL', vector('center', light.center), glow(), {u, v, size: share('rounded'), spread: panelSpread(spread())});
        }
        case 'tube': {
            const from = vector('from', light.from), to = vector('to', light.to), radius = number('radius', light.radius, 0, Infinity);
            const half = to.map((value, i) => (value - from[i]) / 2), length = Math.hypot(...half);
            if (!(length > 0 && Number.isFinite(length))) fail('.from and .to must be apart');
            // A short tube has less room for its round ends.
            const curve = share('rounded') * Math.min(radius, length);
            return write('TUBE', from.map((value, i) => value + half[i]), glow(), {
                u: half, v: [curve, 0, 0], size: radius, spread: tubeSpread(spread(), length - curve, curve, radius),
            });
        }
        case 'spot': {
            const edge = number('angle', light.angle, 0, 360, ' degrees') * Math.PI / 360;
            return write('BALL', vector('position', light.position), glow() ?? fail('.radiance is required for a spot'), {
                u: unit('direction', light.direction), size: number('radius', light.radius, 0, Infinity),
                // The beam fades instead of the ball's glow. A sliver of fade keeps a hard edge defined.
                beam: [edge * (1 - Math.max(share('feather'), 1e-4)), edge], feather: 0,
            });
        }
        default:
            return fail(`.type must be 'sun', 'sphere', 'rect', 'tube' or 'spot', received ${JSON.stringify((light as Light | undefined)?.type)}`);
    }
}

/** Check the scene's lights and turn them into GLSL constants, with the sky as one more. No lights gives no code. */
export function lightConstants(lights: Light[] = [], sky?: SkyLight) {
    // A light with no brightness is off.
    const lit = lights.map(lightConstant).filter((_, index) => lights[index].radiance?.every(channel => channel === 0) !== true);
    if (sky) lit.push(`Light(WHOLE_SKY, ${vec(NONE)}, ${vec(NONE)}, ${vec(NONE)}, ${float(sky.size)}, ${vec([10, 11])}, 0.0, 0.0, ${vec([sky.average, sky.average, sky.average])}, false, true)`);
    if (!lit.length) return '';
    // Constants let the compiler leave out the half that a scene doesn't use.
    const drawn = lit.map(light => light.endsWith('true)'));
    const narrowed = lights.some(light => (light.type === 'rect' || light.type === 'tube') && (light.spread ?? 180) < 180);
    // Lights with a narrow spread fade from view to the side, much like a feathered edge.
    const feathered = narrowed || lights.some(light => light.type !== 'sun' && light.feather);
    return `#define LIGHT_COUNT ${lit.length}${feathered ? '\n#define FEATHERED_LIGHTS' : ''}${narrowed ? '\n#define SPREAD_LIGHTS' : ''}${lights.some(light => light.type === 'tube') ? '\n#define TUBE_LIGHTS' : ''}${sky ? '\n#define SKY_LIGHT' : ''}
const bool ANY_DRAWN = ${drawn.includes(true)}, ANY_UNDRAWN = ${drawn.includes(false)};
const Light LIGHTS[LIGHT_COUNT] = Light[LIGHT_COUNT](
    ${lit.join(',\n    ')});`;
}
