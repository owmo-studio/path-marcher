import {OLD_LIGHT, OLD_RECT, OLD_SPOT, rejectOldNames, rejectUnknownNames, settingNames} from './old-names.js';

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
export type SamplingTarget = (
    | Pick<RectLight, 'type' | 'position' | 'lookAt' | 'width' | 'height'>
    | Pick<SphereLight, 'type' | 'position' | 'radius'>
    | Pick<TubeLight, 'type' | 'from' | 'to' | 'radius'>
) & {emission?: never};

const NAMES: Record<Light['type'], string[]> = {
    sun: settingNames<SunLight>({type: true, direction: true, angle: true, emission: true, feather: true, visible: true}),
    sphere: settingNames<SphereLight>({type: true, position: true, radius: true, emission: true, feather: true, visible: true}),
    rect: settingNames<RectLight>({
        type: true, position: true, lookAt: true, width: true, height: true, emission: true, rounded: true, feather: true, spread: true, visible: true,
    }),
    tube: settingNames<TubeLight>({type: true, from: true, to: true, radius: true, emission: true, rounded: true, feather: true, spread: true, visible: true}),
    spot: settingNames<SpotLight>({type: true, position: true, radius: true, lookAt: true, spread: true, feather: true, emission: true, visible: true}),
};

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

const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Check one light and write it as a GLSL Light. See lights.glsl for the fields. */
function lightConstant(light: Light, path: string) {
    const fail = (message: string): never => {
        throw Error(path + message);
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
        if (light.emission === undefined) return undefined;
        const value = vector('emission', light.emission);
        return value.every(channel => channel >= 0) ? value : fail('.emission must not be negative');
    };
    /** The unit direction from the light's position to the point that it shines at. */
    const ahead = (position: number[], lookAt: unknown) => {
        const way = vector('lookAt', lookAt).map((value, i) => value - position[i]), length = Math.hypot(...way);
        return length > 0 && Number.isFinite(length) ? way.map(value => value / length) : fail('.lookAt must be away from its position');
    };
    rejectOldNames(light, {...OLD_LIGHT, ...light?.type === 'rect' && OLD_RECT, ...light?.type === 'spot' && OLD_SPOT}, path + '.');
    if (light?.visible !== undefined) {
        if (typeof light.visible !== 'boolean') fail(`.visible must be true or false, received ${light.visible}`);
        if (light.emission === undefined) fail('.visible only works with emission, for lights that the renderer draws');
    }
    const share = (name: 'feather' | 'rounded') => {
        const value = (light as {feather?: number; rounded?: number})[name];
        if (value === undefined) return 0;
        if (!(typeof value === 'number' && value >= 0 && value <= 1)) fail(`.${name} must be from 0 to 1, received ${value}`);
        if (light.emission === undefined) fail(`.${name} only works with emission, for lights that the renderer draws`);
        return value;
    };
    /** How wide a panel or a tube shines. */
    const spread = () => {
        const {spread: value} = light as {spread?: number};
        if (value === undefined) return 180;
        if (light.emission === undefined) fail('.spread only works with emission, for lights that the renderer draws');
        return number('spread', value, 0, 180, ' degrees');
    };
    if ((light as {spread?: number})?.spread !== undefined && (light.type === 'sun' || light.type === 'sphere')) fail('.spread only works on a rect, a tube or a spot');
    const write = (kind: string, center: number[], radiance: number[] | undefined,
        {u = NONE, v = NONE, size = 0, beam = [10, 11], feather = share('feather'), spread: {focus, gain} = EVEN}:
        {u?: number[]; v?: number[]; size?: number; beam?: number[]; feather?: number; spread?: Spread}) =>
        `Light(${kind}, ${vec(center)}, ${vec(u)}, ${vec(v)}, ${float(size)}, ${vec(beam)}, ${float(feather)}, ${float(focus)}, ${vec((radiance ?? NONE).map(channel => channel * gain))}, ${light.visible === true}, ${radiance !== undefined})`;

    if (Object.prototype.hasOwnProperty.call(NAMES, light?.type)) rejectUnknownNames(light, NAMES[light.type], path + '.', `A ${light.type} light`);
    switch (light?.type) {
        case 'sun': {
            const direction = unit('direction', light.direction), radiance = glow(), {angle = radiance && 0.53} = light;
            if (angle === undefined) return fail('.angle is needed for a sun that environment() draws, without emission. It says how wide the sun is there');
            // From the middle to the edge is a = angle / 2. 1 - cos(a) = 2 sin²(a / 2) stays precise for small angles.
            const drop = 2 * Math.sin(number('angle', angle, 0, 180, ' degrees') * Math.PI / 720) ** 2;
            if (radiance) return write('SUN_DISC', direction, radiance, {size: drop});
            // exp(-size * (1 - cos)) falls to half at this edge.
            return write('SUN_LOBE', direction, radiance, {size: Math.LN2 / drop});
        }
        case 'sphere':
            return write('BALL', vector('position', light.position), glow(), {size: number('radius', light.radius, 0, Infinity)});
        case 'rect': {
            const position = vector('position', light.position), forward = ahead(position, light.lookAt);
            const width = number('width', light.width, 0, Infinity), height = number('height', light.height, 0, Infinity);
            // The renderer needs half of each edge. The panel shines toward cross(u, v). Straight up or down, its width is along x,
            // also when a sum such as 0.1 + 0.2 leaves a rounding error, which would turn the panel any way.
            const level = Math.hypot(forward[0], forward[2]), across = level > 1e-9 ? [forward[2] / level, 0, -forward[0] / level] : [1, 0, 0];
            const u = across.map(value => value * width / 2), v = cross(forward, across).map(value => value * height / 2);
            return write('PANEL', position, glow(), {u, v, size: share('rounded'), spread: panelSpread(spread())});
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
            const edge = number('spread', light.spread, 0, 360, ' degrees') * Math.PI / 360, position = vector('position', light.position);
            return write('BALL', position, glow() ?? fail('.emission is required for a spot'), {
                u: ahead(position, light.lookAt), size: number('radius', light.radius, 0, Infinity),
                // The beam fades instead of the ball's glow. A sliver of fade keeps a hard edge defined.
                beam: [edge * (1 - Math.max(share('feather'), 1e-4)), edge], feather: 0,
            });
        }
        default:
            return fail(`.type must be 'sun', 'sphere', 'rect', 'tube' or 'spot', received ${JSON.stringify((light as Light | undefined)?.type)}`);
    }
}

/** Keep targets in the same order as appending them to lights, before any automatically detected suns. */
export function lightConstants(lights: Light[] = [], targets: SamplingTarget[] = [], environment?: SkyLight | SunLight[]) {
    if (!Array.isArray(targets)) throw Error('scene.samplingTargets must be an array');
    // A light with no brightness is off.
    const lit = lights.map((light, i) => lightConstant(light, `lights[${i}]`))
        .filter((_, index) => lights[index].emission?.every(channel => channel === 0) !== true);
    targets.forEach((target, i) => {
        const path = `samplingTargets[${i}]`;
        if (target?.type !== 'rect' && target?.type !== 'sphere' && target?.type !== 'tube')
            throw Error(`${path}.type must be 'rect', 'sphere' or 'tube'`);
        if (target.emission !== undefined) throw Error(`${path}.emission is not a setting. To add light, use lights instead`);
        lit.push(lightConstant(target, path));
    });
    const sky = Array.isArray(environment) ? undefined : environment;
    if (Array.isArray(environment)) environment.forEach((sun, i) => lit.push(lightConstant(sun, `suns[${i}]`)));
    if (sky) lit.push(`Light(WHOLE_SKY, ${vec(NONE)}, ${vec(NONE)}, ${vec(NONE)}, ${float(sky.size)}, ${vec([10, 11])}, 0.0, 0.0, ${vec([sky.average, sky.average, sky.average])}, false, true)`);
    if (!lit.length) return '';
    // Constants let the compiler leave out the half that a scene doesn't use.
    const drawn = lit.map(light => light.endsWith('true)'));
    const narrowed = lights.some(light => (light.type === 'rect' || light.type === 'tube') && (light.spread ?? 180) < 180);
    // Lights with a narrow spread fade from view to the side, much like a feathered edge.
    const feathered = narrowed || lights.some(light => light.type !== 'sun' && light.feather);
    const tubes = lights.some(light => light.type === 'tube') || targets.some(target => target.type === 'tube');
    return `#define LIGHT_COUNT ${lit.length}${feathered ? '\n#define FEATHERED_LIGHTS' : ''}${narrowed ? '\n#define SPREAD_LIGHTS' : ''}${tubes ? '\n#define TUBE_LIGHTS' : ''}${sky ? '\n#define SKY_LIGHT' : ''}
const bool ANY_DRAWN = ${drawn.includes(true)}, ANY_UNDRAWN = ${drawn.includes(false)};
const Light LIGHTS[LIGHT_COUNT] = Light[LIGHT_COUNT](
    ${lit.join(',\n    ')});`;
}
