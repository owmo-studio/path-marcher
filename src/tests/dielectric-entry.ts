import {fresnelReflectance, readDielectricInterface} from './dielectric-interface';

// Classify both outcomes of the same air-to-glass sample. The roughness floor
// gives transmitted directions a small spread around the smooth Snell reference.
export function testDielectricEntry(gl: WebGL2RenderingContext, vertex: string, drawShader: string) {
    const ior = 1.5;
    const transmissionWeight = 1 / (ior * ior);
    return [0, 75].map(degrees => {
        const incidence = degrees * Math.PI / 180;
        const sinT = Math.sin(incidence) / ior;
        const reference = fresnelReflectance(Math.cos(incidence), ior);
        const samples = readDielectricInterface(gl, vertex, drawShader, incidence, ior, `
            vec3 snell = vec3(-${sinT.toFixed(12)}, 0.0, -${Math.sqrt(1 - sinT * sinT).toFixed(12)});
            float deviation = degrees(atan(length(cross(outgoing, snell)), dot(outgoing, snell)));
            bool valid = trace.isRefracted ? outgoing.z < 0.0 && abs(length(outgoing) - 1.0) < 1e-5 : outgoing.z > 0.0;
            valid = valid && !any(isnan(outgoing)) && !any(isinf(outgoing));
            out_rgba = vec4(valid ? float(trace.isRefracted) : -1.0, deviation, s.r, s.a);
        `);
        const deviations: number[] = [];
        let reflections = 0;
        let reflectedLight = 0;
        for (let i = 0; i < samples.length; i += 4) {
            const event = samples[i], deviation = samples[i + 1], numerator = samples[i + 2], pdf = samples[i + 3];
            if ((event !== 0 && event !== 1) || !Number.isFinite(deviation) ||
                !(pdf > 0 && Number.isFinite(pdf) && numerator >= 0 && Number.isFinite(numerator))) {
                throw Error(`Invalid glass entry at ${degrees}°, sample ${i / 4}`);
            }
            const weight = numerator / pdf;
            const expected = event === 0 ? 1 : transmissionWeight;
            if (Math.abs(weight - expected) > 0.002) throw Error(`Glass entry at ${degrees}°: weight ${weight}, expected ${expected}`);
            if (event === 0) {
                reflections++;
                reflectedLight += weight;
            } else {
                deviations.push(deviation);
            }
        }
        const count = samples.length / 4;
        const tolerance = 5 * Math.sqrt(reference * (1 - reference) / count);
        if (!reflections || !deviations.length || Math.abs(reflections / count - reference) > tolerance ||
            Math.abs(reflectedLight / count - reference) > tolerance + 0.002) {
            throw Error(`Glass entry at ${degrees}°: ${reflections}/${count} reflected, expected Fresnel ${reference}`);
        }
        deviations.sort((a, b) => a - b);
        const p99 = deviations[Math.ceil(0.99 * deviations.length) - 1];
        if (p99 > 0.05) throw Error(`Glass entry at ${degrees}°: Snell angular error p99 ${p99}°`);
        return `Glass entry ${degrees}°: ${reflections}/${count} reflected (Fresnel ${reference.toFixed(6)}), Snell error p99 ${p99.toFixed(5)}°.`;
    }).join('\n');
}
