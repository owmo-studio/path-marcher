import type {Light} from '../path-marcher.js';
import type {Scene} from '../ts/scene';
import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

const materials = ['matte', 'glossy', 'rough metal', 'coated'];
export const lamps: [string, Light][] = [
    ['sphere', {type: 'sphere', position: [0.3, 1.5, -0.4], radius: 0.6, emission: [4, 2, 1]}],
    ['rect', {type: 'rect', position: [-0.6, 1.2, 0.3], lookAt: [-0.6, 0.2, 0.8], width: 1.4, height: 1.3416, emission: [4, 2, 1]}],
    ['spot', {type: 'spot', position: [0.5, 1.6, 0.2], radius: 0.5, lookAt: [0.1, 0.6, 0.2], spread: 90, feather: 0.45, emission: [6, 3, 2]}],
    ['sun', {type: 'sun', direction: [0.6, 1, 0.3], angle: 40, emission: [4, 2, 1]}],
];
const feathered: [string, Light][] = [
    ['feathered sphere', {...lamps[0][1], feather: 1} as Light],
    ['feathered round rect', {...lamps[1][1], feather: 0.5, rounded: 1} as Light],
    ['feathered sun', {...lamps[3][1], feather: 0.7} as Light],
];
const tubes: [string, Light][] = [
    ['tube', {type: 'tube', from: [-1.2, 1.1, 0.4], to: [0.8, 1.6, -0.5], radius: 0.2, emission: [6, 3, 2]}],
    ['feathered round tube', {type: 'tube', from: [0.1, 1, 0.9], to: [-0.3, 1.3, -0.4], radius: 0.4, rounded: 0.6, feather: 0.6, emission: [8, 3, 2]}],
    ['tube seen end-on', {type: 'tube', from: [0.2, 0.9, 0.1], to: [0.6, 2.9, 0.3], radius: 0.4, emission: [4, 2, 1]}],
];

const narrow: [string, Light][] = [
    ['narrow rect', {type: 'rect', position: [0.1, 1.5, -0.1], lookAt: [0.08, 0.5, 0.04], width: 1.6, height: 1.4142, spread: 40, emission: [4, 2, 1]}],
    ['narrow feathered round rect', {type: 'rect', position: [0.3, 1.4, 0], lookAt: [0.5222, 0.4, 0], width: 1, height: 1.8439, spread: 70, rounded: 1, feather: 0.5, emission: [6, 2, 1]}],
    ['narrow tube', {...tubes[0][1], spread: 50} as Light],
    ['narrow round tube', {type: 'tube', from: [-0.4, 1, 0.3], to: [0.5, 1.5, -0.2], radius: 0.4, rounded: 0.8, spread: 100, emission: [6, 3, 2]}],
];
// Lights whose middle is below the floor, with one edge above it.
const low: [string, Light][] = [
    ['low sphere', {type: 'sphere', position: [1.2, -0.2, -0.3], radius: 0.7, emission: [4, 2, 1]}],
    ['low rect', {type: 'rect', position: [1.2, -0.1, -0.3], lookAt: [0.2, -0.1, -0.3], width: 1.6, height: 1.4, emission: [4, 2, 1]}],
];

// A copy of the lights for each of `count` places along x, 100 units apart. They all share one sun.
export function copyLights(lights: Light[], count: number) {
    return lights.flatMap(light => Array.from({length: count}, (_, i) => {
        const move = (p: [number, number, number]): [number, number, number] => [p[0] + i * 100, p[1], p[2]];
        if (light.type === 'sun') return i ? undefined : light;
        if (light.type === 'tube') return {...light, from: move(light.from), to: move(light.to)};
        return {...light, position: move(light.position), ...'lookAt' in light && {lookAt: move(light.lookAt)}};
    }).filter(copy => copy !== undefined)) as Light[];
}

// Light leaving a floor of four materials, in a black room lit only by the given lights.
export function read(gl: WebGL2RenderingContext, lights: Light[], check: boolean, body = `
        uint kind = pixel.x % 4u;
        vec3 target = vec3(float(kind) * 100.0, 0.0, 0.0);
        vec3 from = normalize(vec3(-0.5, 0.75, 0.2));
        out_rgba = vec4(pathTrace(target + from, -from).rgb, 1.0);`, scene: Partial<Scene> = {}, samples = 32) {
    // Each material has its own floor, 100 units from the next, with its own copy of the lights.
    const copies = scene.map ? lights : copyLights(lights, materials.length);
    const {vert: {quad}, pass: {draw}} = makeShaders({
        map: 'SDF map(vec3 p) { return SDF(p.y, vec3(floor(p.x / 100.0 + 0.5))); }',
        getMaterial: `Material getMaterial(Hit hit) {
            Material m = newMaterial();
            m.albedo = vec3(0.8, 0.6, 0.4);
            m.roughness = 0.0;
            m.ior = 1.0;
            if (hit.matID.x > 0.5) { m.roughness = sqrt(0.35); m.ior = 1.5; }
            if (hit.matID.x > 1.5) { m.metallic = 1.0; m.anisotropy = 0.4; }
            if (hit.matID.x > 2.5) { m.metallic = 0.3; m.clearcoat = 1.0; m.clearcoatRoughness = sqrt(0.15); }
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
        }`, samples);
}

export function summarize(pixels: Float32Array, width: number) {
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
    rejects({type: 'sphere', position, radius: 1, emission: [1, -1, 1]}, /emission must not be negative/);
    rejects({type: 'rect', position, lookAt: position, width: 1, height: 1, emission: [1, 1, 1]}, /lookAt must be away from its position/);
    rejects({type: 'rect', position, lookAt: [0, 0, 0], width: 1, height: 0, emission: [1, 1, 1]}, /height must be more than 0/);
    rejects({type: 'rect', center: position, u: [1, 0, 0], v: [2, 0, 0], emission: [1, 1, 1]}, /lights\[0\]\.center is now position/);
    rejects({type: 'spot', position, radius: 1, direction: [0, -1, 0], angle: 60, emission: [1, 1, 1]}, /direction is gone. Set lookAt/);
    rejects({type: 'sphere', position, radius: 1, radiance: [1, 1, 1]}, /radiance is now emission/);
    rejects({type: 'spot', position, radius: 1, lookAt: [0, 0, 0], spread: 60}, /emission is required/);
    rejects({type: 'sphere', position, radius: 1, emission: [1, 1, 1], visible: 1}, /visible must be true or false/);
    rejects({type: 'sphere', position, radius: 1, visible: true}, /visible only works with emission/);
    rejects({type: 'spot', position, radius: 1, lookAt: [0, 0, 0], spread: 400, emission: [1, 1, 1]}, /spread must be more than 0 and at most 360/);
    rejects({type: 'sphere', position, radius: 1, emission: [1, 1, 1], feather: 1.5}, /feather must be from 0 to 1/);
    rejects({type: 'sun', direction: position, angle: 10, feather: 0.5}, /feather only works with emission/);
    rejects({type: 'rect', position, lookAt: [0, 0, 0], width: 2, height: 2, emission: [1, 1, 1], rounded: -1}, /rounded must be from 0 to 1/);
    rejects({type: 'tube', from: position, to: position, radius: 1, emission: [1, 1, 1]}, /must be apart/);
    rejects({type: 'rect', position, lookAt: [0, 0, 0], width: 2, height: 2, emission: [1, 1, 1], spread: 0}, /spread must be more than 0 and at most 180/);
    rejects({type: 'tube', from: position, to: [1, 1, 0], radius: 1, spread: 20}, /spread only works with emission/);
    rejects({type: 'sphere', position, radius: 1, emission: [1, 1, 1], spread: 20}, /spread only works on a rect, a tube or a spot/);
    const flat = (spread?: number): Light => ({type: 'rect', position: [0, 1, 0], lookAt: [0, 0, 0], width: 2, height: 2, emission: [1, 1, 1], spread});
    if (makeShaders({lights: [flat(180)]}).pass.draw !== makeShaders({lights: [flat()]}).pass.draw) throw Error('A spread of 180 changed the shader');
    const off = makeShaders({lights: [{type: 'sphere', position: [0, 1, 0], radius: 1, emission: [0, 0, 0]}]});
    if (off.pass.draw !== makeShaders().pass.draw) throw Error('A light with no brightness changed the shader');

    const width = gl.drawingBufferWidth;
    const lines: string[] = [], failures: string[] = [];
    const cases = [...[...lamps, ...feathered, ...tubes, ...narrow, ...low].map(([name, light]) => [name, [light]] as const), ['all four', lamps.map(([, light]) => light)] as const];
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

    // A matte surface under a ball that it sees whole: albedo × emission × (radius / distance)² × cosine.
    const distance2 = 0.3 ** 2 + 1.5 ** 2 + 0.4 ** 2;
    const exact = 0.8 * 4 * 0.6 ** 2 / distance2 * 1.5 / Math.sqrt(distance2);
    const ball = summarize(read(gl, [lamps[0][1]], true), width)[0];
    if (Math.abs(ball.mean - exact) > 5 * ball.error + 1e-3) failures.push(`Matte under sphere: ${ball.mean}, exact ${exact} ± ${ball.error}`);
    // The shortest tube with round ends is that ball. A thin tube overhead has an exact answer too.
    const stub = summarize(read(gl, [{type: 'tube', from: [0.3, 0.9, -0.4], to: [0.3, 2.1, -0.4], radius: 0.6, rounded: 1, emission: [4, 2, 1]}], true), width)[0];
    if (Math.abs(stub.mean - exact) > 5 * stub.error + 1e-3) failures.push(`Matte under a ball-shaped tube: ${stub.mean}, exact ${exact} ± ${stub.error}`);
    const thin = summarize(read(gl, [{type: 'tube', from: [-1, 1.5, 0], to: [1, 1.5, 0], radius: 0.01, emission: [100, 100, 100]}], true), width)[0];
    const reach = Math.atan(1 / 1.5), line2 = 0.8 / Math.PI * 100 * 0.02 / 1.5 * (reach + Math.sin(reach) * Math.cos(reach));
    if (Math.abs(thin.mean - line2) > 5 * thin.error + 1e-3) failures.push(`Matte under a thin tube: ${thin.mean}, exact ${line2} ± ${thin.error}`);

    // Total light doesn't depend on the spread. Right under a panel or a long tube, that leaves the floor
    // exactly as bright as under an endless, even one.
    const plainFloor = {map: 'SDF map(vec3 p) { return SDF(p.y, vec3(0.0)); }'};
    const overAll = (columns: {mean: number; error: number}[]) =>
        ({mean: columns.reduce((sum, {mean}) => sum + mean / 4, 0), error: Math.hypot(...columns.map(({error}) => error / 4))});
    for (const spread of [60, 2]) {
        const [panel, tube] = [
            {type: 'rect', position: [0, 1.5, 0], lookAt: [0, 0.5, 0], width: 2, height: 2, spread, emission: [4, 2, 1]},
            {type: 'tube', from: [-3, 1.5, 0], to: [3, 1.5, 0], radius: 0.005, spread, emission: [400, 200, 100]},
        ].map(light => overAll(summarize(read(gl, [light as Light], true, `
            vec3 from = normalize(vec3(-0.5, 0.75, 0.2));
            out_rgba = vec4(pathTrace(0.1 * from, -from).rgb, 1.0);`, plainFloor), width)));
        const under = 0.8 * 400 * 0.005 / 1.5;
        if (Math.abs(panel.mean - 3.2) > 5 * panel.error + 2e-3) failures.push(`Matte under a panel with spread ${spread}: ${panel.mean}, exact 3.2 ± ${panel.error}`);
        if (Math.abs(tube.mean - under) > 5 * tube.error + 2e-3) failures.push(`Matte under a long tube with spread ${spread}: ${tube.mean}, exact ${under} ± ${tube.error}`);
        lines.push(`spread ${spread}: ${panel.mean.toFixed(4)} under a panel (exact 3.2), ${tube.mean.toFixed(4)} under a long tube (exact ${under.toFixed(4)})`);
    }

    // The same for a small panel and a short, thick tube, adding up the light that lands on a large ball around them.
    const small: Light[] = [180, 30].flatMap(spread => [
        {type: 'rect', position: [0, 0, 0], lookAt: [0, -1, 0.5], width: 2, height: 1.7889, spread, emission: [1, 1, 1]},
        {type: 'tube', from: [-0.5, 0, 0], to: [0.5, 0, 0], radius: 0.4, rounded: 0.5, spread, emission: [1, 1, 1]},
    ] as Light[]);
    const landing = summarize(read(gl, small, true, `
        vec3 place = uniformSphere(surfacePair(DIFFUSE_DIRECTION, 4u)) * 9.0;
        Light light = LIGHTS[pixel.x % 4u];
        vec3 toward = sampleLight(light, place, shuffledPair(LIGHT_POINT));
        float cover, density = lightPdf(light, place, toward), dist = lampDistance(light, place, toward, cover);
        float arriving = dist > 0.0 && density > 0.0 ? light.radiance.r * cover * max(0.0, dot(toward, -place) / 9.0) / density : 0.0;
        out_rgba = vec4(arriving * 4.0 * PI * 81.0, 0.0, 0.0, 1.0);`, {map: 'SDF map(vec3 p) { return SDF(p.y + 100.0, vec3(0.0)); }'}), width);
    for (const [i, type] of ['panel', 'tube'].entries()) {
        const even = landing[i], focused = landing[i + 2];
        if (Math.abs(even.mean - focused.mean) > 5 * Math.hypot(even.error, focused.error)) failures.push(`A narrow ${type} gives ${focused.mean} ± ${focused.error} of light, an even one ${even.mean} ± ${even.error}`);
        lines.push(`all light of a small ${type} ${even.mean.toFixed(3)}, narrow ${focused.mean.toFixed(3)}`);
    }

    // At a tiny spread, light is a column with the shape of the panel: even inside, half on its edge, and
    // gone outside. A visible one shows from below, but not from the side.
    const column: Light = {type: 'rect', position: [0, 2, 0], lookAt: [0, 1, 0], width: 1, height: 1, spread: 1, emission: [4, 2, 1]};
    const lit = summarize(read(gl, [column], true, `
        vec3 from = normalize(vec3(-0.5, 0.75, 0.2)), target = vec3(float[4](0.0, 0.45, 0.5, 0.55)[pixel.x % 4u], 0.0, 0.0);
        out_rgba = vec4(pathTrace(target + 0.1 * from, -from).rgb, 1.0);`, plainFloor), width);
    for (const [i, expected] of [3.2, 3.2, 1.6, 0].entries()) {
        if (Math.abs(lit[i].mean - expected) > 5 * lit[i].error + 5e-3) failures.push(`Column of light at place ${i}: ${lit[i].mean} ± ${lit[i].error}, exact ${expected}`);
    }
    const half60 = Math.PI / 6, straightOn = 4 / (1 - half60 / Math.tan(half60));
    const sides = summarize(read(gl, [{...column, spread: 60, visible: true}], true, `
        float turn = radians(float[4](0.0, 15.0, 29.9, 45.0)[pixel.x % 4u]);
        vec3 direction = normalize(vec3(-sin(turn), cos(turn), 0.0));
        out_rgba = vec4(pathTrace(vec3(0.0, 2.0, 0.0) - direction, direction).rgb, 1.0);`, {
        map: 'SDF map(vec3 p) { return SDF(p.y + 100.0, vec3(0.0)); }', environment: 'vec3 environment(vec3 d) { return vec3(0.25); }',
    }), width).map(({mean}) => mean);
    for (const [i, turn] of [0, 15, 29.9, 45].entries()) {
        const shows = Math.max(0, 1 - Math.tan(turn * Math.PI / 180) / Math.tan(half60)), expected = straightOn * shows + 0.25 * (1 - shows);
        if (Math.abs(sides[i] - expected) > 0.02) failures.push(`Panel with spread 60 seen from ${turn} degrees: ${sides[i]}, expected ${expected}`);
    }

    // Shapes that glow in the scene itself: listing them, even a panel seen from behind, only cuts noise.
    const glowing = (lights: Light[]) => summarize(read(gl, lights, true, `
        vec3 from = normalize(vec3(-0.5, 0.75, 0.2));
        out_rgba = vec4(pathTrace(vec3(float(pixel.x % 4u) * 0.4 - 0.6, 0.0, 0.0) + 0.2 * from, -from).rgb, 1.0);`, {
        map: `SDF map(vec3 p) {
            SDF s = opUnion(SDF(p.y, vec3(0.0)), SDF(sdSphere(p - vec3(0.0, 1.2, 0.0), 0.3), vec3(9.0)));
            return opUnion(s, SDF(sdBox(p - vec3(1.2, 1.0, 0.0), vec3(0.01, 0.4, 0.4)), vec3(9.0)));
        }`,
        getMaterial: `Material getMaterial(Hit hit) {
            Material m = newMaterial(); m.ior = 1.0;
            m.albedo = vec3(hit.matID.x > 1.0 ? 0.0 : 0.8);
            m.emission = vec3(hit.matID.x > 1.0 ? 3.0 : 0.0);
            return m;
        }`,
    }), width);
    const unlisted = glowing([]);
    for (const [name, away] of [['facing', 1], ['facing away', -1]] as const) {
        const listed = glowing([{type: 'sphere', position: [0, 1.2, 0], radius: 0.3},
            {type: 'rect', position: [1.2 - 0.01 * away, 1, 0], lookAt: [1.2 - away, 1, 0], width: 0.8, height: 0.8}]);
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
    const views = read(gl, [lamps[1][1], {...lamps[2][1], spread: 40, feather: 0, lookAt: [0, 5, 0], position: [0, 6, 0]} as Light], true, `
        vec3 origins[4] = vec3[4](vec3(-0.6, 0.3, 0.3), vec3(-0.6, 3.0, 0.3), vec3(0.0, 4.0, 0.0), vec3(3.0, 6.0, 0.0));
        vec3 targets[4] = vec3[4](vec3(-0.6, 1.2, 0.3), vec3(-0.6, 1.2, 0.3), vec3(0.0, 6.0, 0.0), vec3(0.0, 6.0, 0.0));
        uint view = pixel.x % 4u;
        vec3 radiance;
        float dist = nearestLamp(origins[view], normalize(targets[view] - origins[view]), false, radiance);
        out_rgba = vec4(radiance.r, dist < NO_LAMP ? 1.0 : 0.0, 0.0, 1.0);`);
    const seen = [0, 1, 2, 3].map(view => [views[4 * view], views[4 * view + 1]].join());
    // This panel faces down.
    const panel = seen.slice(0, 2).join(' '), spot = seen.slice(2).join(' ');
    if (panel !== '4,1 0,0') failures.push(`Panel seen from below and above: ${panel}`);
    if (spot !== '6,1 0,0') failures.push(`Spot seen in and out of its beam: ${spot}`);

    // How bright each light looks at places across it, from 0 in the middle to 1 at the edge.
    const across = (light: Light, places: [number, number][]) => {
        const pixels = read(gl, [light], true, `
            vec2 places[4] = vec2[4](${places.map(place => `vec2(${place.map(value => value.toFixed(6)).join(', ')})`).join(', ')});
            vec2 place = places[pixel.x % 4u];
            float turn = radians(20.0);
            vec3 radiance = vec3(0.0);
            int kind = LIGHTS[0].kind;
            vec3 start = vec3(2.0 * place.x, -50.0, place.y), along = vec3(0.0, 1.0, 0.0);
            if (LIGHTS[0].beam.y < 9.0) { // in the beam of a spot
                // Some GPUs compute sin() and cos() roughly, and a spot is tiny.
                along = normalize(vec3(-sin(place.x * turn), cos(place.x * turn), 0.0));
                start = -5.0 * along;
            }
            if (kind == SUN_DISC) radiance = sunDiscs(vec3(sin(place.x * turn), cos(place.x * turn), 0.0), false);
            else nearestLamp(start, along, false, radiance);
#ifdef FEATHERED_LIGHTS
            if (kind != SUN_DISC) radiance += featheredLamps(start, along, 1e3, false, vec3(0.0), false).radiance;
#endif
            out_rgba = vec4(radiance, 1.0);`, {map: 'SDF map(vec3 p) { return SDF(p.y + 100.0, vec3(0.0)); }'});
        return [0, 1, 2, 3].map(i => pixels[4 * i]);
    };
    const panel4: Light = {type: 'rect', position: [0, 0, 0], lookAt: [0, -1, 0], width: 4, height: 2, emission: [1, 1, 1]};
    const globe: Light = {type: 'sphere', position: [0, 0, 0], radius: 2, emission: [1, 1, 1]};
    const beam: Light = {type: 'spot', position: [0, 0, 0], radius: 0.01, lookAt: [0, -1, 0], spread: 40, emission: [1, 1, 1]};
    const disc: Light = {type: 'sun', direction: [0, 1, 0], angle: 40, emission: [1, 1, 1]};
    const line: [number, number][] = [[0, 0], [0.5, 0], [0.75, 0], [0.98, 0]];
    for (const light of [globe, beam, disc]) {
        const looks = ([[0, [1, 1, 1, 1]], [1, [1, 0.5, 0.15625, 0.001184]], [0.5, [1, 1, 0.5, 0.004672]]] as const)
            .map(([feather, expected]) => [feather, across({...light, feather} as Light, line), expected] as const);
        for (const [feather, seen, expected] of looks) {
            // A sun fades by the sine of its angle, which differs a little 20 degrees from its middle.
            if (seen.some((value, i) => Math.abs(value - expected[i]) > (light.type === 'sun' ? 6e-3 : 2e-3))) failures.push(`${light.type} with feather ${feather} looks ${seen}, expected ${expected}`);
        }
    }
    // A panel and a tube, twice as long as they are wide, look the same from here. Their ends round like
    // a pill, and each way fades by itself.
    const tube4: Light = {type: 'tube', from: [-2, 0, 0], to: [2, 0, 0], radius: 1, emission: [1, 1, 1]};
    for (const [settings, places, expected] of [
        [{}, [[0, 0], [0.99, 0.99], [1.01, 0], [0, 1.01]], [1, 1, 0, 0]],
        [{rounded: 1}, [[0.98, 0], [0, 0.98], [0.84, 0.7], [0.87, 0.74]], [1, 1, 1, 0]],
        [{feather: 1}, [[0.5, 0], [0.75, 0], [0, 0.5], [0.99, 0.99]], [0.5, 0.15625, 0.5, 0]],
        [{feather: 0.5, rounded: 1}, [[0.75, 0], [0, 0.75], [0.5, 0], [0.853, 0.706]], [0.5, 0.5, 1, 0]],
    ] as [Partial<Light>, [number, number][], number[]][]) {
        for (const light of [panel4, tube4]) {
            const seen = across({...light, ...settings} as Light, places);
            if (seen.some((value, i) => Math.abs(value - expected[i]) > 2e-3)) failures.push(`${light.type} with ${JSON.stringify(settings)} looks ${seen}, expected ${expected}`);
        }
    }

    // A rounding error, as 0.1 + 0.2 leaves one, doesn't turn a panel that shines straight down. Its width stays along x.
    const summed = across({...panel4, position: [0.1 + 0.2, 0, 0], lookAt: [0.3, -1, 0]} as Light, [[1.1, 0], [-0.8, 0], [0, 0.9], [0, 1.1]]);
    if (summed.some((value, i) => Math.abs(value - [1, 1, 1, 0][i]) > 2e-3)) failures.push(`A panel straight down from x = 0.1 + 0.2 looks ${summed}, expected 1,1,1,0`);

    // Faded edges let what is behind them show. The camera looks halfway across a feathered sphere: at the
    // sky, at a second feathered sphere, at a solid one, and at the sky from between the two.
    const soft = {type: 'sphere', radius: 1, feather: 1, visible: true} as const;
    const behind = summarize(read(gl, [
        {...soft, position: [0, 5, 0], emission: [4, 4, 4]}, {...soft, position: [10, 5, 0], emission: [4, 4, 4]},
        {...soft, position: [10, 5, -3], emission: [2, 2, 2]}, {...soft, position: [20, 5, 0], emission: [4, 4, 4]},
        {...soft, position: [20, 5, -3], feather: 0, emission: [2, 2, 2]},
    ], true, 'out_rgba = vec4(pathTrace(vec3(float(min(pixel.x % 4u, 2u)) * 10.0 + 0.5, 5.0, pixel.x % 4u == 3u ? -1.5 : 9.0), vec3(0.0, 0.0, pixel.x % 4u == 3u ? 1.0 : -1.0)).rgb, 1.0);', {
        map: 'SDF map(vec3 p) { return SDF(p.y, vec3(0.0)); }', environment: 'vec3 environment(vec3 d) { return vec3(1.0); }',
    }), width).map(({mean}) => mean);
    const layers = [0.5 * 4 + 0.5, 0.5 * 4 + 0.25 * 2 + 0.25, 0.5 * 4 + 0.5 * 2, 0.5 * 4 + 0.5];
    if (behind.some((value, i) => Math.abs(value - layers[i]) > 5e-3)) failures.push(`Seen through feathered lights: ${behind}, expected ${layers}`);

    // The camera looks straight at a sphere, a panel and a sun, then at the sphere in a mirror. The sky
    // behind them is 0.25. Hidden lights only disappear from the direct views.
    const shown = (visible?: boolean) => summarize(read(gl, [
        {type: 'sphere', position: [0, 2, 0], radius: 0.3, emission: [4, 2, 1], visible},
        {type: 'rect', position: [5, 3, 0], lookAt: [5, 2, 0], width: 1, height: 1, emission: [4, 2, 1], visible},
        {type: 'sun', direction: [0, 1, 1], angle: 10, emission: [4, 2, 1], visible},
    ], true, `
        vec3 origins[4] = vec3[4](vec3(0.0, 2.0, 3.0), vec3(5.0, 1.0, 0.0), vec3(10.0, 1.0, 0.0), vec3(0.0, 1.0, -3.0));
        vec3 toward[4] = vec3[4](vec3(0.0, 0.0, -1.0), vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 1.0), vec3(0.0, -1.0, 1.0));
        out_rgba = vec4(pathTrace(origins[pixel.x % 4u], normalize(toward[pixel.x % 4u])).rgb, 1.0);`, {
        map: 'SDF map(vec3 p) { return SDF(p.y, vec3(0.0)); }',
        getMaterial: `Material getMaterial(Hit hit) {
            Material m = newMaterial(); m.ior = 1.0;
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
    return `The light check keeps the average light. For ${materials.join(', ')}: ${lines.join('; ')}. Matte under sphere ${ball.mean.toFixed(4)} and the same tube ${stub.mean.toFixed(4)}, exact ${exact.toFixed(4)}. Under thin tube ${thin.mean.toFixed(4)}, exact ${line2.toFixed(4)}.`;
}
