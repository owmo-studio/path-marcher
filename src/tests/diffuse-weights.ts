import {eonDirectionalAlbedo} from './eon-reference';
import {assembleShader} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

function sphereFragment(lambert: boolean, roulette: boolean) {
    const map = 'SDF map(vec3 p) { return SDF(sdSphere(p, 1.0), vec3(0.0)); }';
    return assembleShader(`
        ${roulette ? '' : '#define DISABLE_RUSSIAN_ROULETTE'}
        in vec2 vTexcoord;
        layout(location = 0) out vec4 out_rgba;
        #include <random>
        #include <vectors>
        #include <materials>
        Material getMaterial(vec3 id, int steps, float facing, vec3 point, vec3 normal) {
            Material m = newMaterial(id);
            m.albedo = vec3(0.5);
            m.roughness = ${lambert ? '0.0' : '1.0'};
            return m;
        }
        vec3 environment(vec3 direction) { return vec3(1.0); }
        #include <pathTrace>
        void main() {
            uvec2 pixel = uvec2(vTexcoord * 32.0);
            uint seed = 18727u + uint(uSample) * 1024u + pixel.y * 32u + pixel.x;
            out_rgba = pathTrace(vec3(0.0, 0.0, 2.0), vec3(0.0, 0.0, -1.0), seed);
        }`, {rouletteDepth: 1, modules: {map}});
}

export function testDiffuseWeights(gl: WebGL2RenderingContext, vertex: string) {
    const messages: string[] = [];
    for (const lambert of [true, false]) {
        const name = lambert ? 'Lambert control' : 'Rough EON';
        const off = readMaterialSamples(gl, vertex, sphereFragment(lambert, false), 64);
        const on = readMaterialSamples(gl, vertex, sphereFragment(lambert, true), 64);
        const paths = off.length / 4;
        let sumOff = 0, sumOn = 0, sumSquaredOff = 0, sumSquaredDifference = 0;
        let survivors = 0;
        for (let i = 0; i < off.length; i += 4) {
            const a = off[i], b = on[i];
            if (!(a > 0 && Number.isFinite(a) && Number.isFinite(b)) ||
                a !== off[i + 1] || a !== off[i + 2] || b !== on[i + 1] || b !== on[i + 2]) {
                throw Error(`${name}: invalid linear RGB at path ${i / 4}`);
            }
            if (lambert && Math.abs(a - 0.5) > 1e-5) throw Error(`Lambert weight was ${a} at path ${i / 4}`);
            // For this gray material, p equals the RGB weight. Survivors should return unit white.
            if (b !== 0 && Math.abs(b - 1) > 1e-6) throw Error(`${name}: invalid surviving weight ${b}`);
            if (b > 0) survivors++;
            sumOff += a;
            sumOn += b;
            sumSquaredOff += a * a;
            sumSquaredDifference += (b - a) ** 2;
        }
        const meanOff = sumOff / paths, meanOn = sumOn / paths;
        const difference = meanOn - meanOff;
        const pairedSE = Math.sqrt(Math.max(0, sumSquaredDifference / paths - difference ** 2) / (paths - 1));
        const offSE = Math.sqrt(Math.max(0, sumSquaredOff / paths - meanOff ** 2) / (paths - 1));
        const expected = lambert ? 0.5 : eonDirectionalAlbedo(0.5, 1, 1);
        if (Math.abs(meanOff - expected) > 4 * offSE + 1e-5) throw Error(`${name}: expected ${expected}, got ${meanOff}`);
        if (survivors === 0 || survivors === paths || Math.abs(difference) > 4 * pairedSE) {
            throw Error(`${name}: roulette off ${meanOff}, on ${meanOn}, paired SE ${pairedSE}`);
        }
        messages.push(`${name} (${paths} paths): roulette off ${meanOff.toFixed(6)}, on ${meanOn.toFixed(6)} per RGB channel; paired SE ${pairedSE.toFixed(6)}.`);
    }
    return messages.join('\n');
}
