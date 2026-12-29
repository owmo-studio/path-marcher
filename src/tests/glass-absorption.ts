import marcher from '../glsl/render/ray-march.glsl';
import {assembleShader} from '../ts/shaders';
import {fresnelReflectance} from './dielectric-interface';
import {readMaterialSamples} from './read-material-samples';

function slabFragment(thickness: number, emissiveExit = false, color = 'vec3(0.8, 0.5, 0.2)') {
    const map = `SDF map(vec3 p) { return SDF(max(p.z, -${thickness.toFixed(6)} - p.z), vec3(0.0)); }`;
    // Observe the actual glass segment so the ray-origin offset can be distinguished
    // from an error in absorption. The production marcher still computes every hit.
    const measuredMarcher = marcher + `
        float insideDistance = 0.0;
        Ray measureMarch(vec3 origin, vec3 direction, float limit, bool shade, bool inside) {
            Ray r = rayMarch(origin, direction, limit, shade, inside);
            if (r.hit && map(origin).dist < 0.0) insideDistance += r.dist;
            return r;
        }
        #define rayMarch measureMarch
    `;
    return assembleShader(`
        #define DISABLE_RUSSIAN_ROULETTE
        #undef MAX_BOUNCES
        #define MAX_BOUNCES 3
        in vec2 vTexcoord;
        layout(location = 0) out vec4 out_rgba;
        #include <random>
        #include <vectors>
        #include <materials>
        Material getMaterial(Hit hit) {
            Material m = newMaterial();
            m.ior = ${emissiveExit ? '1.0' : '1.5'};
            m.transmission = 1.0;
            m.roughness = 0.0;
            m.transmissionColor = ${color};
            m.absorption = uSample == 0 ? 0.0 : 1.0;
            ${emissiveExit ? `
                if (hit.point.z < -0.1) {
                    m.emission = vec3(1.0);
                    m.transmission = 0.0;
                    m.albedo = vec3(0.0);
                }` : ''}
            return m;
        }
        // White behind the slab and black in front. Three iterations admit the
        // entry, exit and environment for a direct traversal.
        vec3 environment(vec3 direction) { return vec3(${emissiveExit ? '0.0' : 'direction.z < 0.0 ? 1.0 : 0.0'}); }
        #include <pathTrace>
        void main() {
            uvec2 pixel = uvec2(vTexcoord * 32.0);
            startSobol(pixel, 0u);
            vec3 rgb = pathTrace(vec3(0, 0, 1), vec3(0, 0, -1)).rgb;
            out_rgba = vec4(rgb, insideDistance);
        }`, {modules: {map, rayMarch: measuredMarcher}});
}

export function testGlassAbsorption(gl: WebGL2RenderingContext, vertex: string) {
    // After one scene unit with an absorption of 1, light has exactly the transmissionColor.
    const sigma = [0.8, 0.5, 0.2].map(channel => -Math.log(channel));
    const reports = [1, 2].map(thickness => {
        // Two matched batches: clear glass followed by tinted glass with the same seed.
        const pixels = readMaterialSamples(gl, vertex, slabFragment(thickness), 2);
        const stride = pixels.length / 2;
        const paths = stride / 4;
        const rgb = [0, 0, 0];
        let count = 0, lengthSum = 0;
        for (let i = 0; i < stride; i += 4) {
            const j = stride + i;
            if (pixels[i] === 0) {
                if (pixels[j] !== 0 || pixels[j + 1] !== 0 || pixels[j + 2] !== 0) throw Error('Unpaired transmission');
                continue;
            }
            const distance = pixels[j + 3];
            if (!(Math.abs(distance - thickness) < 0.0003) || distance !== pixels[i + 3]) {
                throw Error(`Unexpected interior distance ${distance} for thickness ${thickness}`);
            }
            count++;
            lengthSum += distance;
            for (let c = 0; c < 3; c++) {
                const clear = pixels[i + c];
                const ratio = pixels[j + c] / clear;
                const expected = Math.exp(-sigma[c] * distance);
                if (!(Math.abs(clear - 1) < 0.002 && Math.abs(ratio - expected) < 2e-6)) {
                    throw Error(`Thickness ${thickness}, channel ${c}: clear ${clear}, measured ${ratio}, expected ${expected}`);
                }
                rgb[c] += ratio;
            }
        }
        const p = (1 - fresnelReflectance(1, 1.5)) ** 2;
        if (Math.abs(count - paths * p) > 5 * Math.sqrt(paths * p * (1 - p))) throw Error(`Unexpected direct paths: ${count}/${paths}`);
        const measured = rgb.map(sum => sum / count);
        const nominal = sigma.map(s => Math.exp(-s * thickness));
        const format = (values: number[]) => values.map(v => v.toFixed(6)).join(', ');
        return `Thickness ${thickness}: ${count}/${paths} direct paths, mean marched distance ${(lengthSum / count).toFixed(6)}, linear RGB / clear (${format(measured)}), nominal Beer–Lambert (${format(nominal)}).`;
    });
    // The far surface emits and absorbs all incident light. Attenuation belongs to
    // the medium entered at the front, including when the far surface rejects its BSDF sample.
    const failures: string[] = [];
    for (const {thickness, color, coefficients = sigma} of [
        {thickness: 0.35}, {thickness: 1},
        {thickness: 0.35, color: 'vec3(2, 1, 0.5)', coefficients: [0, Math.LN2, 2 * Math.LN2]},
        // A channel at 0 lets nothing through, however thin the glass.
        {thickness: 0.11, color: 'vec3(1, 0, 0.5)', coefficients: [0, Infinity, Math.LN2]},
    ]) {
        const pixels = readMaterialSamples(gl, vertex, slabFragment(thickness, true, color), 2);
        const stride = pixels.length / 2;
        let maxError = 0;
        for (let i = 0; i < stride; i += 4) {
            const distance = pixels[stride + i + 3];
            if (!(Math.abs(distance - thickness) < 0.0003)) throw Error('Missing emissive exit face');
            if (distance !== pixels[i + 3]) throw Error('Clear and tinted rays traveled different distances');
            for (let c = 0; c < 3; c++) {
                if (pixels[i + c] !== 1) throw Error('Clear slab attenuated the white emitter');
                const expected = Math.exp(-coefficients[c] * distance);
                maxError = Math.max(maxError, Math.abs(pixels[stride + i + c] - expected));
            }
        }
        const rgb = Array.from(pixels.subarray(stride, stride + 3), v => v.toFixed(6));
        const report = `Emissive slab ${thickness}${color ? ` with color ${color}` : ''}: linear RGB (${rgb.join(', ')}), maximum absolute error ${maxError.toExponential(2)}.`;
        reports.push(report);
        if (!(maxError < 2e-6)) failures.push(report);
    }
    if (failures.length) throw Error(failures.join('\n'));
    return reports.join('\n');
}
