import type {Light} from '../path-marcher.js';
import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

const S = [0.55, -0.35, 0.76];
const materials = ['matte', 'sheen', 'rough metal', 'coated mix'];

// Light returned by one bounce off each material, under a bright lobe and a dim sky.
function read(gl: WebGL2RenderingContext, lights: Light[]) {
    const {vert: {quad}, pass: {draw}} = makeShaders({
        environment: `vec3 environment(vec3 d) {
            return vec3(0.2) + vec3(9.0) * pow(max(0.0, dot(d, normalize(vec3(${S.join(', ')})))), 60.0);
        }`,
        lights,
    });
    return readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
        void main() {
            uvec2 pixel = uvec2(gl_FragCoord.xy);
            startSobol(pixel, uint(uSample));
            uint kind = pixel.x % 4u;
            Material m = newMaterial();
            m.ior = 1.0;
            m.albedo = vec3(0.8, 0.5, 0.3);
            m.roughness = sqrt(0.4);
            if (kind == 1u) { m.sheen = 1.0; m.sheenRoughness = 1.0; m.albedo = vec3(0.1); }
            if (kind == 2u) m.metallic = 1.0;
            if (kind == 3u) { m.clearcoat = 1.0; m.clearcoatRoughness = sqrt(0.2); m.metallic = 0.3; m.ior = 1.5; m.anisotropy = 0.5; }
            Ray ray = newRay();
            ray.normal = vec3(0, 0, 1);
            Trace trace = newTrace();
            vec3 outgoing;
            vec4 s = BSDF(vec3(-0.6, 0.0, 0.8), outgoing, ray, m, trace);
            vec3 light = s.a > 0.0 ? environment(outgoing) * s.rgb / s.a : vec3(0.0);
            // A path that goes on keeps its share of the facing total.
            out_rgba = vec4(light.rg, s.a > 0.0 ? trace.facingWeight : 0.0, 1.0);
        }`, 64);
}

function summarize(pixels: Float32Array, width: number) {
    return materials.map((_, kind) => [0, 1, 2].map(channel => {
        let n = 0, sum = 0, squares = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            if ((i / 4 % width) % 4 !== kind) continue;
            const value = pixels[i + channel];
            if (!(Number.isFinite(value) && value >= 0)) throw Error(`Invalid ${materials[kind]} sample ${value}`);
            n++;
            sum += value;
            squares += value * value;
        }
        const mean = sum / n, variance = squares / n - mean * mean;
        return {mean, variance, error: Math.sqrt(variance / n)};
    }));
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

export function testSunAiming(gl: WebGL2RenderingContext) {
    rejects({type: 'lamp'}, /lights\[0\]\.type/);
    rejects({type: 'sun', direction: [0, 0, 0], angle: 10}, /direction must not be zero/);
    rejects({type: 'sun', direction: [0, NaN, 1], angle: 10}, /three finite numbers/);
    rejects({type: 'sun', direction: [0, 1, 0], angle: 0}, /angle/);
    rejects({type: 'sun', direction: [0, 1, 0]}, /angle/);
    rejects({type: 'sun', direction: [0, 1, 0], angle: 181}, /at most 180 degrees/);
    if (makeShaders({lights: []}).pass.draw !== makeShaders().pass.draw) throw Error('An empty list changed the shader');

    const width = gl.drawingBufferWidth;
    const sun = (direction: number[], angle: number) => ({type: 'sun', direction, angle}) as Light;
    const plain = summarize(read(gl, []), width);
    const cases: [string, Light[]][] = [
        ['aimed', [sun(S, 17.4)]],
        ['pointed the wrong way', [sun([-0.7, 0.4, 0.5], 17.4)]],
        ['two suns, one narrow', [sun(S, 17.4), sun([0, 0.2, 1], 1)]],
    ];
    const lines: string[] = [], failures: string[] = [];
    for (const [label, lights] of cases) {
        const aimed = summarize(read(gl, lights), width);
        for (const [kind, name] of materials.entries()) {
            for (const [channel, quantity] of ['red', 'green', 'facing weight'].entries()) {
                const a = plain[kind][channel], b = aimed[kind][channel];
                const difference = Math.abs(a.mean - b.mean), allowed = 5 * Math.hypot(a.error, b.error) + 1e-4;
                if (difference > allowed) failures.push(`${name} ${quantity}, ${label}: ${a.mean} became ${b.mean}, allowed ${allowed}`);
            }
            if (label === 'aimed') {
                const ratio = aimed[kind][0].variance / plain[kind][0].variance;
                if (ratio > 0.6) failures.push(`${name} kept ${(100 * ratio).toFixed(0)}% of its noise`);
                lines.push(`${name}: ${plain[kind][0].mean.toFixed(4)} and ${aimed[kind][0].mean.toFixed(4)}, noise ${(100 * ratio).toFixed(0)}%`);
            }
        }
    }
    if (failures.length) throw Error([...lines, ...failures].join('\n'));
    return `Aiming keeps the average light and cuts noise. ${lines.join('; ')}.`;
}
