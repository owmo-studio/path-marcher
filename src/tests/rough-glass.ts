import type {Light} from '../path-marcher.js';
import {makeShaders} from '../ts/shaders';
import {copyLights, lamps, read, summarize} from './lamps';
import {readMaterialSamples} from './read-material-samples';

// How much of the light reflects, found apart from the renderer: integrate the facet model over the
// bumps, then divide what reflects by all that gets away.
const widths = [0.1, 0.5, 1];
const cosines = [0.2, 0.6, 0.95];
const surfaces = [
    {name: 'into 1.5', inside: false, ior: 1.5, reflects: [[0.2484, 0.0646, 0.0400], [0.0926, 0.0418, 0.0297], [0.0618, 0.0260, 0.0151]]},
    {name: 'out of 1.5', inside: true, ior: 1.5, reflects: [[0.9901, 0.9515, 0.0527], [0.8785, 0.5589, 0.1137], [0.6863, 0.2805, 0.0976]]},
    {name: 'into 2.4', inside: false, ior: 2.4, reflects: [[0.3213, 0.1880, 0.1684], [0.1983, 0.1417, 0.1273], [0.1712, 0.1029, 0.0704]]},
    {name: 'out of 2.4', inside: true, ior: 2.4, reflects: [[0.9968, 0.9939, 0.3209], [0.9597, 0.8892, 0.5813], [0.8933, 0.7200, 0.6060]]},
];
const floats = (values: number[]) => `float[](${values.map(value => value.toFixed(6)).join(', ')})`;

function glass(settings: string) {
    return `Material getMaterial(Hit hit) {
        Material m = newMaterial(hit.matID);
        m.albedo = vec3(1.0);
        m.transmission = 1.0;
        ${settings}
        return m;
    }`;
}

export function testRoughGlass(gl: WebGL2RenderingContext) {
    const failures: string[] = [];
    if (makeShaders().pass.draw.includes('#define GLASS')) failures.push('Glass code is compiled for a scene without glass');

    const {vert: {quad}, pass: {draw}} = makeShaders({surfaceMaterial: glass('')});
    const width = gl.drawingBufferWidth;
    const cells = surfaces.length * widths.length * cosines.length;
    const pixels = readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
        void main() {
            uvec2 pixel = uvec2(gl_FragCoord.xy);
            startSobol(pixel, uint(uSample));
            uint cell = (pixel.x + pixel.y * ${width}u) % ${cells}u;
            float cosine = ${floats(cosines)}[cell % 3u];
            uint surface = cell / 9u;
            Material m = newMaterial();
            m.albedo = vec3(1.0);
            m.transmission = 1.0;
            m.roughness = sqrt(${floats(widths)}[(cell / 3u) % 3u]);
            m.ior = ${floats(surfaces.map(({ior}) => ior))}[surface];
            Ray ray = newRay();
            ray.normal = vec3(0, 0, 1);
            Trace trace = newTrace();
            trace.isRefracted = surface % 2u == 1u;
            trace.lastIOR = trace.isRefracted ? m.ior : 1.0;
            vec3 outgoing;
            vec4 s = BSDF(vec3(sqrt(1.0 - cosine * cosine) * vec2(0.8, 0.6), cosine), outgoing, ray, m, trace);
            bool reflects = trace.isRefracted == trace.hasBeenRefracted;
            float scale = reflects ? 1.0 : trace.isRefracted ? m.ior * m.ior : 1.0 / (m.ior * m.ior);
            bool valid = reflects == (outgoing.z > 0.0) && abs(length(outgoing) - 1.0) < 1e-4;
            out_rgba = vec4(s.a > 0.0 ? (valid ? s.r / s.a * scale : -1.0) : 0.0, float(reflects), 0.0, 1.0);
        }`, 256);
    const totals = Array.from({length: cells}, () => ({n: 0, light: 0, reflected: 0}));
    for (let i = 0; i < pixels.length; i += 4) {
        const total = totals[i / 4 % (width * gl.drawingBufferHeight) % cells], light = pixels[i];
        // All the light goes on every time, unless it gives up after too many bumps.
        if (light !== 0 && !(Math.abs(light - 1) < 0.002)) throw Error(`Rough glass sent on ${light} of the light`);
        total.n++;
        total.light += light;
        total.reflected += light * pixels[i + 1];
    }
    let darkest = 1;
    for (const [i, {n, light, reflected}] of totals.entries()) {
        const {name, reflects} = surfaces[Math.floor(i / 9)], row = Math.floor(i / 3) % 3;
        const expected = reflects[row][i % 3], share = reflected / n, allowed = 5 * Math.sqrt(expected * (1 - expected) / n) + 5e-4;
        const place = `${name}, width ${widths[row]}, cosine ${cosines[i % 3]}`;
        darkest = Math.min(darkest, light / n);
        if (light / n < 0.999) failures.push(`${place}: only ${light / n} of the light goes on`);
        if (Math.abs(share - expected) > allowed) failures.push(`${place}: ${share} reflects, expected ${expected} ± ${allowed}`);
    }

    // Light toward a lamp at full roughness. The exact value comes from the same integral. Light checks add
    // the light between bumps in another way, which has to come to the same.
    const exact = 0.0164;
    const rough = {map: 'SDF map(vec3 p) { return SDF(p.y, vec3(0.0)); }', surfaceMaterial: glass('m.ior = 1.8; m.roughness = 1.0;')};
    const toward = `
        vec3 from = normalize(vec3(-0.5, 0.75, 0.2));
        out_rgba = vec4(pathTrace(from, -from).rgb, 1.0);`;
    for (const check of [false, true]) {
        const parts = summarize(read(gl, [lamps[0][1]], check, toward, rough, check ? 128 : 4096), width);
        const mean = parts.reduce((sum, part) => sum + part.mean / 4, 0), error = Math.hypot(...parts.map(part => part.error / 4));
        if (Math.abs(mean - exact) > 3 * error + 1e-4) failures.push(`${check ? 'Light checks' : 'Bounces'} give ${mean}, exact ${exact} ± ${error}`);
    }
    const noise: string[] = [];
    for (const [name, light] of lamps.slice(0, 2)) {
        const kinds = ['rough', 'rougher', 'coated', 'half metal'];
        const [bounced, checked] = [false, true].map(check => summarize(read(gl, [light], check, undefined, {
            surfaceMaterial: glass(`
                m.ior = 1.8;
                m.roughness = sqrt(0.3);
                if (hit.matID.x > 0.5) m.roughness = 1.0;
                if (hit.matID.x > 1.5) { m.clearcoat = 1.0; m.clearcoatRoughness = sqrt(0.2); }
                if (hit.matID.x > 2.5) { m.clearcoat = 0.0; m.metallic = 0.5; }`),
        }), width));
        for (const [i, kind] of kinds.entries()) {
            const a = bounced[i], b = checked[i], allowed = 5 * Math.hypot(a.error, b.error) + 1e-4;
            if (!(a.mean > 0.01) || Math.abs(a.mean - b.mean) > allowed) failures.push(`${kind} glass under ${name}: ${a.mean} became ${b.mean}, allowed ${allowed}`);
            if (b.variance > 0.7 * a.variance) failures.push(`${kind} glass under ${name} kept ${(100 * b.variance / a.variance).toFixed(0)}% of its noise`);
        }
        noise.push(`${name} ${kinds.map((_, i) => `${bounced[i].mean.toFixed(4)} and ${checked[i].mean.toFixed(4)} (noise ${(100 * checked[i].variance / bounced[i].variance).toFixed(0)}%)`).join(', ')}`);
    }
    // Lamps seen through a sheet of rough glass. The check happens where light leaves the far side.
    const sheets = ['frosted', 'rough', 'brushed', 'mixed'], through: string[] = [];
    const small: Light = {type: 'sphere', position: [0.4, 1.6, -0.3], radius: 0.1, radiance: [60, 60, 60]};
    for (const [name, light] of [...lamps, ['small sphere', small]] as [string, Light][]) {
        const [bounced, checked] = [false, true].map(check => summarize(read(gl, copyLights([light], sheets.length), check, `
            vec3 from = normalize(vec3(-0.5, -0.75, 0.2));
            out_rgba = vec4(pathTrace(vec3(float(pixel.x % 4u) * 100.0, 0.0, 0.0) + from, -from).rgb, 1.0);`, {
            map: 'SDF map(vec3 p) { return SDF(abs(p.y) - 0.1, vec3(floor(p.x / 100.0 + 0.5))); }',
            surfaceMaterial: glass(`
                m.ior = 1.5;
                m.roughness = 0.5;
                if (hit.matID.x > 0.5) m.roughness = 1.0;
                if (hit.matID.x > 1.5) { m.roughness = 0.4; m.anisotropy = 0.5; }
                if (hit.matID.x > 2.5) { m.anisotropy = 0.0; m.metallic = 0.2; m.transmission = 0.8; m.clearcoat = 0.5; m.dispersion = 1.0; }`),
        }, 64), width));
        for (const [i, kind] of sheets.entries()) {
            const a = bounced[i], b = checked[i], allowed = 5 * Math.hypot(a.error, b.error) + 1e-4;
            if (!(a.mean > 0.005) || Math.abs(a.mean - b.mean) > allowed) failures.push(`${name} through ${kind} glass: ${a.mean} became ${b.mean}, allowed ${allowed}`);
            if (name === 'small sphere' && b.variance > 0.3 * a.variance) failures.push(`${name} through ${kind} glass kept ${(100 * b.variance / a.variance).toFixed(0)}% of its noise`);
        }
        through.push(`${name} ${sheets.map((_, i) => `${bounced[i].mean.toFixed(3)} and ${checked[i].mean.toFixed(3)} (${(100 * checked[i].variance / bounced[i].variance).toFixed(0)}%)`).join(', ')}`);
    }
    if (failures.length) throw Error([...failures, ...through].join('\n'));
    return `Rough glass keeps its light: at least ${darkest.toFixed(5)} goes on, and the right share reflects. Bounces and light checks agree: ${noise.join('; ')}. Through a sheet: ${through.join('; ')}.`;
}
