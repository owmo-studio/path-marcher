// Energy-preserving Oren–Nayar (Portsmouth, Kutz & Hill, JCGT 2025).
// https://jcgt.org/published/0014/01/06/
const float EON_C1 = 0.5 - 2.0 / (3.0 * PI);
const float EON_C2 = 2.0 / 3.0 - 28.0 / (15.0 * PI);

// The directional energy missing from Fujii single scattering is B times this factor.
float eonDeficitFactor(float cosine) {
    float sine = sqrt(max(0.0, 1.0 - cosine * cosine));
    float g = sine * (acos(cosine) - sine * cosine)
            + (2.0 / 3.0) * (sine * cosine * (1.0 + sine + sine * sine) / (1.0 + sine) - sine);
    return max(0.0, EON_C1 - g * RECIPROCAL_PI);
}

vec3 evaluateEON(vec3 albedo, float roughness, float NoL, float NoV, float lightDotView) {
    if (roughness == 0.0) return albedo * RECIPROCAL_PI;

    float A = 1.0 / (1.0 + roughness * EON_C1);
    float B = roughness * A;
    float s = lightDotView - NoL * NoV;
    float single = A + B * (s > 0.0 ? s / max(NoL, NoV) : s);

    // Factor B out of both directional deficits and their average to keep
    // the compensation well-conditioned as the surface approaches Lambertian.
    float averageDeficit = B * (EON_C1 - EON_C2);
    vec3 multipleAlbedo = albedo * albedo * (1.0 - averageDeficit) / (1.0 - albedo * averageDeficit);
    float compensation = B * eonDeficitFactor(NoL) * eonDeficitFactor(NoV) / (EON_C1 - EON_C2);
    return (albedo * single + multipleAlbedo * compensation) * RECIPROCAL_PI;
}
