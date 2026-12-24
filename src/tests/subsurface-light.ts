import type {Light} from '../path-marcher.js';
import type {Scene} from '../ts/scene';
import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';
import {lamps} from './lamps';

const bodies = ['ball', 'thin sheet', 'half matte'];

// Light leaving three wax bodies in a room lit only by the given lights, with or without the light checks.
function read(gl: WebGL2RenderingContext, scene: Partial<Scene>, check: boolean) {
    const {vert: {quad}, pass: {draw}} = makeShaders({
        map: `SDF map(vec3 p) {
            SDF ball = SDF(sdSphere(p, 0.5), vec3(0.0));
            SDF sheet = SDF(sdBox(p - vec3(100.0, 0.0, 0.0), vec3(0.6, 0.02, 0.6)), vec3(1.0));
            SDF box = SDF(sdBox(p - vec3(200.0, 0.0, 0.0), vec3(0.4)), vec3(2.0));
            return opUnion(ball, opUnion(sheet, box));
        }`,
        surfaceMaterial: `Material getMaterial(Hit hit) {
            Material m = newMaterial(hit.matID);
            m.albedo = vec3(0.2, 0.5, 0.4);
            m.subsurface = hit.matID.x > 1.5 ? 0.5 : 1.0;
            m.subsurfaceColor = vec3(0.9, 0.6, 0.3);
            m.subsurfaceRadius = vec3(0.12, 0.05, 0.03);
            m.ior = 1.4;
            m.roughness = 0.5;
            return m;
        }`,
        environment: 'vec3 environment(vec3 d) { return vec3(0.0); }',
        ...scene,
        // Each body has its own copy of the lights, 100 units from the next.
        lights: scene.lights?.flatMap(light => bodies.map((_, i) => {
            const move = (p: [number, number, number]): [number, number, number] => [p[0] + i * 100, p[1], p[2]];
            if (light.type === 'sun') return i ? undefined : light;
            if (light.type === 'tube') return {...light, from: move(light.from), to: move(light.to)};
            return light.type === 'rect' ? {...light, center: move(light.center)} : {...light, position: move(light.position)};
        }).filter(copy => copy !== undefined)) as Light[],
    });
    const macro = '#define SUBSURFACE\n';
    if (!draw.includes(macro)) throw Error('The scene uses subsurface, but its light checks are missing');
    const pixels = readMaterialSamples(gl, quad, (check ? draw : draw.replace(macro, '')).replace('void main()', 'void originalMain()') + `
        void main() {
            uvec2 pixel = uvec2(gl_FragCoord.xy);
            startSobol(pixel, uint(uSample));
            vec3 target = vec3(float(pixel.x % 3u) * 100.0, 0.0, 0.0);
            // From above and from below, so light also shines through.
            vec3 from = normalize(vec3(-0.5, pixel.y % 2u == 0u ? 0.75 : -0.75, 0.2));
            out_rgba = vec4(pathTrace(target + from * 1.5, -from).rgb, 1.0);
        }`, 24);
    const width = gl.drawingBufferWidth;
    return bodies.map((body, kind) => {
        let n = 0, sum = 0, squares = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            if ((i / 4 % width) % 3 !== kind) continue;
            const value = pixels[i] + pixels[i + 1] + pixels[i + 2];
            if (!(Number.isFinite(value) && value >= 0)) throw Error(`Invalid sample ${value} from the ${body}`);
            n++;
            sum += value;
            squares += value * value;
        }
        const mean = sum / n, variance = Math.max(0, squares / n - mean * mean);
        return {mean, variance, error: Math.sqrt(variance / n)};
    });
}

export function testSubsurfaceLight(gl: WebGL2RenderingContext) {
    const lines: string[] = [], failures: string[] = [];
    const small = {type: 'sphere', position: [0.5, 1.5, 0.3], radius: 0.25, radiance: [20, 20, 20]} as Light;
    const sky = 'vec3 environment(vec3 d) { return vec3(0.2) + 30.0 * smoothstep(0.95, 0.97, dot(d, normalize(vec3(0.6, 1.0, 0.3)))); }';
    const cases: [string, Partial<Scene>][] = [
        ['rect', {lights: [lamps[1][1]]}],
        ['spot', {lights: [lamps[2][1]]}],
        ['sun', {lights: [lamps[3][1]]}],
        ['small sphere', {lights: [small]}],
        ['two lamps and a sky', {lights: [lamps[0][1], lamps[1][1]], environment: 'vec3 environment(vec3 d) { return vec3(0.3); }'}],
        ['a sun in the sky', {lights: [{type: 'sun', direction: [0.6, 1, 0.3], angle: 32}], environment: sky}],
        ['a lamp in mist', {lights: [lamps[0][1]], fog: {density: 0.3, falloff: 0, forward: 0.4}}],
    ];
    for (const [name, scene] of cases) {
        const before = read(gl, scene, false), after = read(gl, scene, true);
        lines.push(`${name} noise ` + bodies.map((body, i) => {
            const a = before[i], b = after[i], allowed = 5 * Math.hypot(a.error, b.error) + 1e-4;
            if (!(a.mean > 0.01)) failures.push(`the ${body} got no light from ${name}`);
            if (Math.abs(a.mean - b.mean) > allowed) failures.push(`the ${body} under ${name}: ${a.mean} became ${b.mean}, allowed ${allowed}`);
            return `${Math.round(100 * b.variance / a.variance)}%`;
        }).join(', '));
        // Big, close lamps are easy to find by chance. Small ones are where the checks have to help.
        if (name === 'small sphere' && !(after[0].variance < 0.3 * before[0].variance)) failures.push('A small lamp left most of its grain on wax');
    }
    if (failures.length) throw Error([...failures, ...lines].join('\n'));
    return `Checking lamps from inside wax keeps its brightness. ${lines.join('; ')}.`;
}
