import {eonDirectionalAlbedo} from './eon-reference';
import {integrateSheen} from './sheen';
import {readMaterialSamples} from './read-material-samples';

// Unit white environment, bright neutral diffuse and red sheen. Diffuse is equal in
// R, G and B, so R-G isolates sheen without instrumenting the production sampler.
export function testSheenFurnace(
    gl: WebGL2RenderingContext, vertex: string, drawShader: string,
    fixture: 'bright base' | 'rough white' = 'bright base',
) {
    const roughWhite = fixture === 'rough white';
    const albedo = roughWhite ? 1 : 0.9, roughness = roughWhite ? 1 : 0.35;
    const strengths = roughWhite ? [0] : [0, 0.5, 1];
    const shader = drawShader.replace('void main()', 'void originalMain()');
    const reports: string[] = [], failures: string[] = [];
    for (const degrees of [0, 75]) {
        const angle = degrees * Math.PI / 180;
        const viewX = Math.sin(angle), viewZ = Math.cos(angle);
        const bareDiffuse = eonDirectionalAlbedo(albedo, roughness, viewZ);
        const fullSheen = roughWhite ? 0 : integrateSheen(viewZ, viewX, 0.2).energy; // sheenRoughness 1 maps to width 0.2.
        for (const strength of strengths) {
            const fragment = shader + `
                void main() {
                    uvec2 xy = uvec2(gl_FragCoord.xy);
                    uint seed = 18727u + uint(uSample) * 1024u + xy.y * 32u + xy.x;
                    Ray ray = newRay();
                    ray.normal = vec3(0, 0, 1);
                    Material m = newMaterial();
                    m.ior = 1.0;
                    m.albedo = vec3(${albedo});
                    m.roughness = ${roughness.toFixed(2)};
                    m.sheen = ${strength.toFixed(1)};
                    m.sheenRoughness = 1.0;
                    m.sheenColor = vec3(1, 0, 0);
                    Trace trace = Trace(false, false, 1.0);
                    vec3 outgoing;
                    vec4 s = BSDF(vec3(${viewX.toFixed(12)}, 0, ${viewZ.toFixed(12)}), outgoing, ray, m, trace, seed);
                    out_rgba = vec4(s.a > 0.0 ? s.rgb / s.a : s.rgb, s.a);
                }`;
            const pixels = readMaterialSamples(gl, vertex, fragment, 256);
            const count = pixels.length / 4;
            const label = `${degrees}° strength ${strength}`;
            const sums = [0, 0, 0], squares = [0, 0, 0];
            for (let i = 0; i < pixels.length; i += 4) {
                const red = pixels[i], green = pixels[i + 1], blue = pixels[i + 2], pdf = pixels[i + 3];
                if (!(Number.isFinite(red) && red >= green && green === blue && green >= 0 &&
                    Number.isFinite(pdf) && pdf >= 0 && (pdf > 0 || red === 0))) {
                    throw Error(`${label}: invalid furnace sample at ${i / 4}`);
                }
                const values = [green, red - green, red];
                for (let j = 0; j < values.length; j++) {
                    sums[j] += values[j];
                    squares[j] += values[j] ** 2;
                }
            }
            const sheen = strength * fullSheen;
            // Khronos view-dependent albedo scaling. Red is the largest sheen channel.
            // fullSheen is an independent hemispherical integral of the uncolored lobe.
            const diffuse = bareDiffuse * (1 - sheen);
            const reference = [diffuse, sheen, diffuse + sheen];
            const names = ['diffuse', 'sheen', 'total'];
            const readings = reference.map((expected, j) => {
                const mean = sums[j] / count;
                const se = Math.sqrt(Math.max(0, squares[j] / count - mean ** 2) / (count - 1));
                if (Math.abs(mean - expected) > 5 * se + 0.0001 || (expected === 0 && mean !== 0)) {
                    failures.push(`${label} ${names[j]}`);
                }
                // For this bright-base fixture even the upper five-SE bound must fit in unit light.
                if (!roughWhite && j === 2 && mean + 5 * se > 1) failures.push(`${label} budget`);
                return `${names[j]} ${mean.toFixed(5)} (ref ${expected.toFixed(5)}, SE ${se.toFixed(5)})`;
            });
            reports.push(`Sheen furnace ${label}: ${readings.join(', ')}.`);
        }
    }
    if (failures.length) throw Error([...reports, 'Failed: ' + failures.join(', ')].join('\n'));
    return reports.join('\n');
}
