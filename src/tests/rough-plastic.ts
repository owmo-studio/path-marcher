import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

const roughness = [0.05, 0.3, 0.45, 0.6, 0.8, 1];
const angles = [0, 40, 60, 75, 85];
const materials: Record<string, string> = {
    'plastic': 'm.ior = 1.5; m.roughness = r;',
    'high-ior plastic': 'm.ior = 2.4; m.roughness = r;',
    'brushed plastic': 'm.ior = 1.5; m.roughness = r; m.anisotropy = 0.8;',
    'rough coat': 'm.ior = 1.5; m.roughness = 1.0; m.clearcoat = 1.0; m.clearcoatRoughness = r;',
};
const names = Object.keys(materials);
const floats = (values: number[]) => `float[](${values.map(value => value.toFixed(6)).join(', ')})`;

// Under a uniform white sky, a white material that absorbs nothing returns exactly the light it gets.
export function testRoughPlastic(gl: WebGL2RenderingContext) {
    const {vert: {quad}, pass: {draw}} = makeShaders();
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight, columns = roughness.length * names.length;
    const pixels = readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
        void main() {
            uvec2 pixel = uvec2(gl_FragCoord.xy);
            startSobol(pixel, uint(uSample));
            uint cell = (pixel.x + pixel.y * ${width}u) % ${columns * angles.length}u;
            float widths[${roughness.length}] = ${floats(roughness)};
            float angles[${angles.length}] = ${floats(angles.map(angle => angle * Math.PI / 180))};
            float r = widths[cell % ${roughness.length}u], angle = angles[cell / ${columns}u];
            Material m = newMaterial(); m.ior = 1.0;
            m.albedo = vec3(1.0);
            switch (cell / ${roughness.length}u % ${names.length}u) {
                ${names.map((name, kind) => `case ${kind}u: ${materials[name]} break;`).join('\n                ')}
            }
            Ray ray = newRay();
            ray.normal = vec3(0, 0, 1);
            Trace trace = newTrace();
            vec3 outgoing;
            vec4 s = BSDF(vec3(sin(angle) * vec2(0.8, 0.6), cos(angle)), outgoing, ray, m, trace);
            out_rgba = vec4(s.a > 0.0 ? s.rgb / s.a : vec3(0.0), 1.0);
        }`, 128);
    const cells = Array.from({length: columns * angles.length}, () => ({n: 0, sum: 0, squares: 0}));
    for (let i = 0; i < pixels.length; i += 4) {
        const value = pixels[i];
        if (!(Number.isFinite(value) && value >= 0)) throw Error(`Invalid sample ${value}`);
        const cell = cells[i / 4 % (width * height) % cells.length];
        cell.n++;
        cell.sum += value;
        cell.squares += value * value;
    }
    const failures: string[] = [];
    const lines = names.map((name, kind) => {
        let low = Infinity, high = 0;
        for (const [row, angle] of angles.entries()) for (const [column, r] of roughness.entries()) {
            const {n, sum, squares} = cells[row * columns + kind * roughness.length + column];
            const mean = sum / n, noise = 4 * Math.sqrt(Math.max(0, squares / n - mean * mean) / n) + 1e-4;
            low = Math.min(low, mean);
            high = Math.max(high, mean);
            if (Math.abs(mean - 1) > noise + 0.002)
                failures.push(`${name} at ${angle}°, roughness ${r}: returns ${mean.toFixed(4)} ± ${noise.toFixed(4)}`);
        }
        return `${name}: ${low.toFixed(3)} to ${high.toFixed(3)}`;
    });
    if (failures.length) throw Error([...lines, ...failures].join('\n'));
    return `Rough plastic and rough coats keep their light. ${lines.join('; ')}.`;
}
