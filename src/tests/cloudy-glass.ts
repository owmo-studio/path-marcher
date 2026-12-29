import {assembleShader, makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

// Share of light that crosses a slab which scatters evenly and absorbs nothing, seen face on. Computed
// apart from the renderer by counting 24 million photons per case (error 0.0001). At an ior of 1 the
// integral equation for the slab gives the same numbers: 0.88829, 0.65867 and 0.30907. In the fourth slab
// light scatters about 100 times on average, with 4 million photons (error 0.0002). The last one is like milk. Some
// light would scatter more often there than the renderer follows it, with 1.2 million photons (error 0.0002).
const cloudiness = [2, 2, 2, 10, 30];
const thickness = [0.125, 0.5, 2, 2, 2];
const reference = [
    {ior: 1, crosses: [0.88831, 0.65851, 0.30889, 0.07832, 0.02733]},
    {ior: 1.5, crosses: [0.82765, 0.64085, 0.38186, 0.13254, 0.0511]},
];

const fragment = assembleShader(`
    #define DISABLE_RUSSIAN_ROULETTE
    in vec2 vTexcoord;
    layout(location = 0) out vec4 out_rgba;
    float slab, milkiness;
    float glassIOR;
    #include <random>
    #include <vectors>
    #include <materials>
    Material getMaterial(Hit hit) {
        Material m = newMaterial();
        m.ior = glassIOR;
        m.transmission = 1.0;
        m.roughness = 0.0;
        m.albedo = vec3(1.0);
        m.cloudiness = milkiness;
        return m;
    }
    // Red is the light that crosses, green is the light that comes back, and blue is all of it.
    vec3 environment(vec3 direction) { return vec3(direction.z < 0.0, direction.z >= 0.0, 1.0); }
    #include <pathTrace>
    void main() {
        uvec2 pixel = uvec2(gl_FragCoord.xy);
        startSobol(pixel, uint(uSample));
        slab = float[](${thickness.map(value => value.toFixed(3)).join(', ')})[pixel.x % ${thickness.length}u];
        milkiness = float[](${cloudiness.map(value => value.toFixed(1)).join(', ')})[pixel.x % ${thickness.length}u];
        glassIOR = float[](${reference.map(({ior}) => ior.toFixed(1)).join(', ')})[pixel.y % ${reference.length}u];
        out_rgba = vec4(pathTrace(vec3(0, 0, 1), vec3(0, 0, -1)).rgb, 1.0);
    }`, {modules: {map: 'SDF map(vec3 p) { return SDF(max(p.z, -slab - p.z), vec3(0.0)); }'}});

export function testCloudyGlass(gl: WebGL2RenderingContext, vertex: string) {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const pixels = readMaterialSamples(gl, vertex, fragment, 256);
    const failures: string[] = [], lines: string[] = [];
    // Scenes that never set cloudiness get a shader without its code, so they don't slow down.
    const compiled = (line: string) => makeShaders({
        getMaterial: `Material getMaterial(Hit hit) { Material m = newMaterial(); m.ior = 1.0; ${line}\n return m; }`,
    }).pass.draw.includes('#define CLOUDY_GLASS');
    if (!compiled('m.cloudiness = 1.0;') || compiled('m.ior = 1.5; // no cloudiness')) failures.push('Cloudy glass code is compiled for the wrong scenes');
    for (const [row, {ior, crosses}] of reference.entries()) {
        for (const [column, depth] of thickness.entries()) {
            const sum = [0, 0, 0];
            let n = 0;
            for (let i = 0; i < pixels.length; i += 4) {
                const x = i / 4 % width, y = Math.floor(i / 4 / width) % height;
                if (x % thickness.length !== column || y % reference.length !== row) continue;
                for (let c = 0; c < 3; c++) sum[c] += pixels[i + c];
                n++;
            }
            const [through, back, all] = sum.map(value => value / n);
            const noise = 4 * Math.sqrt(crosses[column] * (1 - crosses[column]) / n) + 5e-4;
            const line = `ior ${ior}, cloudiness ${cloudiness[column]}, ${depth} thick: ${through.toFixed(4)} crosses (expected ${crosses[column].toFixed(4)} ± ${noise.toFixed(4)}), ${back.toFixed(4)} returns, ${all.toFixed(5)} in all`;
            lines.push(line);
            if (!(Math.abs(through - crosses[column]) < noise && Math.abs(all - 1) < 0.004)) failures.push(line);
        }
    }
    if (failures.length) throw Error(failures.join('\n'));
    return `Cloudy glass passes the right share of light and loses none.\n${lines.join('\n')}`;
}
