import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

const roughness = [0.05, 0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1];
const angles = [0, 27, 50, 70, 80];
const metals = ['white', 'white, fully brushed', 'white, half brushed across', 'gold'];
const floats = (values: number[]) => `float[](${values.map(value => value.toFixed(6)).join(', ')})`;

// The share of light that one bounce off each metal returns under a uniform white sky.
function reflected(gl: WebGL2RenderingContext) {
    const {vert: {quad}, pass: {draw}} = makeShaders();
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const pixels = readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
        void main() {
            uvec2 pixel = uvec2(gl_FragCoord.xy);
            startSobol(pixel, uint(uSample));
            float widths[${roughness.length}] = ${floats(roughness)};
            float angles[${angles.length}] = ${floats(angles.map(angle => angle * Math.PI / 180))};
            float angle = angles[pixel.y % ${angles.length}u];
            uint kind = (pixel.x / ${roughness.length}u) % ${metals.length}u;
            Material m = newMaterial(); m.ior = 1.0;
            m.metallic = 1.0;
            m.albedo = kind == 3u ? vec3(1.0, 0.77, 0.34) : vec3(1.0);
            float width = widths[pixel.x % ${roughness.length}u];
            // A pattern can push it above 1, which counts as 1.
            m.roughness = width < 1.0 ? sqrt(width) : 1.3;
            m.anisotropy = kind == 1u ? 1.0 : kind == 2u ? -0.5 : 0.0;
            Ray ray = newRay();
            ray.normal = vec3(0, 0, 1);
            Trace trace = newTrace();
            vec3 outgoing;
            vec4 s = BSDF(vec3(sin(angle) * vec2(0.8, 0.6), cos(angle)), outgoing, ray, m, trace);
            out_rgba = vec4(s.a > 0.0 ? s.rgb / s.a : vec3(0.0), 1.0);
        }`, 64);
    const cells = metals.map(() => angles.map(() => roughness.map(() => ({n: 0, sum: [0, 0, 0], squares: 0}))));
    for (let i = 0; i < pixels.length; i += 4) {
        const x = i / 4 % width, y = Math.floor(i / 4 / width) % height;
        const cell = cells[Math.floor(x / roughness.length) % metals.length][y % angles.length][x % roughness.length];
        for (let c = 0; c < 3; c++) {
            const value = pixels[i + c];
            if (!(Number.isFinite(value) && value >= 0)) throw Error(`Invalid sample ${value}`);
            cell.sum[c] += value;
        }
        cell.squares += pixels[i] ** 2;
        cell.n++;
    }
    return cells.map(byAngle => byAngle.map(byRoughness => byRoughness.map(({n, sum, squares}) => {
        const mean = sum.map(value => value / n);
        return {mean, error: Math.sqrt(Math.max(0, squares / n - mean[0] ** 2) / n), squares: squares / n};
    })));
}

export function testRoughMetal(gl: WebGL2RenderingContext) {
    const results = reflected(gl);
    const failures: string[] = [], lines: string[] = [];
    // The formula is within 1.2% for round metal. Brushed metal can stay darker, but gains no light.
    const darkest = [0.988, 0.85, 0.92, 0.988];
    // On average over all views and widths, it loses little.
    const average = [0.99, 0.975, 0.97, 0.99];
    for (const [kind, name] of metals.entries()) {
        let low = Infinity, high = 0, sum = 0;
        for (const [row, angle] of angles.entries()) {
            for (const [column, width] of roughness.entries()) {
                const {mean: [red], error} = results[kind][row][column];
                const noise = 4 * error + 1e-4;
                low = Math.min(low, red);
                high = Math.max(high, red);
                sum += red / (angles.length * roughness.length);
                if (red - noise > 1.002 || red + noise < darkest[kind])
                    failures.push(`${name} at ${angle}°, roughness ${width}: reflects ${red.toFixed(4)} ± ${noise.toFixed(4)}`);
            }
        }
        if (sum < average[kind]) failures.push(`${name} reflects ${sum.toFixed(4)} on average`);
        lines.push(`${name}: ${low.toFixed(3)} to ${high.toFixed(3)}, ${sum.toFixed(3)} on average`);
    }
    const tint = (column: number) => results[3][0][column].mean[1] / results[3][0][column].mean[0];
    const smooth = tint(0), rough = tint(roughness.length - 1);
    if (!(Math.abs(smooth - 0.77) < 0.01 && rough < smooth - 0.05))
        failures.push(`Gold's green share should drop as it gets rougher: ${smooth.toFixed(3)} to ${rough.toFixed(3)}`);
    // Paths that vary this little stay calm over many bounces. Off facets alone, a head-on view gives 2.4.
    const uneven = Math.max(...results[0].map(byRoughness => byRoughness[roughness.length - 1].squares));
    if (!(uneven < 1.5)) failures.push(`The roughest white metal's bounces are too uneven: ${uneven.toFixed(2)}`);
    if (failures.length) throw Error([...lines, ...failures].join('\n'));
    return `Rough metal keeps its light. ${lines.join('; ')}. Gold's green share: ${smooth.toFixed(3)} smooth, ${rough.toFixed(3)} rough. Unevenness at full roughness: ${uneven.toFixed(2)}.`;
}
