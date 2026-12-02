import {readMetalReflection} from './read-metal-reflection';

// Isotropic GGX slope width, using the renderer's roughness convention.
// V is in the x-z plane. Integrating d(cosTheta) d(phi) gives solid angle.
const alpha = 0.5;
function reference(viewZ: number, viewX: number, lightZ: number, lightX: number) {
    const halfZ2 = (lightZ + viewZ) ** 2 / (2 * (1 + viewX * lightX + viewZ * lightZ));
    const d = alpha ** 2 / (Math.PI * (1 + (alpha ** 2 - 1) * halfZ2) ** 2);
    const lambda = (z: number) => (Math.sqrt(1 + alpha ** 2 * (1 - z * z) / (z * z)) - 1) / 2;
    const lambdaV = lambda(viewZ);
    // The VNDF density transformed to the reflected direction.
    const pdf = d / (4 * viewZ * (1 + lambdaV));
    const smith = 1 / (1 + lambdaV + lambda(lightZ));
    // Retain the former Schlick approximation for comparison.
    const k = (1 + alpha ** 2) ** 2 / 8;
    const schlick = (z: number) => z / (z + k * (1 - z));
    const scale = d / (4 * viewZ); // f * lightZ, for unit Fresnel
    return {pdf, smith: scale * smith, schlick: scale * schlick(viewZ) * schlick(lightZ)};
}

function directionBin(x: number, z: number) {
    return z <= 0 ? 4 : (z >= 0.5 ? 2 : 0) + (x >= 0 ? 1 : 0);
}

function integrate(viewZ: number, viewX: number) {
    const bins = [0, 0, 0, 0, 1];
    let smith = 0, schlick = 0;
    const rows = 256, columns = 512;
    const solidAngle = 2 * Math.PI / (rows * columns);
    for (let j = 0; j < rows; j++) {
        const z = (j + 0.5) / rows;
        const radius = Math.sqrt(1 - z * z);
        for (let i = 0; i < columns; i++) {
            const x = radius * Math.cos(2 * Math.PI * (i + 0.5) / columns);
            const ref = reference(viewZ, viewX, z, x);
            bins[directionBin(x, z)] += ref.pdf * solidAngle;
            bins[4] -= ref.pdf * solidAngle;
            smith += ref.smith * solidAngle;
            schlick += ref.schlick * solidAngle;
        }
    }
    return {bins, smith, schlick};
}

export function testIsotropicMetal(gl: WebGL2RenderingContext, vertex: string, drawShader: string) {
    const issues: string[] = [];
    const results = [0, 75].map(degrees => {
        const angle = degrees * Math.PI / 180;
        const viewZ = Math.cos(angle), viewX = Math.sin(angle);
        const integral = integrate(viewZ, viewX);
        const samples = readMetalReflection(gl, vertex, drawShader, viewX, viewZ, alpha, 0);
        const count = samples.length / 4;
        const bins = [0, 0, 0, 0, 0];
        let sum = 0, sum2 = 0, maxPdfError = 0;
        for (let i = 0; i < samples.length; i += 4) {
            const [x, z, pdf, numerator] = samples.subarray(i, i + 4);
            if (![x, z, pdf, numerator].every(Number.isFinite) || Math.abs(z) > 1.00001 || x * x + z * z > 1.00002) {
                throw Error(`Invalid GGX sample at ${degrees}°, index ${i / 4}`);
            }
            bins[directionBin(x, z)]++;
            if (z <= 0) {
                if (pdf !== 0 || numerator !== 0) throw Error('Below-surface reflection contributed energy');
                continue;
            }
            if (pdf <= 0 || numerator < 0) throw Error('Invalid glossy PDF or contribution');
            const expected = reference(viewZ, viewX, z, x);
            maxPdfError = Math.max(maxPdfError, Math.abs(pdf / expected.pdf - 1));
            const weight = numerator / pdf;
            const referenceWeight = expected.smith / expected.pdf;
            if (Math.abs(weight - referenceWeight) > 0.001 * referenceWeight + 1e-6) {
                throw Error(`GGX weight at ${degrees}°, sample ${i / 4}: measured ${weight}, expected ${referenceWeight}`);
            }
            sum += weight;
            sum2 += weight * weight;
        }
        const maxBinZ = Math.max(...bins.map((n, i) => {
            const p = integral.bins[i];
            return Math.abs(n - count * p) / Math.sqrt(count * p * (1 - p));
        }));
        const mean = sum / count;
        const se = Math.sqrt((sum2 / count - mean * mean) / (count - 1));
        if (maxBinZ > 5) issues.push(`${degrees}° direction histogram`);
        if (maxPdfError > 0.001) issues.push(`${degrees}° directional PDF`);
        if (Math.abs(mean - integral.smith) > 5 * se + 0.0001) issues.push(`${degrees}° weight vs correlated Smith`);
        return `${degrees}° (${count} draws): above surface ${(1 - bins[4] / count).toFixed(6)} vs ${(1 - integral.bins[4]).toFixed(6)}, max bin deviation ${maxBinZ.toFixed(2)} SE; max relative PDF error ${(100 * maxPdfError).toFixed(4)}%; mean weight ${mean.toFixed(6)} (SE ${se.toFixed(6)}), Schlick geometry integral ${integral.schlick.toFixed(6)}, correlated Smith ${integral.smith.toFixed(6)}.`;
    });
    if (issues.length) throw Error([...results, 'Failed: ' + issues.join(', ')].join('\n'));
    return results.join('\n');
}
