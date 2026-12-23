import type {Light} from '../path-marcher.js';
import type {Scene} from '../ts/scene';
import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

const materials = ['matte', 'glossy', 'rough metal', 'coated'];
const lamps: [string, Light][] = [
    ['sphere', {type: 'sphere', position: [0.3, 1.5, -0.4], radius: 0.6, radiance: [4, 2, 1]}],
    ['rect', {type: 'rect', center: [-0.6, 1.2, 0.3], u: [0.7, 0, 0], v: [0, 0.3, 0.6], radiance: [4, 2, 1]}],
    ['spot', {type: 'spot', position: [0.5, 1.6, 0.2], radius: 0.5, direction: [-0.4, -1, 0], angle: 35, softness: 20, radiance: [6, 3, 2]}],
    ['sun', {type: 'sun', direction: [0.6, 1, 0.3], angle: 20, radiance: [4, 2, 1]}],
];

// Light leaving a floor of four materials, in a black room lit only by the given lights.
function read(gl: WebGL2RenderingContext, lights: Light[], check: boolean, body = `
        uint kind = pixel.x % 4u;
        vec3 target = vec3(float(kind) * 100.0, 0.0, 0.0);
        vec3 from = normalize(vec3(-0.5, 0.75, 0.2));
        out_rgba = vec4(pathTrace(target + from, -from).rgb, 1.0);`, scene: Partial<Scene> = {}) {
    // Each material has its own floor, 100 units from the next, with its own copy of the lights.
    const copies = scene.map ? lights : lights.flatMap(light => materials.map((_, kind) => {
        const move = (p: [number, number, number]): [number, number, number] => [p[0] + kind * 100, p[1], p[2]];
        if (light.type === 'sun') return kind ? undefined : light;
        return light.type === 'rect' ? {...light, center: move(light.center)} : {...light, position: move(light.position)};
    }).filter(copy => copy !== undefined)) as Light[];
    const {vert: {quad}, pass: {draw}} = makeShaders({
        map: 'SDF map(vec3 p) { return SDF(p.y, vec3(floor(p.x / 100.0 + 0.5))); }',
        surfaceMaterial: `Material getMaterial(Hit hit) {
            Material m = newMaterial(hit.matID);
            m.albedo = vec3(0.8, 0.6, 0.4);
            m.roughness = 0.0;
            if (hit.matID.x > 0.5) { m.roughness = 0.35; m.ior = 1.5; }
            if (hit.matID.x > 1.5) { m.metallic = 1.0; m.anisotropy = 0.4; }
            if (hit.matID.x > 2.5) { m.metallic = 0.3; m.clearcoat = 1.0; m.clearcoatRoughness = 0.15; }
            return m;
        }`,
        environment: 'vec3 environment(vec3 d) { return vec3(0.0); }',
        lights: copies,
        ...scene,
    });
    const switchLine = 'aim.checks = drawnSeen > 0.0;';
    if (lights.length && !draw.includes(switchLine)) throw Error('Could not find the light check');
    return readMaterialSamples(gl, quad, (check ? draw : draw.replace(switchLine, 'aim.checks = false;'))
        .replace('void main()', 'void originalMain()') + `
        void main() {
            uvec2 pixel = uvec2(gl_FragCoord.xy);
            startSobol(pixel, uint(uSample));
            ${body}
        }`, 32);
}

function summarize(pixels: Float32Array, width: number) {
    return materials.map((_, kind) => {
        let n = 0, sum = 0, squares = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            if ((i / 4 % width) % 4 !== kind) continue;
            const value = pixels[i];
            if (!(Number.isFinite(value) && value >= 0)) throw Error(`Invalid ${materials[kind]} sample ${value}`);
            n++;
            sum += value;
            squares += value * value;
        }
        const mean = sum / n, variance = Math.max(0, squares / n - mean * mean);
        return {mean, variance, error: Math.sqrt(variance / n)};
    });
}

function rejects(light: unknown, reason: RegExp) {
    try {
        makeShaders({lights: [light as Light]});
    } catch (error) {
        if (reason.test(String(error))) return;
        throw error;
    }
    throw Error(`Accepted ${JSON.stringify(light)}`);
}

export function testLamps(gl: WebGL2RenderingContext) {
    const position = [0, 1, 0];
    rejects({type: 'sphere', position, radius: 0}, /radius must be more than 0/);
    rejects({type: 'sphere', position: [0, 1], radius: 1}, /position must be three finite numbers/);
    rejects({type: 'sphere', position, radius: 1, radiance: [1, -1, 1]}, /radiance must not be negative/);
    rejects({type: 'rect', center: position, u: [1, 0, 0], v: [2, 0, 0], radiance: [1, 1, 1]}, /parallel/);
    rejects({type: 'spot', position, radius: 1, direction: [0, -1, 0], angle: 30}, /radiance is required/);
    rejects({type: 'sphere', position, radius: 1, radiance: [1, 1, 1], visible: 1}, /visible must be true or false/);
    rejects({type: 'sphere', position, radius: 1, visible: true}, /visible only works with radiance/);
    rejects({type: 'spot', position, radius: 1, direction: [0, -1, 0], angle: 120, radiance: [1, 1, 1]}, /angle/);
    const off = makeShaders({lights: [{type: 'sphere', position: [0, 1, 0], radius: 1, radiance: [0, 0, 0]}]});
    if (off.pass.draw !== makeShaders().pass.draw) throw Error('A light with no brightness changed the shader');

    const width = gl.drawingBufferWidth;
    const lines: string[] = [], failures: string[] = [];
    const cases = [...lamps.map(([name, light]) => [name, [light]] as const), ['all four', lamps.map(([, light]) => light)] as const];
    for (const [name, lights] of cases) {
        const bounced = summarize(read(gl, [...lights], false), width);
        const checked = summarize(read(gl, [...lights], true), width);
        const ratios = materials.map((material, kind) => {
            const a = bounced[kind], b = checked[kind];
            const allowed = 5 * Math.hypot(a.error, b.error) + 1e-4;
            if (!(a.mean > 0.01)) failures.push(`${material} got no light from ${name}`);
            if (Math.abs(a.mean - b.mean) > allowed) failures.push(`${material} under ${name}: ${a.mean} became ${b.mean}, allowed ${allowed}`);
            const ratio = b.variance / a.variance;
            if (ratio > 0.7) failures.push(`${material} under ${name} kept ${(100 * ratio).toFixed(0)}% of its noise`);
            return `${(100 * ratio).toFixed(0)}%`;
        });
        lines.push(`${name} noise ${ratios.join(', ')}`);
    }

    // A matte surface under a ball that it sees whole: albedo × radiance × (radius / distance)² × cosine.
    const distance2 = 0.3 ** 2 + 1.5 ** 2 + 0.4 ** 2;
    const exact = 0.8 * 4 * 0.6 ** 2 / distance2 * 1.5 / Math.sqrt(distance2);
    const ball = summarize(read(gl, [lamps[0][1]], true), width)[0];
    if (Math.abs(ball.mean - exact) > 5 * ball.error + 1e-3) failures.push(`Matte under sphere: ${ball.mean}, exact ${exact} ± ${ball.error}`);

    // Shapes that glow in the scene itself: listing them, even a panel seen from behind, only cuts noise.
    const glowing = (lights: Light[]) => summarize(read(gl, lights, true, `
        vec3 from = normalize(vec3(-0.5, 0.75, 0.2));
        out_rgba = vec4(pathTrace(vec3(float(pixel.x % 4u) * 0.4 - 0.6, 0.0, 0.0) + 0.2 * from, -from).rgb, 1.0);`, {
        map: `SDF map(vec3 p) {
            SDF s = opUnion(SDF(p.y, vec3(0.0)), SDF(sdSphere(p - vec3(0.0, 1.2, 0.0), 0.3), vec3(9.0)));
            return opUnion(s, SDF(sdBox(p - vec3(1.2, 1.0, 0.0), vec3(0.01, 0.4, 0.4)), vec3(9.0)));
        }`,
        surfaceMaterial: `Material getMaterial(Hit hit) {
            Material m = newMaterial(hit.matID);
            m.albedo = vec3(hit.matID.x > 1.0 ? 0.0 : 0.8);
            m.emission = vec3(hit.matID.x > 1.0 ? 3.0 : 0.0);
            return m;
        }`,
    }), width);
    const unlisted = glowing([]);
    for (const [name, away] of [['facing', 1], ['facing away', -1]] as const) {
        const listed = glowing([{type: 'sphere', position: [0, 1.2, 0], radius: 0.3},
            {type: 'rect', center: [1.2 - 0.01 * away, 1, 0], u: [0, 0.4, 0], v: [0, 0, -0.4 * away]}]);
        let before = 0, after = 0;
        for (const [column, a] of unlisted.entries()) {
            const b = listed[column], allowed = 5 * Math.hypot(a.error, b.error) + 1e-4;
            if (Math.abs(a.mean - b.mean) > allowed) failures.push(`Glowing shapes, panel ${name}, column ${column}: ${a.mean} became ${b.mean}, allowed ${allowed}`);
            before += a.variance;
            after += b.variance;
        }
        if (after > 0.8 * before) failures.push(`Listing glowing shapes, panel ${name}, kept ${(100 * after / before).toFixed(0)}% of the noise`);
        lines.push(`glowing shapes, panel ${name}, ${(100 * after / before).toFixed(0)}%`);
    }

    // Seen directly: a panel from the front and the back, and a spot from inside and outside its beam.
    const views = read(gl, [lamps[1][1], {...lamps[2][1], angle: 20, softness: 0, direction: [0, -1, 0], position: [0, 6, 0]} as Light], true, `
        vec3 origins[4] = vec3[4](vec3(-0.6, 0.3, 0.3), vec3(-0.6, 3.0, 0.3), vec3(0.0, 4.0, 0.0), vec3(3.0, 6.0, 0.0));
        vec3 targets[4] = vec3[4](vec3(-0.6, 1.2, 0.3), vec3(-0.6, 1.2, 0.3), vec3(0.0, 6.0, 0.0), vec3(0.0, 6.0, 0.0));
        uint view = pixel.x % 4u;
        vec3 radiance;
        float dist = nearestLamp(origins[view], normalize(targets[view] - origins[view]), false, radiance);
        out_rgba = vec4(radiance.r, dist < NO_LAMP ? 1.0 : 0.0, 0.0, 1.0);`);
    const seen = [0, 1, 2, 3].map(view => [views[4 * view], views[4 * view + 1]].join());
    // This panel's cross(u, v) points down.
    const panel = seen.slice(0, 2).join(' '), spot = seen.slice(2).join(' ');
    if (panel !== '4,1 0,0') failures.push(`Panel seen from below and above: ${panel}`);
    if (spot !== '6,1 0,0') failures.push(`Spot seen in and out of its beam: ${spot}`);

    // The camera looks straight at a sphere, a panel and a sun, then at the sphere in a mirror. The sky
    // behind them is 0.25. Hidden lights only disappear from the direct views.
    const shown = (visible?: boolean) => summarize(read(gl, [
        {type: 'sphere', position: [0, 2, 0], radius: 0.3, radiance: [4, 2, 1], visible},
        {type: 'rect', center: [5, 3, 0], u: [0.5, 0, 0], v: [0, 0, 0.5], radiance: [4, 2, 1], visible},
        {type: 'sun', direction: [0, 1, 1], angle: 5, radiance: [4, 2, 1], visible},
    ], true, `
        vec3 origins[4] = vec3[4](vec3(0.0, 2.0, 3.0), vec3(5.0, 1.0, 0.0), vec3(10.0, 1.0, 0.0), vec3(0.0, 1.0, -3.0));
        vec3 toward[4] = vec3[4](vec3(0.0, 0.0, -1.0), vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 1.0), vec3(0.0, -1.0, 1.0));
        out_rgba = vec4(pathTrace(origins[pixel.x % 4u], normalize(toward[pixel.x % 4u])).rgb, 1.0);`, {
        map: 'SDF map(vec3 p) { return SDF(p.y, vec3(0.0)); }',
        surfaceMaterial: `Material getMaterial(Hit hit) {
            Material m = newMaterial(hit.matID);
            m.albedo = vec3(1.0);
            m.metallic = 1.0;
            m.roughness = 0.0;
            return m;
        }`,
        environment: 'vec3 environment(vec3 d) { return vec3(0.25); }',
    }), width).map(({mean}) => mean);
    const near = (values: number[], expected: number[]) => values.every((value, i) => Math.abs(value - expected[i]) < 0.02);
    const byDefault = shown(), hidden = shown(false), visible = shown(true);
    if (!near(hidden, [0.25, 0.25, 0.25, 4])) failures.push(`Hidden lights: ${hidden}`);
    if (!near(visible, [4, 4, 4.25, 4])) failures.push(`Visible lights: ${visible}`);
    if (byDefault.join() !== hidden.join()) failures.push(`Lights are not hidden by default: ${byDefault}`);
    if (failures.length) throw Error([...lines, ...failures].join('\n'));
    return `The light check keeps the average light. For ${materials.join(', ')}: ${lines.join('; ')}. Matte under sphere ${ball.mean.toFixed(4)}, exact ${exact.toFixed(4)}.`;
}
