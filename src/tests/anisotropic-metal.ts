import {readMetalReflection} from './read-metal-reflection';

// V lies in the XZ plane. Reflection across that plane leaves the reference
// symmetric, so x and z from the float readback suffice to recover all terms.
function reference(vx: number, vz: number, x: number, z: number, ax: number, ay: number) {
    const y2 = Math.max(0, 1 - x * x - z * z);
    const halfLength2 = 2 * (1 + vx * x + vz * z);
    const ellipsoid = (((vx + x) / ax) ** 2 + y2 / (ay * ay) + (vz + z) ** 2) / halfLength2;
    const d = 1 / (Math.PI * ax * ay * ellipsoid ** 2);
    const lambdaV = (Math.sqrt(1 + (ax * vx / vz) ** 2) - 1) / 2;
    const lambdaL = (Math.sqrt(1 + ((ax * x) ** 2 + ay * ay * y2) / (z * z)) - 1) / 2;
    const scale = d / (4 * vz);
    const pdf = scale / (1 + lambdaV);
    const numerator = scale / (1 + lambdaV + lambdaL);
    return {pdf, numerator};
}

// Two elevation bands, split by dominant roughness axis and forward/backward azimuth.
function bin(x: number, z: number) {
    if (z <= 0) return 8;
    const nearXAxis = 2 * x * x >= 1 - z * z;
    return (z >= 0.5 ? 4 : 0) + (nearXAxis ? 2 : 0) + (x > 0 ? 1 : 0);
}

function integrate(vx: number, vz: number, ax: number, ay: number) {
    const bins = new Float64Array(9);
    const rows = 256, columns = 512;
    const area = 2 * Math.PI / (rows * columns);
    let mean = 0;
    for (let j = 0; j < rows; j++) {
        const z = (j + 0.5) / rows;
        const radius = Math.sqrt(1 - z * z);
        for (let i = 0; i < columns; i++) {
            const x = radius * Math.cos(2 * Math.PI * (i + 0.5) / columns);
            const sample = reference(vx, vz, x, z, ax, ay);
            bins[bin(x, z)] += sample.pdf * area;
            mean += sample.numerator * area;
        }
    }
    bins[8] = 1 - bins.reduce((a, b) => a + b, 0);
    return {bins, mean};
}

export function testAnisotropicMetal(gl: WebGL2RenderingContext, vertex: string, drawShader: string) {
    const lines: string[] = [], failures: string[] = [];
    // Rotate the material axes under a fixed view by switching anisotropy sign.
    // A squared roughness of 0.5 and |anisotropy| 0.5 map to slope widths 0.75 and 0.50.
    for (const degrees of [0, 75]) {
        const vx = Math.sin(degrees * Math.PI / 180), vz = Math.cos(degrees * Math.PI / 180);
        for (const anisotropy of [0.5, -0.5]) {
            const wideX = anisotropy > 0;
            const ax = wideX ? 0.75 : 0.50, ay = wideX ? 0.50 : 0.75;
            const label = `${degrees}°, ${wideX ? 'wide' : 'narrow'} X`;
            const expected = integrate(vx, vz, ax, ay);
            const draws = readMetalReflection(gl, vertex, drawShader, vx, vz, 0.5, anisotropy);
            const count = draws.length / 4;
            const bins = new Uint32Array(9);
            let sum = 0, sum2 = 0, maxPdfError = 0, maxWeightError = 0, maxNumeratorError = 0;
            for (let i = 0; i < draws.length; i += 4) {
                const [x, z, pdf, numerator] = draws.subarray(i, i + 4);
                if (![x, z, pdf, numerator].every(Number.isFinite) || x * x + z * z > 1.00002) {
                    throw Error(`${label}: invalid sample ${i / 4}`);
                }
                bins[bin(x, z)]++;
                if (z <= 0) {
                    if (pdf !== 0 || numerator !== 0) throw Error(`${label}: invalid below-surface contribution`);
                    continue;
                }
                if (pdf <= 0 || numerator < 0) throw Error(`${label}: invalid density or contribution`);
                const ref = reference(vx, vz, x, z, ax, ay);
                const weight = numerator / pdf;
                maxPdfError = Math.max(maxPdfError, Math.abs(pdf / ref.pdf - 1));
                maxNumeratorError = Math.max(maxNumeratorError, Math.abs(numerator / ref.numerator - 1));
                maxWeightError = Math.max(maxWeightError, Math.abs(weight - ref.numerator / ref.pdf));
                sum += weight;
                sum2 += weight * weight;
            }
            const mean = sum / count;
            const se = Math.sqrt((sum2 / count - mean * mean) / (count - 1));
            const maxBinZ = Math.max(...expected.bins.map((p, i) =>
                Math.abs(bins[i] - count * p) / Math.sqrt(count * p * (1 - p))));
            if (maxBinZ > 5) failures.push(label + ' directions');
            if (maxPdfError > 0.001) failures.push(label + ' PDF');
            if (maxNumeratorError > 0.002) failures.push(label + ' BRDF × cosine');
            if (maxWeightError > 0.001 || Math.abs(mean - expected.mean) > 5 * se + 0.0001) failures.push(label + ' weight');
            lines.push(`${label}, ${count} samples: above surface ${(1 - bins[8] / count).toFixed(6)} vs ${(1 - expected.bins[8]).toFixed(6)}, max bin deviation ${maxBinZ.toFixed(2)} SE; max relative PDF error ${(100 * maxPdfError).toFixed(5)}%, BRDF × cosine error ${(100 * maxNumeratorError).toFixed(2)}%; mean weight ${mean.toFixed(6)} (SE ${se.toFixed(6)}), reference ${expected.mean.toFixed(6)}.`);
        }
    }
    if (failures.length) throw Error([...lines, 'Failed: ' + failures.join(', ')].join('\n'));
    return lines.join('\n');
}
