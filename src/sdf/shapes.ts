import {checkBounds, leaf, origin, scalar, vec3, vector, type Placement, type SDFBounds, type Vec2, type Vec3} from './geometry.js';
import {definition} from './define.js';

type Solid = Placement & {matID?: Vec3};
const id = ({matID = origin}: Solid) => vec3(matID, 'matID');

export function sphere(options: Solid & {radius: number}) {
    const r = scalar(options.radius, 'radius', true);
    return leaf('sphere', options, [r, id(options)], {outerRadius: r, innerRadius: r});
}
export function box(options: Solid & {halfSize: Vec3}) {
    const size = vec3(options.halfSize, 'halfSize');
    if (Math.min(...size) <= 0) throw Error('halfSize must be positive');
    return leaf('box', options, [size, id(options)], {outerRadius: Math.hypot(...size), innerRadius: Math.min(...size)});
}
/** Centred on the Y axis. */
export function cylinder(options: Solid & {radius: number; halfHeight: number}) {
    const r = scalar(options.radius, 'radius', true), h = scalar(options.halfHeight, 'halfHeight', true);
    return leaf('cylinder', options, [h, r, id(options)], {outerRadius: Math.hypot(r, h), innerRadius: Math.min(r, h)});
}
/** Ring in XZ, with major radius and tube radius. */
export function torus(options: Solid & {radius: number; tube: number}) {
    const r = scalar(options.radius, 'radius', true), t = scalar(options.tube, 'tube', true);
    return leaf('torus', options, [r, t, id(options)], {outerRadius: r + t});
}
/** The XZ plane, positive above it. */
export function plane(options: Solid = {}) {
    return leaf('plane', options, [id(options)]);
}
/** Convex perimeter in local XY, with rounded edges extending halfThickness on either side. */
export function quad(options: Solid & {vertices: [Vec2, Vec2, Vec2, Vec2]; halfThickness: number}) {
    const h = scalar(options.halfThickness, 'halfThickness', true);
    const points = Array.from(options.vertices, v => vector(v, 'vertices', 2));
    if (points.length !== 4) throw Error('quad requires four vertices');
    const turns = points.map(([x, y], i) => {
        const [u, v] = points[(i+1)%4], [a, b] = points[(i+2)%4];
        return Math.sign((u-x)*(b-y) - (v-y)*(a-x));
    });
    if (!turns[0] || turns.some(t => t !== turns[0])) throw Error('quad requires convex perimeter order');
    const radius = Math.max(...points.map(v => Math.hypot(...v))) + h;
    return leaf('quad', options, [...points, h, id(options)], {outerRadius: radius});
}
/** Supply SDF name(vec3 p), including its material ID. */
export function custom(options: Placement & {name: string; glsl: string; bounds?: SDFBounds}) {
    return leaf(options.name, options, [], checkBounds(options.bounds), definition(options.name, options.glsl, {}));
}
