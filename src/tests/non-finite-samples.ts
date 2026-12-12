import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

// uSample stays zero in this fixture. Build NaN and +Inf from their bit patterns, since
// GLSL does not require 0.0 / 0.0 to be NaN and some drivers fold it to 1.0.
export function testNonFiniteSamples(gl: WebGL2RenderingContext) {
    const {vert: {quad}, pass: {draw}} = makeShaders({
        map: 'SDF map(vec3 p) { return SDF(p.y, vec3(0)); }',
        surfaceMaterial: `Material getMaterial(vec3 id, int steps, float facing, vec3 point, vec3 normal) {
            Material m = newMaterial(id);
            int probe = int(gl_FragCoord.x) % 4;
            float nan = uintBitsToFloat(0x7fc00000u + uint(uSample));
            float inf = uintBitsToFloat(0x7f800000u + uint(uSample));
            m.emission = probe == 0 || probe == 3 ? vec3(nan) : probe == 1 ? vec3(inf) : vec3(2.0);
            return m;
        }`,
        environment: 'vec3 environment(vec3 d) { return vec3(0); }',
    }, {maxSurfaceHits: 1});
    const fragment = draw.replace('void main()', 'void originalMain()') + `
        void main() {
            startSobol(uvec2(gl_FragCoord.xy), 0u);
            vec4 raw = pathTrace(vec3(0, 1, 0), vec3(0, -1, 0));
            out_rgba = int(gl_FragCoord.x) % 4 == 3 ? raw : finiteSample(raw);
        }`;
    const pixels = readMaterialSamples(gl, quad, fragment);
    const expected = [0, 0, 2];
    for (let i = 0; i < pixels.length; i += 4) {
        const probe = (i / 4 % gl.drawingBufferWidth) % 4;
        if (probe === 3) {
            if (!Number.isNaN(pixels[i])) throw Error('Fixture did not produce a NaN sample');
            continue;
        }
        if (!pixels.subarray(i, i + 3).every(v => v === expected[probe]) || pixels[i + 3] !== 1) {
            throw Error(`Probe ${probe} expected radiance ${expected[probe]} and facing 1, received ${pixels.subarray(i, i + 4)}`);
        }
    }
    return 'NaN and infinite samples were dropped while finite radiance and facing ratio were kept.';
}
