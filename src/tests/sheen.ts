import {readMaterialSamples} from './read-material-samples';

const sheenRoughness = 0.25;
const sheenWidth = 0.00001 + sheenRoughness * (0.2 - 0.00001);
const diffuseControl = 0.25;

function sheenReference(viewZ: number, lightZ: number, viewHalf: number, halfZ: number, width = sheenWidth) {
    const width2 = width * width;
    const density = width2 / (Math.PI * (1 - halfZ ** 2 + width2 * halfZ ** 2) ** 2);
    const k = (1 + width2) ** 2 / 8;
    const mask = (z: number) => z / (z + k * (1 - z));
    // Keep the existing shader's BRDF factors, evaluated on the actual direction pair.
    const brdf = (1 - viewHalf) * density * mask(viewZ) * mask(lightZ);
    return {density, brdf, disney: (1 - viewHalf) ** 5};
}

export function integrateSheen(viewZ: number, viewX: number, width = sheenWidth) {
    const steps = 1024;
    const azimuths = Array.from({length: steps}, (_, i) => Math.cos(2 * Math.PI * (i + 0.5) / steps));
    let energy = 0, disney = 0, belowSurface = 0;
    const g1 = 2 * viewZ / (viewZ + Math.hypot(viewZ, width * viewX));
    for (let row = 0; row < steps; row++) {
        const z = (row + 0.5) / steps;
        const radial = Math.sqrt(1 - z * z);
        const slope = width * radial;
        const facetLength = Math.hypot(z, slope);
        for (const cosPhi of azimuths) {
            const viewDotHalf = Math.sqrt((1 + viewZ * z + viewX * radial * cosPhi) / 2);
            const ref = sheenReference(viewZ, z, viewDotHalf, (viewZ + z) / (2 * viewDotHalf), width);
            energy += ref.brdf * z;
            disney += ref.disney * z;

            // Integrate over visible GGX facets. Parameterizing the
            // projected-NDF slope radius as width * sqrt(1-z²)/z cancels its singularity.
            const projected = viewZ * z + viewX * slope * cosPhi;
            if (projected <= 0) continue;
            const viewHalf = Math.min(1, projected / facetLength);
            const facetMass = 2 * projected * g1 / viewZ;
            // reflect(-view, facet).z = 2 * dot(view, facet) * facet.z - view.z
            if (2 * viewHalf * (z / facetLength) <= viewZ) belowSurface += facetMass;
        }
    }
    const solidAngle = 2 * Math.PI / steps ** 2;
    return {energy: energy * solidAngle, disney: disney * solidAngle, belowSurface: belowSurface / steps ** 2};
}

export function testSheen(gl: WebGL2RenderingContext, vertex: string, drawShader: string) {
    const branch = /else\s+if\s*\(rnd\s*<\s*cdf\[1\]\)\s*(?:\/\/[^\n]*\s*)?\{/;
    if (!branch.test(drawShader)) throw Error('Could not instrument the sheen branch');
    const observed = drawShader.replace(branch, '$& trace.hasBeenRefracted = true;')
        .replace('void main()', 'void originalMain()');
    const lines: string[] = [], failures: string[] = [];
    for (const degrees of [0, 75]) {
        const angle = degrees * Math.PI / 180;
        const viewX = Math.sin(angle), viewZ = Math.cos(angle);
        const ref = integrateSheen(viewZ, viewX);
        const g1 = 2 * viewZ / (viewZ + Math.hypot(viewZ, sheenWidth * viewX));
        const batches = 64;
        for (const albedo of [0, diffuseControl]) {
            const fragment = observed + `
                void main() {
                    uvec2 pixel = uvec2(vTexcoord * 32.0);
                    startSobol(pixel, uint(uSample % ${batches}));
                    Ray ray;
                    ray.normal = vec3(0.0, 0.0, 1.0);
                    Trace trace = newTrace();
                    Material mat = newMaterial();
                    mat.ior = 1.0;
                    mat.albedo = vec3(${albedo.toFixed(6)});
                    mat.roughness = sqrt(0.6);
                    mat.sheen = 1.0;
                    mat.sheenColor = vec3(1.0);
                    mat.sheenRoughness = ${sheenRoughness};
                    vec3 outgoing;
                    vec4 s = BSDF(vec3(${viewX.toFixed(12)}, 0.0, ${viewZ.toFixed(12)}), outgoing, ray, mat, trace);
                    vec4 record = uSample < ${batches} ? vec4(outgoing.x, outgoing.z, s.r, s.a) : vec4(outgoing, s.a);
                    out_rgba = trace.hasBeenRefracted ? record : vec4(0, 0, 0, -1);
                }`;
            // For isolated sheen, replay the seeds in the same program to read all three
            // direction components at full precision for the narrow GGX peak.
            const isolated = albedo === 0;
            const records = readMaterialSamples(gl, vertex, fragment, isolated ? 2 * batches : batches);
            const draws = isolated ? records.subarray(0, records.length / 2) : records;
            const directions = isolated ? records.subarray(draws.length) : null;
            const count = draws.length / 4;
            let selected = 0, rejected = 0, sum = 0, sumSquared = 0, largest = 0, maxWeightError = 0, maxPdfError = 0;
            for (let i = 0; i < draws.length; i += 4) {
                const x = draws[i], z = draws[i + 1], numerator = draws[i + 2], pdf = draws[i + 3];
                if (pdf === -1) continue;
                selected++;
                // The visible facet may reflect below the surface. Count the selection and
                // its zero contribution in the unconditioned hemispherical integral.
                if (pdf === 0 && numerator === 0 && z <= 0 && Number.isFinite(z)) {
                    rejected++;
                    continue;
                }
                if (!(z > 0 && pdf > 0 && numerator >= 0 && Number.isFinite(numerator) && Number.isFinite(pdf))) {
                    throw Error(`Invalid sheen sample at ${degrees}°, draw ${i / 4}`);
                }
                const weight = numerator / pdf;
                sum += weight;
                sumSquared += weight ** 2;
                largest = Math.max(largest, weight);
                if (directions) {
                    if (directions[i] !== x || directions[i + 2] !== z || directions[i + 3] !== pdf) {
                        throw Error(`Sheen replay mismatch at ${degrees}°, draw ${i / 4}`);
                    }
                    const y = directions[i + 1];
                    const length = Math.hypot(x, y, z);
                    const hx = viewX + x / length, hy = y / length, hz = viewZ + z / length;
                    const halfLength = Math.hypot(hx, hy, hz);
                    const viewHalf = (viewX * hx + viewZ * hz) / halfLength;
                    const value = sheenReference(viewZ, z / length, viewHalf, hz / halfLength);
                    const expectedPdf = value.density * g1 / (4 * viewZ);
                    const expectedWeight = value.brdf * z / length / expectedPdf;
                    maxWeightError = Math.max(maxWeightError, Math.abs(weight - expectedWeight));
                    maxPdfError = Math.max(maxPdfError, Math.abs(pdf / expectedPdf - 1));
                }
            }
            const rejectionSE = Math.sqrt(selected * ref.belowSurface * (1 - ref.belowSurface));
            if (Math.abs(rejected - selected * ref.belowSurface) > 5 * rejectionSE + 1) failures.push(`${degrees}° below-surface frequency`);
            const share = 4 * viewZ ** 2 * (1 - viewZ) + 0.4 * sheenWidth;
            const probability = albedo === 0 ? 1 : share / (diffuseControl + share);
            const frequency = selected / count;
            const se = Math.sqrt(probability * (1 - probability) / count);
            // At normal incidence a near-axial facet can round to exactly unit cosine.
            if (Math.abs(frequency - probability) > 5 * se + 0.0001) failures.push(`${degrees}°, albedo ${albedo}: selection`);
            if (albedo > 0) {
                // A sheen path that was unlikely to be picked must not carry far more light than the rest: that's a bright dot.
                if (!(largest <= 15)) failures.push(`${degrees}° brightest path`);
                lines.push(`Diffuse control: ${selected}/${count} selected, frequency ${frequency.toFixed(6)}, expected ${probability.toFixed(6)}, brightest path ${largest.toFixed(2)}.`);
                continue;
            }
            const energy = sum / count, mean = sum / selected;
            const energySE = Math.sqrt((sumSquared / count - energy ** 2) / (count - 1));
            if (!(maxPdfError <= 0.001)) failures.push(`${degrees}° sheen PDF`);
            if (!(maxWeightError <= 0.001)) failures.push(`${degrees}° directional weights`);
            if (Math.abs(energy - ref.energy) > 5 * energySE + 0.0001) failures.push(`${degrees}° energy`);
            lines.push(`${degrees}° isolated: ${selected}/${count} selected, ${rejected} below surface; mean weight ${mean.toFixed(6)}, energy ${energy.toFixed(6)} (SE ${energySE.toFixed(6)}); direction-pair reference ${ref.energy.toFixed(6)}, Disney 2012 ${ref.disney.toFixed(6)}; maximum absolute weight error ${maxWeightError.toFixed(5)}, relative PDF error ${maxPdfError.toExponential(2)}.`);
        }
    }
    if (failures.length) throw Error([...lines, 'Failed: ' + failures.join(', ')].join('\n'));
    return lines.join('\n');
}
