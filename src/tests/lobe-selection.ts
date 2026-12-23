import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

// Smooth materials viewed near head-on should almost never reject a sample: every lobe choice
// has light to carry. The mean weight must still equal the material's reflectance.
export function testLobeSelection(gl: WebGL2RenderingContext) {
    const {vert: {quad}, pass: {draw}} = makeShaders();
    const cases = [
        // At normal incidence a smooth metal reflects its own color.
        {label: 'copper-like metal', settings: 'm.metallic = 1.0;', expected: [0.95, 0.4, 0.1]},
        // With ior 1 the dielectric share is purely diffuse, and total reflectance stays the albedo.
        {label: '35% metallic', settings: 'm.metallic = 0.35;', expected: [0.95, 0.4, 0.1]},
    ];
    const lines: string[] = [];
    for (const {label, settings, expected} of cases) {
        const fragment = draw.replace('void main()', 'void originalMain()') + `
            void main() {
                startSobol(uvec2(gl_FragCoord.xy), uint(uSample));
                Ray ray = newRay();
                ray.normal = vec3(0, 0, 1);
                Material m = newMaterial();
                m.albedo = vec3(0.95, 0.4, 0.1);
                m.roughness = 0.0;
                ${settings}
                Trace trace = Trace(false, false, 1.0);
                vec3 direction;
                vec4 s = BSDF(vec3(0, 0, 1), direction, ray, m, trace);
                out_rgba = vec4(s.a > 0.0 ? s.rgb / s.a : vec3(0.0), s.a > 0.0 ? 1.0 : 0.0);
            }`;
        const samples = readMaterialSamples(gl, quad, fragment, 64);
        const count = samples.length / 4;
        const sum = [0, 0, 0, 0], squares = [0, 0, 0, 0];
        for (let i = 0; i < samples.length; i++) {
            sum[i % 4] += samples[i];
            squares[i % 4] += samples[i] ** 2;
        }
        const mean = sum.map(v => v / count);
        if (mean[3] < 0.999) throw Error(`${label}: only ${(100 * mean[3]).toFixed(1)}% of samples carry light`);
        expected.forEach((value, c) => {
            const error = Math.sqrt(Math.max(0, squares[c] / count - mean[c] ** 2) / count);
            if (Math.abs(mean[c] - value) > 5 * error + 1e-3) throw Error(`${label}: channel ${c} averaged ${mean[c]}, expected ${value}`);
        });
        lines.push(`${label}: ${(100 * mean[3]).toFixed(1)}% of samples carry light, mean ${mean.slice(0, 3).map(v => v.toFixed(3))}`);
    }
    return lines.join('; ') + '.';
}
