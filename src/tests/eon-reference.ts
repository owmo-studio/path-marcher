// Numerically integrate Fujii single scattering. Its azimuthal integral splits
// at cos(phi) = 0; only the positive half uses 1/max(viewZ, lightZ).
// This avoids relying on the shader's closed-form angular integral.
export function singleScatterEnergy(roughness: number, viewZ: number) {
    const steps = 8192;
    const viewRadius = Math.sqrt(1 - viewZ ** 2);
    const A = 1 / (1 + roughness * (0.5 - 2 / (3 * Math.PI)));
    let sum = 0;
    for (let i = 0; i < steps; i++) {
        const z = (i + 0.5) / steps;
        sum += z * Math.sqrt(1 - z * z) * (1 / Math.max(viewZ, z) - 1);
    }
    return A * (1 + 2 * roughness * viewRadius * sum / (Math.PI * steps));
}

export function averageSingleScatterEnergy(roughness: number) {
    return (1 + roughness * (2 / 3 - 28 / (15 * Math.PI))) / (1 + roughness * (0.5 - 2 / (3 * Math.PI)));
}

export function eonDirectionalAlbedo(albedo: number, roughness: number, viewZ: number) {
    const directional = singleScatterEnergy(roughness, viewZ);
    const average = averageSingleScatterEnergy(roughness);
    const multipleAlbedo = albedo ** 2 * average / (1 - albedo * (1 - average));
    return albedo * directional + multipleAlbedo * (1 - directional);
}
