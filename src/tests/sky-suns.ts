import type {Light} from '../path-marcher.js';
import {defineScene} from '../ts/scene';
import {findSkySuns} from '../ts/sky-suns';

const disc = (toward: string, degrees: number, brightness: number) => `vec3 environment(vec3 d) {
    return dot(d, normalize(vec3(${toward}))) > ${Math.cos(degrees * Math.PI / 180).toFixed(9)} ? vec3(${brightness.toFixed(1)}) : vec3(0.3, 0.5, 0.9);
}`;
const lobe = (toward: string, power: number, brightness: number) =>
    `vec3(${brightness.toFixed(1)}) * pow(max(0.0, dot(d, normalize(vec3(${toward})))), ${power.toFixed(1)})`;

// Each sky, and the direction and smallest and largest angle of every sun that the scan should find.
type Sun = [[number, number, number], number, number];
const skies: [string, string | undefined, Sun[]][] = [
    ['the default sky', undefined, [[[-0.6, 0.8, 0.75], 8, 12]]],
    ['an even sky', 'vec3 environment(vec3 d) { return vec3(1.0); }', []],
    ['a black sky', 'vec3 environment(vec3 d) { return vec3(0.0); }', []],
    ['a gradient', 'vec3 environment(vec3 d) { return mix(vec3(0.2), vec3(0.4, 0.6, 1.0), 0.5 + 0.5 * d.y); }', []],
    ['a bright upper half', 'vec3 environment(vec3 d) { return vec3(d.y > 0.0 ? 1.0 : 0.05); }', []],
    ['a sun as small as the real one', disc('0.3, 1.0, 0.2', 0.27, 40000), [[[0.3, 1, 0.2], 0.2, 0.4]]],
    ['a sun straight above', disc('0.0, 1.0, 0.0', 3, 300), [[[0, 1, 0], 1.5, 2.5]]],
    ['a sun on the seam between scan faces', disc('1.0, 1.0, 0.0', 3, 300), [[[1, 1, 0], 1.5, 2.5]]],
    ['two suns', `vec3 environment(vec3 d) { return 0.2 + ${lobe('1.0, 0.6, 0.0', 400, 60)} + ${lobe('-0.6, 0.5, 0.7', 150, 20)}; }`,
        [[[1, 0.6, 0], 2.5, 4.5], [[-0.6, 0.5, 0.7], 4.5, 6.5]]],
    ['a sky with invalid values', 'vec3 environment(vec3 d) { return vec3(sqrt(d.y - 2.0)); }', []],
    ['a sky that does not compile', 'vec3 environment(vec3 d) { return nothing; }', []],
];

export function testSkySuns(gl: WebGL2RenderingContext) {
    const failures: string[] = [], found: string[] = [];
    const unit = (v: number[]) => v.map(value => value / Math.hypot(...v));
    for (const [name, environment, expected] of skies) {
        const suns = findSkySuns(gl, defineScene({environment}));
        found.push(`${name}: ${suns.map(({angle}) => `${angle}°`).join(' and ') || 'none'}`);
        const matched = suns.length === expected.length && expected.every(([direction, least, most]) => suns.some(sun => {
            const apart = Math.acos(Math.min(1, unit(sun.direction).reduce((sum, value, i) => sum + value * unit(direction)[i], 0))) * 180 / Math.PI;
            return apart < 0.6 && sun.angle >= least && sun.angle <= most;
        }));
        if (!matched) failures.push(`In ${name}, found ${JSON.stringify(suns)}`);
    }
    // A sun that the scene lists replaces the scan. Other lights don't.
    const lists = (light: Light) => findSkySuns(gl, defineScene({lights: [light]})).length;
    if (lists({type: 'sun', direction: [0, 1, 0], angle: 5})) failures.push('Scanned the sky of a scene that lists its sun');
    if (!lists({type: 'sphere', position: [0, 3, 0], radius: 1, radiance: [1, 1, 1]})) failures.push('Skipped the sky of a scene with a lamp');
    if (gl.getError() !== gl.NO_ERROR || gl.getParameter(gl.FRAMEBUFFER_BINDING) !== null) failures.push('The scan left the context in a different state');
    if (failures.length) throw Error(failures.join('\n'));
    return `The sky scan finds suns and leaves other skies alone. ${found.join('; ')}.`;
}
