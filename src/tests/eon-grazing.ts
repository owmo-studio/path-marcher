import {averageSingleScatterEnergy, singleScatterEnergy} from './eon-reference';
import {readMaterialSamples} from './read-material-samples';

export function testEonGrazing(gl: WebGL2RenderingContext, vertex: string, drawShader: string) {
    const setup = `
        vec3 grazingDirection(float azimuth) {
            float theta = radians(80.0);
            return vec3(sin(theta) * vec2(cos(azimuth), sin(azimuth)), cos(theta));
        }
        #define cosineSampleHemisphere(n, state) grazingDirection(vTexcoord.x < 0.5 ? radians(10.0) : PI)
    `;
    const fragment = drawShader.replace('vec4 BSDF(', setup + '\nvec4 BSDF(')
        .replace('void main()', 'void originalMain()') + `
        void main() {
            Ray ray;
            ray.normal = vec3(0.0, 0.0, 1.0);
            Trace trace = Trace(false, false, 1.0);
            Material mat = newMaterial();
            mat.albedo = vec3(0.5);
            mat.roughness = 1.0;
            mat.ior = 1.0;
            uint state = 18727u + uint(gl_FragCoord.x) + 32u * uint(gl_FragCoord.y);
            vec3 outgoing;
            vec4 sampleValue = BSDF(grazingDirection(0.0), outgoing, ray, mat, trace, state);
            // BSDF returns f * cosine in RGB and the directional PDF in alpha.
            out_rgba = vec4(sampleValue.rgb / outgoing.z, sampleValue.a);
        }`;
    const pixels = readMaterialSamples(gl, vertex, fragment);
    const cosine = Math.cos(80 * Math.PI / 180);
    const width = gl.drawingBufferWidth;
    return [10, 180].map((azimuth, side) => {
        const s = (1 - cosine ** 2) * Math.cos(azimuth * Math.PI / 180);
        const single = 0.5 * (1 + (s > 0 ? s / cosine : s)) / (1.5 - 2 / (3 * Math.PI));
        const directional = singleScatterEnergy(1, cosine);
        const average = averageSingleScatterEnergy(1);
        const multiple = 0.25 * average / (1 - 0.5 * (1 - average));
        const expected = (single + multiple * (1 - directional) ** 2 / (1 - average)) / Math.PI;
        let measured = 0;
        for (let pixel = 0; pixel < pixels.length / 4; pixel++) {
            if ((pixel % width < width / 2 ? 0 : 1) !== side) continue;
            const [r, g, b, pdf] = pixels.subarray(pixel * 4, pixel * 4 + 4);
            if (!(Math.abs(r - expected) < 2e-6 && r === g && g === b && Math.abs(pdf - cosine / Math.PI) < 1e-6)) {
                throw Error(`EON at ${azimuth}° azimuth: expected ${expected}, got RGB ${[r, g, b]}, PDF ${pdf}`);
            }
            measured = r;
        }
        return `EON at ${azimuth}° azimuth: BRDF ${measured.toFixed(8)}, expected ${expected.toFixed(8)}.`;
    }).join('\n');
}
