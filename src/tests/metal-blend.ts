import {readMaterialSamples} from './read-material-samples';

// A coverage mixture is linear in the complete scattering responses (glTF 2.0, Appendix B).
// Compare the mixed shader with the endpoint shaders using the same seeds in every draw.
export function testMetalBlend(gl: WebGL2RenderingContext, vertex: string, shader: string) {
    const reports: string[] = [];
    const failures: string[] = [];
    for (const degrees of [0, 75]) {
        const angle = degrees * Math.PI / 180;
        function samples(metallic: number, transmission: number, sheen = 0) {
            const fragment = shader.replace('void main()', 'void originalMain()') + `
                void main() {
                    uvec2 xy = uvec2(vTexcoord * 32.0);
                    uint seed = 18727u + uint(uSample) * 1024u + xy.y * 32u + xy.x;
                    Ray ray = newRay();
                    ray.normal = vec3(0, 0, 1);
                    Material m = newMaterial();
                    m.ior = 1.5;
                    m.albedo = vec3(.8, .35, .12);
                    m.roughness = .35;
                    m.metallic = ${metallic.toFixed(5)};
                    m.transmission = ${transmission.toFixed(5)};
                    m.sheen = ${sheen.toFixed(5)};
                    m.sheenRoughness = 1.0;
                    Trace trace = Trace(false, false, 1.0);
                    vec3 outgoing;
                    vec4 s = BSDF(vec3(${Math.sin(angle).toFixed(10)}, 0, ${Math.cos(angle).toFixed(10)}), outgoing, ray, m, trace, seed);
                    vec3 power = s.a > 0.0 ? s.rgb / s.a : vec3(0);
                    if (trace.isRefracted) power *= m.ior * m.ior;
                    out_rgba = vec4(power, trace.isRefracted ? power.r : 0.0);
                }`;
            return readMaterialSamples(gl, vertex, fragment, 64);
        }
        const opaque = samples(0, 0);
        const glass = samples(0, 1);
        const metal = samples(1, 0);
        const fabric = samples(0, 0, 1);
        for (const [m, t, sheen] of [[.15, 0, 0], [.25, 0, 0], [.35, 0, 0], [.99, 0, 0],
            [0, .5, 0], [.35, .5, 0], [.75, 1, 0], [.5, 0, 1]]) {
            const mixed = samples(m, t, sheen);
            const base = sheen ? fabric : opaque;
            const paths = mixed.length / 4;
            const measuredRGB: string[] = [], expectedRGB: string[] = [];
            // RGB reflected + transmitted power, plus transmitted red on its own.
            for (let c = 0; c < 4; c++) {
                let sum = 0, squares = 0, measuredSum = 0, expectedSum = 0;
                for (let i = c; i < mixed.length; i += 4) {
                    const expected = (1 - m) * ((1 - t) * base[i] + t * glass[i]) + m * metal[i];
                    const delta = mixed[i] - expected;
                    if (!(mixed[i] >= 0 && Number.isFinite(delta))) throw Error('Invalid metal blend sample');
                    sum += delta;
                    squares += delta * delta;
                    measuredSum += mixed[i];
                    expectedSum += expected;
                }
                const error = sum / paths;
                const se = Math.sqrt(Math.max(0, squares / paths - error * error) / (paths - 1));
                if (c < 3) {
                    measuredRGB.push((measuredSum / paths).toFixed(5));
                    expectedRGB.push((expectedSum / paths).toFixed(5));
                }
                if (Math.abs(error) > 5 * se + 0.00005) {
                    failures.push(`Metal blend ${degrees}°, metal ${m}, transmission ${t}, sheen ${sheen}, channel ${c}: endpoint error ${error}, SE ${se}`);
                }
            }
            reports.push(`Metal blend ${degrees}°, metal ${m}, transmission ${t}, sheen ${sheen}: RGB (${measuredRGB.join(', ')}), endpoint reference (${expectedRGB.join(', ')}).`);
        }
    }
    if (failures.length) throw Error([...reports, ...failures].join('\n'));
    return reports.join('\n');
}
