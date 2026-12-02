import {assembleShader} from '../ts/shaders';
import {fresnelReflectance, readDielectricInterface} from './dielectric-interface';
import {readMaterialSamples} from './read-material-samples';

function testPrism(gl: WebGL2RenderingContext, vertex: string) {
    // Normal entry at z=0, a 45° slope at z=-1, then a vertical face at x=-1.
    const map = `SDF map(vec3 p) {
        return SDF(max(p.z, max((p.x - p.z - 1.0) / sqrt(2.0), -p.x - 1.0)), vec3(0.0));
    }`;
    const fragment = assembleShader(`
        #define DISABLE_RUSSIAN_ROULETTE
        #undef MAX_SURFACE_HITS
        #define MAX_SURFACE_HITS 3
        in vec2 vTexcoord;
        layout(location = 0) out vec4 out_rgba;
        #include <random>
        #include <vectors>
        #include <materials>
        int hits = 0;
        vec3 secondPoint, thirdPoint;
        Material getMaterial(vec3 id, int steps, float facing, vec3 point, vec3 normal) {
            ++hits;
            if (hits == 2) secondPoint = point;
            if (hits == 3) thirdPoint = point;
            Material m = newMaterial();
            m.ior = 1.5;
            m.transmission = 1.0;
            m.roughness = 0.0;
            m.albedo = vec3(1.0);
            return m;
        }
        vec3 environment(vec3 direction) { return vec3(0.0); }
        #include <pathTrace>
        void main() {
            uvec2 pixel = uvec2(vTexcoord * 32.0);
            uint seed = 18727u + 32u * pixel.y + pixel.x;
            secondPoint = thirdPoint = vec3(0.0);
            pathTrace(vec3(0, 0, 1), vec3(0, 0, -1), seed);
            out_rgba = vec4(float(hits), secondPoint.z, thirdPoint.x, thirdPoint.z);
        }`, {modules: {map}});
    const pixels = readMaterialSamples(gl, vertex, fragment);
    let atSlope = 0, atNextFace = 0, sameFace = 0;
    for (let i = 0; i < pixels.length; i += 4) {
        const [hits, secondZ, thirdX, thirdZ] = pixels.subarray(i, i + 4);
        if (hits < 2 || Math.abs(secondZ + 1) > 0.02) continue;
        atSlope++;
        if (hits === 3 && Math.abs(thirdX + 1) < 0.01) atNextFace++;
        if (hits === 3 && Math.abs(thirdX - thirdZ - 1) < 0.001) sameFace++;
    }
    const message = `Prism: ${atSlope} rays reached the 45° slope; ${atNextFace} reached the next face, ${sameFace} hit the slope again.`;
    return {message, passed: atSlope > 0 && atNextFace === atSlope};
}

export function testGlassExit(gl: WebGL2RenderingContext, vertex: string, drawShader: string) {
    const ior = 1.5;
    const failures: string[] = [];
    const reports = [30, 40, 45, 60].map(degrees => {
        const radians = degrees * Math.PI / 180;
        const sinT = ior * Math.sin(radians);
        const tir = sinT >= 1;
        const expectedT = tir ? 0 : 1 - fresnelReflectance(Math.cos(radians), 1 / ior);
        const exitAngle = tir ? 0 : Math.asin(sinT);
        // The normal faces the incident glass, just as pathTrace orients it before BSDF.
        const draws = readDielectricInterface(gl, vertex, drawShader, radians, ior, `
            bool reflected = trace.isRefracted;
            bool valid = trace.hasBeenRefracted && trace.lastIOR == (reflected ? 1.5 : 1.0)
                && abs(length(outgoing) - 1.0) < 1e-5 && (reflected ? outgoing.z > 0.0 : outgoing.z < 0.0)
                && s.a > 0.0;
            vec3 ref = reflected ? vec3(-${Math.sin(radians)}, 0.0, ${Math.cos(radians)})
                                 : vec3(-${Math.sin(exitAngle).toFixed(12)}, 0.0, -${Math.cos(exitAngle).toFixed(12)});
            float deviation = degrees(atan(length(cross(outgoing, ref)), dot(outgoing, ref)));
            float angle = degrees(atan(length(outgoing.xy), abs(outgoing.z)));
            out_rgba = vec4(reflected ? 0.0 : 1.0, angle, deviation, valid ? s.r / s.a : -1.0);
        `, true);
        const count = draws.length / 4;
        const bins = [0, 0], angleSum = [0, 0], weightSum = [0, 0];
        const errors: number[][] = [[], []];
        let invalid = 0;
        for (let i = 0; i < draws.length; i += 4) {
            const [event, angle, deviation, weight] = draws.subarray(i, i + 4);
            const expectedWeight = event === 0 ? 1 : ior ** 2;
            if (event !== 0 && event !== 1) throw Error('Invalid exit event');
            if (!(Math.abs(weight - expectedWeight) < 0.002 && Number.isFinite(angle) && Number.isFinite(deviation))) invalid++;
            bins[event]++;
            angleSum[event] += angle;
            weightSum[event] += weight;
            errors[event].push(deviation);
        }
        const frequency = bins[1] / count;
        const sigma = Math.sqrt(expectedT * (1 - expectedT) / count);
        if (Math.abs(frequency - expectedT) > 5 * sigma) failures.push(`${degrees}° frequency`);
        if (invalid) failures.push(`${degrees}° weight/medium/direction`);
        const events = bins.map((n, event) => {
            if (!n) return '0 samples';
            const sorted = errors[event].sort((a, b) => a - b);
            const p99 = sorted[Math.ceil(0.99 * n) - 1];
            // The GGX width floor produces a small spread about the smooth reference.
            if (p99 > 0.25) failures.push(`${degrees}° angular spread`);
            return `${n} samples, mean ${(angleSum[event] / n).toFixed(5)}°, p99 error ${p99.toFixed(5)}°, mean weight ${(weightSum[event] / n).toFixed(6)}`;
        });
        return `${degrees}°: T ${frequency.toFixed(6)} vs ${expectedT.toFixed(6)}; reflected ${events[0]}; transmitted ${events[1]}${tir ? '' : ', Snell ' + (exitAngle * 180 / Math.PI).toFixed(5) + '°'}; invalid ${invalid}.`;
    });
    const prism = testPrism(gl, vertex);
    reports.push(prism.message);
    if (!prism.passed) failures.push('prism next intersection');
    if (failures.length) throw Error([...reports, 'Failed: ' + failures.join(', ')].join('\n'));
    return reports.join('\n');
}
