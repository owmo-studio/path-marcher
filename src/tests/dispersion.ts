import {assembleShader, makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

const ior = 1.5, dispersion = 1, angle = 60;

// Where in the spectrum each channel's light belongs, from the published CIE 1931 table (2° observer):
// the share of red, green and blue up to each of these wavelengths, and past the last one.
const zones = [470, 500, 540, 570, 600, 640];
const shares = [
    [0.043, 0, 0, 0.045, 0.312, 0.470, 0.130],
    [0, 0.075, 0.409, 0.353, 0.157, 0.006, 0],
    [0.792, 0.193, 0.015, 0, 0, 0, 0],
];

// Odd batches report the colors of the light that enters the glass. Even batches report its wavelength
// and how far it bent. A second program follows whole paths through a slab with parallel faces, so each
// wavelength must leave in the direction it came from.
const fragment = (main: string) => assembleShader(`
    #define DISABLE_RUSSIAN_ROULETTE
    in vec2 vTexcoord;
    layout(location = 0) out vec4 out_rgba;
    #include <random>
    #include <vectors>
    #include <materials>
    const vec3 INCOMING = vec3(${Math.sin(angle * Math.PI / 180)}, 0.0, ${-Math.cos(angle * Math.PI / 180)});
    Material getMaterial(vec3 id, int steps, float facing, vec3 point, vec3 normal) {
        Material m = newMaterial();
        m.ior = ${ior.toFixed(1)};
        m.dispersion = ${dispersion.toFixed(1)};
        m.transmission = 1.0;
        m.roughness = 0.0;
        m.albedo = vec3(1.0);
        return m;
    }
    // Light arrives only along the original direction. Reflections see nothing.
    vec3 environment(vec3 direction) { return vec3(distance(direction, INCOMING) < 0.002); }
    #include <pathTrace>
    void main() {
        startSobol(uvec2(gl_FragCoord.xy), uint(uSample / 2));
        ${main}
    }`, {modules: {map: 'SDF map(vec3 p) { return SDF(max(p.z, -1.0 - p.z), vec3(0.0)); }'}});

const entry = fragment(`
    Ray ray = newRay();
    ray.normal = vec3(0, 0, 1);
    Trace trace = newTrace();
    vec3 outgoing;
    vec4 s = BSDF(-INCOMING, outgoing, ray, getMaterial(vec3(0), 0, 0.0, vec3(0), vec3(0)), trace);
    bool enters = s.a > 0.0 && trace.isRefracted;
    if (uSample % 2 == 0) out_rgba = vec4(enters, trace.wavelength, enters ? INCOMING.x / length(outgoing.xy) : 0.0, 1.0);
    else out_rgba = vec4(enters ? s.rgb / s.a * trace.lastIOR * trace.lastIOR : vec3(0.0), enters);`);

const through = fragment('out_rgba = vec4(pathTrace(vec3(0, 0, 1), INCOMING).rgb, 1.0);');

export function testDispersion(gl: WebGL2RenderingContext, vertex: string) {
    // Cauchy's equation from the Abbe number: yellow at 587.6 nm, blue at 486.1 nm and red at 656.3 nm.
    const inverse = (nanometers: number) => (1000 / nanometers) ** 2;
    const expected = (nanometers: number) => ior + (ior - 1) * dispersion / 20
        * (inverse(Math.min(750, Math.max(380, nanometers))) - inverse(587.6)) / (inverse(486.1) - inverse(656.3));

    const batches = 128;
    const pixels = readMaterialSamples(gl, vertex, entry, batches);
    const stride = pixels.length / batches;
    const color = [0, 0, 0];
    let entries = 0, shortest = Infinity, longest = 0;
    // Smooth glass keeps a tiny blur, so compare the average bend in each part of the spectrum.
    const found = shares.map(row => row.map(() => 0));
    const parts = ['blue', 'green', 'red'].map(name => ({name, n: 0, measured: 0, expected: 0}));
    for (let batch = 0; batch < batches; batch += 2) {
        for (let i = batch * stride; i < (batch + 1) * stride; i += 4) {
            if (!pixels[i]) continue;
            const [wavelength, measured] = [pixels[i + 1], pixels[i + 2]];
            entries++;
            const part = parts[wavelength < 495 ? 0 : wavelength < 580 ? 1 : 2];
            part.n++;
            part.measured += measured;
            part.expected += expected(wavelength);
            shortest = Math.min(shortest, wavelength);
            longest = Math.max(longest, wavelength);
            const zone = zones.findIndex(end => wavelength < end);
            for (let c = 0; c < 3; c++) {
                color[c] += pixels[i + stride + c];
                found[c][zone < 0 ? zones.length : zone] += pixels[i + stride + c];
            }
        }
    }
    const mean = color.map(sum => sum / entries);
    const misplaced = shares.map((row, c) => row.reduce((sum, share, zone) => sum + Math.abs(found[c][zone] / color[c] - share) / 2, 0));
    // One color weight varies by about 1.3 around its average of 1.
    const noise = 4 * 1.3 / Math.sqrt(entries);

    const paths = readMaterialSamples(gl, vertex, through, batches);
    const crossed = [0, 0, 0];
    for (let i = 0; i < paths.length; i += 4) for (let c = 0; c < 3; c++) crossed[c] += paths[i + c] / (paths.length / 4);
    // Share that enters, then leaves at the first try. Later exits after two reflections add a little.
    const enters = entries / (pixels.length / 8);
    const report = `${entries} entries from ${shortest.toFixed(0)} to ${longest.toFixed(0)} nm. Average color ${mean.map(v => v.toFixed(4)).join(', ')} ± ${noise.toFixed(4)}. In the wrong part of the spectrum: ${misplaced.map(v => `${(100 * v).toFixed(1)}%`).join(', ')}. `
        + `Index of refraction: ${parts.map(p => `${p.name} ${(p.measured / p.n).toFixed(5)} (expected ${(p.expected / p.n).toFixed(5)})`).join(', ')}. ${enters.toFixed(4)} enters, and red, green and blue cross: ${crossed.map(v => v.toFixed(4)).join(', ')}.`;
    const compiled = (line: string) => makeShaders({
        surfaceMaterial: `Material getMaterial(Hit hit) { Material m = newMaterial(); ${line}\n return m; }`,
    }).pass.draw.includes('#define DISPERSIVE_GLASS');
    const bends = parts.every(p => Math.abs(p.measured - p.expected) / p.n < 2e-4);
    const white = mean.every(value => Math.abs(value - 1) < noise);
    const even = crossed.every(value => Math.abs(value - enters / (2 - enters)) < 2 * noise);
    if (!(entries > 40000 && bends && white && even && misplaced.every(value => value < 0.04) && compiled('m.dispersion = 1.0;') && !compiled('m.ior = 1.5; // dispersion'))) throw Error(report);
    return `Glass spreads colors by its Abbe number and keeps white light white. ${report}`;
}
