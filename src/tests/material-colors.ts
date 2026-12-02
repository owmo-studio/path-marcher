import {readMaterialSamples} from './read-material-samples';

export function testMaterialColors(gl: WebGL2RenderingContext, vertex: string, drawShader: string) {
    // Replay each seed with the authored color and a bounded reference. The white
    // controls isolate each tint from the angular part of its scattering model.
    const sheen = 'm.albedo = vec3(0); m.sheen = 0.5; m.sheenRoughness = 1.0;';
    const cases = [
        {
            label: 'Gold reflectance', setup: `
                m.albedo = vec3(1.022, 0.782, 0.344);
                m.metallic = 1.0;
                m.roughness = 0.05;
                m.anisotropy = -0.125;`,
            colors: 'if (reference) m.albedo = vec3(1, 0.782 / 1.022, 0.344 / 1.022);', ratio: [1, 1, 1],
        },
        {
            label: 'diffuse albedo', setup: 'm.roughness = 0.0;',
            colors: 'm.albedo = reference ? vec3(1) : vec3(0.75, 3, 1.5);', ratio: [0.25, 1, 0.5],
        },
        {
            label: 'specular tint', setup: 'm.albedo = vec3(1); m.metallic = 1.0;',
            colors: 'if (!reference) m.specularTint = vec3(0.5, 2, 1);', ratio: [0.25, 1, 0.5],
        },
        {
            label: 'half-strength sheen above one', setup: sheen,
            colors: 'if (!reference) m.sheenColor = vec3(1, 2, 4);', ratio: [0.5, 1, 2],
        },
        {
            label: 'half-strength sheen within range', setup: sheen,
            colors: 'if (!reference) m.sheenColor = vec3(1.5, 0.75, 0.25);', ratio: [1.5, 0.75, 0.25],
        },
    ];
    const reports = [];
    for (const {label, setup, colors, ratio} of cases) {
        const fragment = drawShader.replace('void main()', 'void originalMain()') + `
            void main() {
                uvec2 p = uvec2(gl_FragCoord.xy);
                uint seed = 18727u + 32u * p.y + p.x;
                bool reference = uSample == 1;
                Ray ray = newRay();
                ray.normal = vec3(0, 0, 1);
                Material m = newMaterial();
                ${setup}
                ${colors}
                Trace trace = Trace(false, false, 1.0);
                vec3 outgoing;
                vec4 sampleValue = BSDF(ray.normal, outgoing, ray, m, trace, seed);
                out_rgba = vec4(sampleValue.a > 0.0 ? sampleValue.rgb / sampleValue.a : vec3(0), 1);
            }`;
        const pixels = readMaterialSamples(gl, vertex, fragment, 2);
        const stride = pixels.length / 2;
        let maxError = 0, positivePaths = 0;
        for (let i = 0; i < stride; i += 4) {
            if (pixels[stride + i] > 0) positivePaths++;
            for (let c = 0; c < 3; c++) {
                const expected = pixels[stride + i + c] * ratio[c];
                const error = Math.abs(pixels[i + c] - expected) / Math.max(1, Math.abs(expected));
                maxError = Math.max(maxError, error);
            }
        }
        if (!positivePaths || !(maxError < 2e-5)) throw Error(`${label}: paired RGB error ${maxError}, ${positivePaths} lit paths`);
        reports.push(`${label}: ${positivePaths} lit paths, max paired RGB error ${maxError.toExponential(2)}.`);
    }
    return reports.join('\n');
}
