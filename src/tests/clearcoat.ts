import {fresnelReflectance} from './dielectric-interface';
import {readMaterialSamples} from './read-material-samples';

function smithLambda(cosine: number, width: number) {
    return (Math.hypot(cosine, width * Math.sqrt(Math.max(0, 1 - cosine * cosine))) / cosine - 1) / 2;
}

// Integrate over projected GGX slopes, reweighted to the visible-normal distribution.
// q = sqrt(1 - u) removes the endpoint singularity in the inverse GGX slope CDF.
export function coatReference(viewZ: number, width: number) {
    const viewX = Math.sqrt(1 - viewZ * viewZ);
    const lambdaV = smithLambda(viewZ, width);
    let selection = 0, valid = 0, energy = 0;
    const steps = 512;
    const azimuths = Array.from({length: steps}, (_, i) => Math.cos(2 * Math.PI * (i + 0.5) / steps));
    for (let i = 0; i < steps; i++) {
        const q = (i + 0.5) / steps;
        const radial = width * Math.sqrt(1 - q * q);
        const length = Math.hypot(q, radial);
        for (const cosPhi of azimuths) {
            const projected = viewZ * q + viewX * radial * cosPhi;
            if (projected <= 0) continue;
            const viewHalf = Math.min(1, projected / length);
            const mass = 2 * projected / ((1 + lambdaV) * viewZ * steps ** 2);
            const reflected = mass * fresnelReflectance(viewHalf, 1.5);
            selection += reflected;
            const outgoingZ = 2 * viewHalf * q / length - viewZ;
            if (outgoingZ <= 0) continue;
            valid += reflected;
            energy += reflected * (1 + lambdaV) / (1 + lambdaV + smithLambda(outgoingZ, width));
        }
    }
    return {selection, meanWeight: energy / valid, energy};
}

export function observeClearcoat(drawShader: string) {
    // Observe the actual branch, including draws rejected below the surface.
    const coatBranch = /else\s+if\s*\(rnd\s*<\s*cdf\[4\]\)\s*(?:\/\/[^\n]*\s*)?\{/;
    if (!coatBranch.test(drawShader)) throw Error('Could not instrument the clearcoat branch');
    return drawShader
        .replace('vec4 BSDF(', 'vec3 selectedFacet;\nvec4 BSDF(')
        .replace(coatBranch, '$& trace.hasBeenRefracted = true; selectedFacet = h_clearcoat;')
        .replace('void main()', 'void originalMain()');
}

export function testClearcoat(gl: WebGL2RenderingContext, vertex: string, drawShader: string) {
    const width = 0.1; // newMaterial's default clearcoat roughness
    const observedShader = observeClearcoat(drawShader);
    const failures: string[] = [];
    const lines = [0, 75].map(degrees => {
        const radians = degrees * Math.PI / 180;
        const viewZ = Math.cos(radians);
        const ref = coatReference(viewZ, width);
        const lambdaV = smithLambda(viewZ, width);
        const fragment = observedShader + `
            void main() {
                uvec2 pixel = uvec2(vTexcoord * 32.0);
                uint seed = 18727u + uint(uSample) * 1024u + 32u * pixel.y + pixel.x;
                Ray ray;
                ray.normal = vec3(0.0, 0.0, 1.0);
                Trace trace = Trace(false, false, 1.0);
                Material mat = newMaterial();
                mat.albedo = vec3(0.0);
                mat.ior = 1.0;
                mat.clearcoat = 1.0;
                mat.clearcoatRoughness = ${width};
                vec3 outgoing;
                vec3 view = vec3(${Math.sin(radians).toFixed(12)}, 0.0, ${viewZ.toFixed(12)});
                vec4 s = BSDF(view, outgoing, ray, mat, trace, seed);
                out_rgba = vec4(0.0);
                if (trace.hasBeenRefracted) {
                    bool sameFacet = distance(outgoing, reflect(-view, selectedFacet)) < 1e-5;
                    out_rgba = vec4(sameFacet ? 1.0 + selectedFacet.z : -1.0, outgoing.z, s.ra);
                }
            }`;
        const draws = readMaterialSamples(gl, vertex, fragment, 64);
        const count = draws.length / 4;
        let selected = 0, valid = 0, sum = 0, sumSquared = 0, maxPdfError = 0, maxWeightError = 0;
        for (let i = 0; i < draws.length; i += 4) {
            if (draws[i] === 0) continue;
            if (draws[i] < 0) throw Error(`Clearcoat reflected from another facet at ${degrees}°, draw ${i / 4}`);
            selected++;
            const z = draws[i + 1], numerator = draws[i + 2], pdf = draws[i + 3];
            if (z <= 0 && numerator === 0 && pdf === 0) continue;
            if (!(z > 0 && pdf > 0 && numerator >= 0 && Number.isFinite(pdf) && Number.isFinite(numerator))) {
                throw Error(`Invalid clearcoat return at ${degrees}°, draw ${i / 4}`);
            }
            const halfZ = draws[i] - 1;
            const density = width ** 2 / (Math.PI * (1 - halfZ ** 2 + (width * halfZ) ** 2) ** 2);
            // Reflection gives out.z + view.z = 2 * dot(view, half) * half.z.
            const viewHalf = Math.min(1, (z + viewZ) / (2 * halfZ));
            const expectedPdf = fresnelReflectance(viewHalf, 1.5) * density / (4 * viewZ * (1 + lambdaV));
            maxPdfError = Math.max(maxPdfError, Math.abs(pdf / expectedPdf - 1));
            valid++;
            const weight = numerator / pdf;
            const expectedWeight = (1 + lambdaV) / (1 + lambdaV + smithLambda(z, width));
            maxWeightError = Math.max(maxWeightError, Math.abs(weight - expectedWeight));
            sum += weight;
            sumSquared += weight * weight;
        }
        if (!valid) throw Error('No valid clearcoat reflections');
        const frequency = selected / count, mean = sum / valid, energy = sum / count;
        const selectionError = Math.sqrt(ref.selection * (1 - ref.selection) / count);
        const weightError = Math.sqrt(Math.max(0, sumSquared / valid - mean ** 2) / valid);
        const energyError = Math.sqrt(Math.max(0, sumSquared / count - energy ** 2) / count);
        if (maxWeightError > 0.00001) failures.push(`${degrees}° per-sample weight`);
        if (maxPdfError > 0.001) failures.push(`${degrees}° joint reflection PDF`);
        if (Math.abs(frequency - ref.selection) > 5 * selectionError) failures.push(`${degrees}° selection`);
        if (Math.abs(mean - ref.meanWeight) > 5 * weightError + 0.0002) failures.push(`${degrees}° weight`);
        if (Math.abs(energy - ref.energy) > 5 * energyError + 0.0002) failures.push(`${degrees}° energy`);
        return [
            `${degrees}°: ${selected}/${count} selected, ${valid} above surface.`,
            `Selection ${frequency.toFixed(6)} (exact ${ref.selection.toFixed(6)}).`,
            `Mean valid weight ${mean.toFixed(6)} (exact ${ref.meanWeight.toFixed(6)}, SE ${weightError.toFixed(6)}).`,
            `Reflected energy ${energy.toFixed(6)} (exact ${ref.energy.toFixed(6)}, SE ${energyError.toFixed(6)}).`,
            `Maximum absolute weight error ${maxWeightError.toExponential(2)}, maximum relative joint PDF error ${(100 * maxPdfError).toFixed(4)}%.`,
        ].join(' ');
    });
    if (failures.length) throw Error([...lines, 'Failed: ' + failures.join(', ')].join('\n'));
    return lines.join('\n');
}
