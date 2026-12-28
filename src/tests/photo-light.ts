import {createRenderer, type Fog, type Light, type RenderPasses} from '../path-marcher.js';
import {GLResources} from '../ts/gl-resources';
import {defineScene, type Scene} from '../ts/scene';
import {makeShaders, readsPhoto} from '../ts/shaders';
import {makeSkyLight} from '../ts/sky-light';
import {completeRender} from './complete-render';
import {readMaterialSamples} from './read-material-samples';

// Four small lamps in a dim room: one straight up, one across the back seam of a photo, one low and one behind the floor.
const lamps = [[0, 1, 0.05], [0.02, 0.5, 1], [1, 0.12, -0.3], [-0.5, -0.6, 0.4]];
const room = `vec3 environment(vec3 d) {
    vec3 light = vec3(0.3, 0.4, 0.5) * (1.2 + d.y);
    ${lamps.map(lamp => `light += 40.0 * smoothstep(0.988, 0.992, dot(d, normalize(vec3(${lamp.map(v => v.toFixed(2)).join(', ')})))) * vec3(1.0, 0.8, 0.6);`).join('\n    ')}
    return light;
}`;
const UNIT = 6;

/** What each kind of surface sends to the camera, a quarter of the pixels each. */
function read(gl: WebGL2RenderingContext, scene: Partial<Scene>, kinds: number, checks: boolean, samples: number) {
    const resources = new GLResources(gl);
    try {
        const sky = checks ? makeSkyLight(resources, UNIT, defineScene(scene)) : undefined;
        if (checks && !sky) throw Error('Found no bright parts in the room');
        const {vert: {quad}, pass: {draw}} = makeShaders(scene, {}, {}, '', {}, undefined, sky?.light);
        const pixels = readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
            void main() {
                uvec2 pixel = uvec2(gl_FragCoord.xy);
                startSobol(pixel, uint(uSample));
                vec3 target = vec3(float(pixel.x % ${kinds}u) * 100.0, 0.0, 0.0), from = normalize(vec3(-0.5, 0.75, 0.2));
                out_rgba = vec4(pathTrace(target + from * 1.5, -from).rgb, 1.0);
            }`, samples, undefined, sky?.bind);
        return Array.from({length: kinds}, (_, kind) => {
            let n = 0, sum = 0, squares = 0;
            for (let i = 0; i < pixels.length; i += 4) {
                if ((i / 4 % gl.drawingBufferWidth) % kinds !== kind) continue;
                const value = pixels[i] + pixels[i + 1] + pixels[i + 2];
                if (!(Number.isFinite(value) && value >= 0)) throw Error(`Invalid sample ${value} from kind ${kind}`);
                n++;
                sum += value;
                squares += value * value;
            }
            const mean = sum / n, variance = Math.max(0, squares / n - mean * mean);
            return {mean, variance, error: Math.sqrt(variance / n)};
        });
    } finally {
        resources.dispose();
    }
}

const floor = 'SDF map(vec3 p) { return SDF(p.y, vec3(floor(p.x / 100.0 + 0.5))); }';
const slabs = `SDF map(vec3 p) {
    float id = clamp(floor(p.x / 100.0 + 0.5), 0.0, 1.0);
    return SDF(sdBox(p - vec3(100.0 * id, 0.0, 0.0), vec3(0.6, 0.15, 0.6)), vec3(id));
}`;
const material = (body: string) => `Material getMaterial(Hit hit) {
    Material m = newMaterial(hit.matID);
    float kind = hit.matID.x;
    m.albedo = vec3(0.8, 0.6, 0.4);
    ${body}
    return m;
}`;
const lamp: Light = {type: 'sphere', position: [0.4, 1.8, 0.3], radius: 0.2, radiance: [9, 8, 7]};
const fog: Fog = {density: 0.6, falloff: 1, forward: 0.4, maxScatters: 3};

/** Each scene, its kinds of surface, and the most noise that checks may leave on each, compared with none. */
const cases: [string, Partial<Scene>, [string, number][]][] = [
    ['room', {map: floor, surfaceMaterial: material(`
        if (kind > 0.5) { m.roughness = 0.6; m.ior = 1.5; }
        if (kind > 1.5) { m.metallic = 1.0; m.anisotropy = 0.4; }
        if (kind > 2.5) { m.metallic = 0.3; m.clearcoat = 1.0; m.clearcoatRoughness = 0.4; }`)},
        [['matte', 0.15], ['glossy', 0.2], ['rough metal', 0.6], ['coated', 0.6]]],
    ['room with a lamp and mist', {map: floor, surfaceMaterial: material(''), lights: [lamp], fog}, [['matte', 0.3]]],
    ['room', {map: slabs, surfaceMaterial: material(`
        m.ior = 1.4;
        if (kind < 0.5) { m.subsurface = 1.0; m.subsurfaceRadius = vec3(0.12, 0.05, 0.03); m.roughness = 0.5; }
        else { m.transmission = 1.0; m.roughness = 0.6; }`)}, [['wax', 0.3], ['rough glass', 0.8]]],
];

const LIGHT = ['background', 'diffuse', 'specular', 'transmission'] as const;

// A real render under a small photo with one bright pixel. Its light passes add up to beauty, and the picture is the
// same when several samples share a draw.
async function testRender(gl: WebGL2RenderingContext) {
    const width = 16, height = 8, data = new Float32Array(width * height * 4).fill(0.4);
    data.set([300, 250, 200, 1], (6 * width + 5) * 4);
    const scene: Partial<Scene> = {
        map: `SDF map(vec3 p) {
            SDF ball = SDF(sdSphere(p - vec3(-0.8, 0.7, 0.0), 0.7), vec3(1.0));
            return opUnion(SDF(p.y, vec3(0.0)), opUnion(ball, SDF(sdBox(p - vec3(0.9, 0.6, 0.0), vec3(0.6)), vec3(2.0))));
        }`,
        surfaceMaterial: material(`
            if (kind == 1.0) { m.ior = 1.5; m.clearcoat = 0.5; }
            if (kind == 2.0) { m.transmission = 1.0; m.roughness = 0.0; }`),
        environment: 'vec3 environment(vec3 d) { return readPanorama(photo, d); }',
        textures: {photo: {data, width, height, format: 'rgba16f'}},
        camera: {position: [0, 1.5, 6], lookAt: [0, 0.8, 0], focalLength: 35, sensorHeight: 24, fStop: 0},
    };
    const render = async (samplesPerDraw: number): Promise<RenderPasses> => {
        const renderer = createRenderer(gl, {scene, samples: 5, samplesPerDraw, passes: ['beauty', ...LIGHT]});
        try {
            await completeRender(renderer);
            return renderer.readPasses();
        } finally {
            renderer.dispose();
        }
    };
    const one = await render(1), several = await render(4);
    one.beauty!.forEach((value, i) => {
        if (i % 4 === 3) return;
        const near = (other: number) => Math.abs(other - value) <= 1e-4 * Math.max(1, value);
        const sum = LIGHT.reduce((total, name) => total + (one[name]?.[i] ?? 0), 0);
        if (!near(sum)) throw Error(`Under a photo, the light passes add up to ${sum} at ${i}, not ${value}`);
        if (!near(several.beauty![i])) throw Error(`Under a photo, 4 samples per draw changed ${value} to ${several.beauty![i]} at ${i}`);
    });
    for (const name of LIGHT) if (!one[name]?.some((value, i) => i % 4 < 3 && value > 0.01)) throw Error(`Under a photo, ${name} holds no light`);
}

export async function testPhotoLight(gl: WebGL2RenderingContext) {
    const failures: string[] = [], lines: string[] = [];
    for (const [place, scene, kinds] of cases) {
        const [bounced, checked] = [false, true].map(checks => read(gl, {environment: room, ...scene}, kinds.length, checks, checks ? 32 : 128));
        kinds.forEach(([kind, most], i) => {
            const a = bounced[i], b = checked[i], allowed = 5 * Math.hypot(a.error, b.error) + 1e-4, ratio = b.variance / a.variance;
            if (Math.abs(a.mean - b.mean) > allowed) failures.push(`${kind} in a ${place}: ${a.mean} became ${b.mean}, allowed ${allowed}`);
            if (ratio > most) failures.push(`${kind} in a ${place} kept ${(100 * ratio).toFixed(0)}% of its noise`);
            lines.push(`${kind} in a ${place}: ${a.mean.toFixed(3)} and ${b.mean.toFixed(3)}, noise ${(100 * ratio).toFixed(0)}%`);
        });
    }

    // Skies that get no table: an even one, one without a number, and any when the GPU has no texture unit left.
    const resources = new GLResources(gl);
    try {
        const measure = (environment: string, unit = UNIT) => makeSkyLight(resources, unit, defineScene({environment}));
        if (measure('vec3 environment(vec3 d) { return vec3(0.7); }')) failures.push('An even sky got a table');
        if (measure('vec3 environment(vec3 d) { return vec3(1.0 / (d.y - d.y)); }')) failures.push('An endless sky got a table');
        if (measure('vec3 environment(vec3 d) { return nothing; }')) failures.push("A sky that doesn't compile got a table");
        if (measure(room, gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS))) failures.push('The table took a texture unit that is not there');
    } finally {
        resources.dispose();
    }
    await testRender(gl);
    if (readsPhoto('vec3 environment(vec3 d) { return vec3(1.0); } // not readPanorama(photo, d)')) failures.push('A comment counted as a photo');
    if (!readsPhoto('vec3 environment(vec3 d) { return place(d); }', 'vec3 place(vec3 d) { return readPanorama(photo, d); }')) failures.push('Missed a photo that the library reads');
    if (gl.getError() !== gl.NO_ERROR || gl.getParameter(gl.FRAMEBUFFER_BINDING) !== null) failures.push('Measuring the sky left the context in a different state');
    if (failures.length) throw Error([...failures, ...lines].join('\n'));
    return `Light checks toward a photo keep the average light, the light passes and the picture with several samples per draw. ${lines.join('; ')}.`;
}
