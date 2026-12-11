import bsdf from '../glsl/render/bsdf.glsl';
import {assembleShader} from '../ts/shaders';
import {fresnelReflectance} from './dielectric-interface';
import {readMaterialSamples} from './read-material-samples';

const maxDistance = 4;
const referenceCount = 262144;

// Continuous free flights in an infinite plane slab. For isotropic scattering,
// only depth and the new direction's z component affect the next boundary.
function referenceExit(sigma: number, thickness: number) {
    if (sigma === 0) return 1;
    let state = 91357, exits = 0;
    const uniform = () => {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        return ((state >>> 0) + 0.5) / 4294967296;
    };
    for (let i = 0; i < referenceCount; i++) {
        let depth = 0, direction = 1, remaining = maxDistance;
        while (remaining > 0) {
            const boundary = direction > 0 ? (thickness - depth) / direction : -depth / direction;
            const flight = -Math.log(uniform()) / sigma;
            if (boundary <= Math.min(flight, remaining)) {
                exits++;
                break;
            }
            if (flight >= remaining) break;
            remaining -= flight;
            depth += direction * flight;
            direction = 2 * uniform() - 1;
        }
    }
    return exits / referenceCount;
}

interface SlabOptions {
    absorption?: number;
    rgbAbsorption?: readonly [number, number, number];
    tint?: string;
    ior?: number;
    countInteriorQueries?: boolean;
    /** GLSL travel budget for countInteriorQueries. */
    queryTravel?: string;
}

function slabFragment(sigma: number, thickness: number, options: SlabOptions = {}) {
    const {absorption = 0, rgbAbsorption, tint = 'vec3(1)', ior = 1, countInteriorQueries = false, queryTravel = '2.0 * SSS_STEP'} = options;
    // Count actual branch decisions without consuming random numbers or assigning an outgoing
    // direction when the production walk runs out of distance.
    const probes: [RegExp, string][] = [
        [/else\s+if\s*\(rnd\s*<\s*cdf\[2\]\)\s*(?:\/\/[^\n]*\s*)?\{/, ' entered = true;'],
        [/vec3\s+scatterDirLocal\s*=\s*sampleHenyeyGreenstein\([^;]+;/, ' scattered = true;'],
        [/rayOutgoing\s*=\s*exitDirection\s*;/, `
            returned = true;
            float outwardZ = r.point.z >= -EPSILON ? 1.0 :
                             (r.point.z <= -slabDepth + EPSILON ? -1.0 : 0.0);
            boundaryReached = outwardZ != 0.0;
            outward = outwardZ * rayOutgoing.z > 0.0;
        `],
    ];
    if (ior !== 1) probes.push([/float rnd = surfaceSample\(LOBE_SELECTION, 2u\);/, ' entryProbability = subsurfaceW;']);
    if (rgbAbsorption) {
        // Measure segment lengths from their endpoints, independently of the transport accumulator.
        probes.push([/Ray r = rayMarchStep\([^;]+;/, ' walkedLength += distance(currentPos, r.point);']);
    }
    let observed = bsdf;
    for (const [pattern, statement] of probes) {
        if (!pattern.test(observed)) throw Error('Subsurface event probe did not match the shader');
        observed = observed.replace(pattern, '$&' + statement);
    }
    const map = `
        int slabQueries = 0;
        SDF map(vec3 p) {
            ${countInteriorQueries ? 'slabQueries++;' : ''}
            return SDF(max(p.z, -slabDepth - p.z), vec3(0.0));
        }`;
    return assembleShader(`
        in vec2 vTexcoord;
        layout(location = 0) out vec4 out_rgba;
        const float slabDepth = ${thickness.toFixed(6)};
        float entryProbability = 0.0;
        float walkedLength = 0.0;
        bool entered = false, scattered = false, returned = false, boundaryReached = false, outward = false;
        #include <random>
        #include <vectors>
        #include <materials>
        #include <surfaceMaterial>
        vec3 environment(vec3 direction) { return vec3(1.0); }
        #include <pathTrace>
        void main() {
            uvec2 pixel = uvec2(vTexcoord * 32.0);
            startSobol(pixel, uint(uSample));
            Ray ray = newRay();
            ray.point = vec3(0);
            ray.normal = vec3(0, 0, 1);
            Trace trace = Trace(false, false, 1.0);
            Material mat = newMaterial();
            mat.ior = ${ior.toFixed(6)};
            mat.albedo = vec3(0);
            mat.roughness = 0.0;
            mat.subsurface = 1.0;
            mat.subsurfaceColor = ${tint};
            ${rgbAbsorption ? `mat.subsurfaceAbsorption = vec3(${rgbAbsorption.join(', ')});` : ''}
            mat.scatterCoefficient = ${sigma.toFixed(2)};
            mat.absorptionCoefficient = ${absorption.toFixed(6)};
            mat.subsurfaceThickness = ${countInteriorQueries ? queryTravel : maxDistance.toFixed(1)};
            vec3 outgoing;
            vec4 s = BSDF(vec3(0, 0, 1), outgoing, ray, mat, trace);
            ${countInteriorQueries ? 'out_rgba = vec4(float(slabQueries), float(entered), s.r, s.a); return;' : ''}
            ${rgbAbsorption ? 'out_rgba = vec4(s.a > 0.0 ? s.rgb / s.a : s.rgb, returned ? walkedLength : -1.0); return;' : ''}
            float event = !entered ? -1.0 : (!returned ? 0.0 : (!boundaryReached ? 1.0 : (outward ? 3.0 : 2.0)));
            if (outward && ray.point.z <= -slabDepth + EPSILON && distance(outgoing, vec3(0, 0, -1)) < 1e-6) event = 4.0;
            ${ior !== 1 ? `
                // Surface reflection, far exit, near exit, or travel limit.
                float face = -1.0;
                if (!entered && s.a > 0.0 && outgoing.z > 0.0) face = 0.0;
                if (outward && ray.point.z <= -slabDepth + EPSILON) face = 1.0;
                if (outward && ray.point.z >= -EPSILON) face = 2.0;
                if (entered && !returned && all(equal(s, vec4(0)))) face = 3.0;
                out_rgba = vec4(face, s.r, s.a, entryProbability);`
                : `out_rgba = ${absorption > 0 ? 's' : 'vec4(event, float(scattered), s.r, s.a)'};`}
        }`, {modules: {map, bsdf: observed}});
}

export function testSubsurfaceSlab(gl: WebGL2RenderingContext, vertex: string) {
    const failures: string[] = [];
    // The thinner slab ends halfway through a nominal march step.
    const cases = [{sigma: 0, thickness: 1}, {sigma: 0.5, thickness: 1}, {sigma: 0.5, thickness: 0.35}];
    const results = cases.map(({sigma, thickness}) => {
        const label = `σ=${sigma}, thickness=${thickness}`;
        const samples = readMaterialSamples(gl, vertex, slabFragment(sigma, thickness), 64);
        const count = samples.length / 4;
        let entered = 0, scattered = 0, boundary = 0, outward = 0, direct = 0, straightThrough = 0, premature = 0;
        let sum = 0, maxWeightError = 0;
        for (let i = 0; i < samples.length; i += 4) {
            const event = samples[i];
            if (event === -1) continue;
            entered++;
            scattered += samples[i + 1];
            if (event === 0 && (samples[i + 2] !== 0 || samples[i + 3] !== 0)) {
                throw Error(`${label}: unfinished path contributed light`);
            }
            if (event === 1) premature++;
            if (event < 2) continue;
            boundary++;
            if (event >= 3) outward++;
            if (event === 4 && samples[i + 1] === 0) straightThrough++;
            if (samples[i + 1] === 0) direct++;
            const weight = samples[i + 2] / samples[i + 3];
            if (!(weight >= 0 && Number.isFinite(weight))) throw Error('Invalid subsurface boundary weight');
            sum += weight;
            maxWeightError = Math.max(maxWeightError, Math.abs(weight - 1));
        }
        const scatterRef = -Math.expm1(-sigma * thickness);
        const exitRef = referenceExit(sigma, thickness);
        const within = (actual: number, expected: number, simulated = false) =>
            Math.abs(actual / entered - expected) <= 5 * Math.sqrt(expected * (1 - expected) *
                (1 / entered + (simulated ? 1 / referenceCount : 0))) + 0.0005;
        if (entered !== count) failures.push(`${label} lobe selection`);
        if (straightThrough !== direct || (sigma === 0 && straightThrough !== count)) failures.push(`${label} far-face direction`);
        if (!within(scattered, scatterRef)) failures.push(`${label} first scatter`);
        if (!within(direct, 1 - scatterRef)) failures.push(`${label} direct boundary crossing`);
        if (premature || !within(boundary, exitRef, true)) failures.push(`${label} boundary`);
        if (!within(outward, exitRef, true)) failures.push(`${label} outward exit`);
        if (!boundary || maxWeightError > 0.001) failures.push(`${label} weight`);
        return `${label}: ${entered}/${count} entered; ${scattered} scattered (ref ${scatterRef.toFixed(6)}); ${direct} direct boundary crossings (${straightThrough} straight through far face); ${boundary} boundary returns, ${outward} outward (finite-distance exit ref ${exitRef.toFixed(6)}); ${premature} premature returns; mean boundary weight ${(sum / boundary).toFixed(6)}, max error ${maxWeightError.toFixed(6)} (ref 1).`;
    });
    // Two straight interior steps visit three distinct points and exhaust the travel budget.
    const work = readMaterialSamples(gl, vertex, slabFragment(0, 2 * maxDistance, {countInteriorQueries: true}));
    for (let i = 0; i < work.length; i += 4) {
        if (work[i] !== 3 || work[i + 1] !== 1 || work[i + 2] !== 0 || work[i + 3] !== 0) {
            throw Error(`Expected three scene evaluations and a capped path, received ${work.subarray(i, i + 4)}`);
        }
    }
    results.push('Two interior steps used three scene evaluations per path.');
    // A travel budget far beyond the step cap ends after SSS_MAX_STEPS steps instead of stalling the GPU.
    const capped = readMaterialSamples(gl, vertex, slabFragment(0, 1e6, {countInteriorQueries: true, queryTravel: '1e6'}));
    for (let i = 0; i < capped.length; i += 4) {
        if (capped[i] !== 257 || capped[i + 1] !== 1 || capped[i + 2] !== 0 || capped[i + 3] !== 0) {
            throw Error(`Expected the walk to stop after 256 steps, received ${capped.subarray(i, i + 4)}`);
        }
    }
    results.push('A 1e6-unit travel budget stopped at the 256-step cap.');
    // Ballistic RGB throughput can be checked directly against physical slab thickness.
    const absorption = 0.7;
    for (const thickness of [0.35, 1]) {
        const samples = readMaterialSamples(gl, vertex, slabFragment(0, thickness, {absorption, tint: 'vec3(0.8, 0.5, 0.2)'}));
        const expected = [0.8, 0.5, 0.2].map(tint => tint * Math.exp(-absorption * thickness));
        for (let i = 0; i < samples.length; i += 4) {
            const pdf = samples[i + 3];
            // Allow for the surface-origin nudge in the measured interior distance.
            if (!(pdf > 0 && expected.every((v, c) => Math.abs(samples[i + c] / pdf - v) < 0.0002))) {
                throw Error(`Tinted slab ${thickness}: unexpected throughput at path ${i / 4}`);
            }
        }
        results.push(`Tinted slab ${thickness}: RGB ${expected.map((_, c) => (samples[c] / samples[3]).toFixed(6)).join(', ')}, expected ${expected.map(v => v.toFixed(6)).join(', ')}.`);
    }
    // The same warm medium at two depths, then with deflections in the thicker slab.
    const rgbAbsorption = [0, 0.6, 2] as const;
    const grayAbsorption = 0.1;
    for (const [thickness, scatter] of [[0.35, 0], [1, 0], [1, 1]]) {
        const fragment = slabFragment(scatter, thickness, {absorption: grayAbsorption, rgbAbsorption});
        const samples = readMaterialSamples(gl, vertex, fragment);
        let longerPaths = 0, exits = 0, maxError = 0;
        for (let i = 0; i < samples.length; i += 4) {
            const distance = samples[i + 3];
            if (distance === -1 && scatter > 0) {
                if (samples[i] !== 0 || samples[i + 1] !== 0 || samples[i + 2] !== 0) throw Error('Capped walk returned light');
                continue;
            }
            if (!(distance > 0 && distance <= maxDistance + 1e-5)) throw Error('Invalid subsurface walk distance');
            if (scatter === 0 && Math.abs(distance - thickness) > 0.00021) throw Error('Unexpected ballistic slab distance');
            exits++;
            if (distance > thickness + 0.05) longerPaths++;
            for (let c = 0; c < 3; c++) {
                const expected = Math.exp(-(grayAbsorption + rgbAbsorption[c]) * distance);
                maxError = Math.max(maxError, Math.abs(samples[i + c] - expected));
            }
        }
        if (!exits || !(maxError < 2e-6) || (scatter > 0 && !longerPaths)) {
            throw Error(`RGB absorption at depth ${thickness}, scatter ${scatter}: ${longerPaths} longer walks, max error ${maxError}`);
        }
        const detail = scatter > 0 ? `${longerPaths} longer walks` : `RGB ${samples.slice(0, 3).join(', ')}`;
        results.push(`RGB absorption at depth ${thickness}, scatter ${scatter}: ${detail}, ${exits} exits, max error ${maxError.toExponential(2)}.`);
    }
    if (failures.length) throw Error([...results, 'Failed: ' + failures.join(', ')].join('\n'));
    return results.join('\n');
}

export function testDielectricSubsurfaceSlab(gl: WebGL2RenderingContext, vertex: string) {
    const ior = 1.5, thickness = 1;
    const r = fresnelReflectance(1, ior);
    const t = 1 - r;
    // On entry, successive full crossings encounter far, near, far, near.
    let far = 0, near = 0, remaining = 1;
    for (let crossing = 1; crossing <= Math.floor(maxDistance / thickness); crossing++) {
        if (crossing % 2) far += remaining * t;
        else near += remaining * t;
        remaining *= r;
    }
    const reference = [r, t * far, t * near, t * remaining];
    const labels = ['first surface', 'far face', 'near face after entry', 'travel limit'];
    const counts = [0, 0, 0, 0], energy = [0, 0, 0, 0], squares = [0, 0, 0, 0];
    const samples = readMaterialSamples(gl, vertex, slabFragment(0, thickness, {ior}), 64);
    const count = samples.length / 4;
    let entrySum = 0, totalSquares = 0;
    for (let i = 0; i < samples.length; i += 4) {
        const [face, numerator, pdf, entry] = samples.subarray(i, i + 4);
        if (!Number.isInteger(face) || face < 0 || face >= counts.length || !(entry > 0 && entry < 1)) {
            throw Error(`Invalid slab outcome at path ${i / 4}`);
        }
        const weight = face === 3 ? 0 : numerator / pdf;
        if (!(weight >= 0 && Number.isFinite(weight))) throw Error(`Invalid slab weight at path ${i / 4}`);
        counts[face]++;
        energy[face] += weight;
        squares[face] += weight * weight;
        entrySum += entry;
        totalSquares += weight * weight;
    }
    const entry = entrySum / count;
    const expectedCounts = [1 - entry, entry * far, entry * near, entry * remaining];
    const total = energy.reduce((sum, value) => sum + value, 0) / count;
    const se = (sumSquares: number, mean: number) => Math.sqrt(Math.max(0, sumSquares / count - mean ** 2) / (count - 1));
    const failures: string[] = [], lines = labels.map((label, index) => {
        const p = expectedCounts[index];
        const mean = energy[index] / count;
        const expectedEnergy = index === 3 ? 0 : reference[index];
        if (Math.abs(counts[index] - count * p) > 5 * Math.sqrt(count * p * (1 - p)) + 1) failures.push(label + ' frequency');
        if (Math.abs(mean - expectedEnergy) > 5 * se(squares[index], mean) + 1 / count) failures.push(label + ' energy');
        return `${label}: ${counts[index]}/${count}; mean event weight ${counts[index] ? (energy[index] / counts[index]).toFixed(7) : 'n/a'}; energy per incident path ${mean.toFixed(7)} (reference ${expectedEnergy.toFixed(7)}).`;
    });
    const totalRef = 1 - reference[3];
    if (Math.abs(total - totalRef) > 5 * se(totalSquares, total) + 1 / count) failures.push('total energy');
    lines.push(`Entry proposal ${entry.toFixed(7)} vs physical ${t.toFixed(7)}; conditional far/near/capped references ${[far, near, remaining].map(v => v.toFixed(8)).join(', ')}. Total light ${total.toFixed(7)} vs ${totalRef.toFixed(7)} (SE ${se(totalSquares, total).toFixed(7)}).`);
    if (failures.length) throw Error([...lines, 'Failed: ' + failures.join(', ')].join('\n'));
    return lines.join('\n');
}
