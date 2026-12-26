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
    let energy = 0;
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
            const outgoingZ = 2 * viewHalf * q / length - viewZ;
            if (outgoingZ <= 0) continue;
            energy += reflected * (1 + lambdaV) / (1 + lambdaV + smithLambda(outgoingZ, width));
        }
    }
    return energy;
}

export function observeClearcoat(drawShader: string) {
    // Observe the actual branch.
    const coatBranch = /else\s+if\s*\(rnd\s*<\s*cdf\[4\]\)\s*(?:\/\/[^\n]*\s*)?\{/;
    if (!coatBranch.test(drawShader)) throw Error('Could not instrument the clearcoat branch');
    return drawShader
        .replace('vec4 sampleLobe(', 'vec3 selectedFacet;\nvec4 sampleLobe(')
        .replace(coatBranch, '$& trace.hasBeenRefracted = true; selectedFacet = s.coatFacet;')
        .replace('void main()', 'void originalMain()');
}

export function testClearcoat(gl: WebGL2RenderingContext, vertex: string, drawShader: string) {
    const width = 0.1;
    const observedShader = observeClearcoat(drawShader);
    const failures: string[] = [];
    const lines = [0, 75].map(degrees => {
        const radians = degrees * Math.PI / 180;
        const viewZ = Math.cos(radians);
        const reference = coatReference(viewZ, width);
        const lambdaV = smithLambda(viewZ, width);
        const fragment = observedShader + `
            void main() {
                uvec2 pixel = uvec2(vTexcoord * 32.0);
                startSobol(pixel, uint(uSample));
                Ray ray;
                ray.normal = vec3(0.0, 0.0, 1.0);
                Trace trace = newTrace();
                Material mat = newMaterial();
                mat.albedo = vec3(0.0);
                mat.ior = 1.0;
                mat.clearcoat = 1.0;
                mat.clearcoatRoughness = sqrt(${width});
                vec3 outgoing;
                vec3 view = vec3(${Math.sin(radians).toFixed(12)}, 0.0, ${viewZ.toFixed(12)});
                vec4 s = BSDF(view, outgoing, ray, mat, trace);
                out_rgba = vec4(0.0);
                if (trace.hasBeenRefracted) {
                    bool sameFacet = distance(outgoing, reflect(-view, selectedFacet)) < 1e-5;
                    out_rgba = vec4(sameFacet ? 1.0 + selectedFacet.z : -1.0, outgoing.z, s.ra);
                }
            }`;
        const draws = readMaterialSamples(gl, vertex, fragment, 64);
        const count = draws.length / 4;
        let selected = 0, energy = 0, maxPdfError = 0, maxWeightError = 0;
        for (let i = 0; i < draws.length; i += 4) {
            if (draws[i] === 0) continue;
            if (draws[i] < 0) throw Error(`Clearcoat reflected from another facet at ${degrees}°, draw ${i / 4}`);
            selected++;
            const z = draws[i + 1], numerator = draws[i + 2], pdf = draws[i + 3];
            if (!(z > 0 && pdf > 0 && numerator >= 0 && Number.isFinite(pdf) && Number.isFinite(numerator))) {
                throw Error(`Invalid clearcoat return at ${degrees}°, draw ${i / 4}`);
            }
            const halfZ = draws[i] - 1;
            const density = width ** 2 / (Math.PI * (1 - halfZ ** 2 + (width * halfZ) ** 2) ** 2);
            // Reflection gives out.z + view.z = 2 * dot(view, half) * half.z.
            const viewHalf = Math.min(1, (z + viewZ) / (2 * halfZ));
            // The coat is only picked for light that gets out from between its bumps. The base takes the rest.
            const escapes = (1 + lambdaV) / (1 + lambdaV + smithLambda(z, width));
            const expectedPdf = escapes * fresnelReflectance(viewHalf, 1.5) * density / (4 * viewZ * (1 + lambdaV));
            maxPdfError = Math.max(maxPdfError, Math.abs(pdf / expectedPdf - 1));
            maxWeightError = Math.max(maxWeightError, Math.abs(numerator / pdf - 1));
            energy += numerator / pdf / count;
        }
        if (!selected) throw Error('No clearcoat reflections');
        const error = Math.sqrt(reference * (1 - reference) / count);
        if (maxWeightError > 0.00001) failures.push(`${degrees}° per-sample weight`);
        if (maxPdfError > 0.001) failures.push(`${degrees}° joint reflection PDF`);
        if (Math.abs(energy - reference) > 5 * error + 0.0002) failures.push(`${degrees}° energy`);
        return [
            `${degrees}°: ${selected}/${count} selected, all above the surface.`,
            `Reflected energy ${energy.toFixed(6)} (exact ${reference.toFixed(6)}, SE ${error.toFixed(6)}).`,
            `Maximum absolute weight error ${maxWeightError.toExponential(2)}, maximum relative joint PDF error ${(100 * maxPdfError).toFixed(4)}%.`,
        ].join(' ');
    });
    if (failures.length) throw Error([...lines, 'Failed: ' + failures.join(', ')].join('\n'));
    return lines.join('\n');
}
