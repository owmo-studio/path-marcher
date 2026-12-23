#include <lightConstants>

#ifdef SUN_COUNT
// Each sun is a rounded lobe of directions: xyz points at its center and w sets how tight it is.
// The lobe is a von Mises–Fisher distribution, whose density has a closed form.

// Largest share of bounces that aim at a sun. Aiming more often makes the other bounces heavier,
// which leaves bright specks.
const float SUN_SHARE = 0.5;

vec3 sampleSun(vec2 sampleUV) {
    float pick = sampleUV.x * float(SUN_COUNT);
    int index = min(int(pick), SUN_COUNT - 1);
    vec4 sun = SUNS[index];
    float u = pick - float(index);
    // 1 - cos(angle from the center), kept as a difference so narrow suns stay precise.
    float drop = min(2.0, -log(max(1.0 - u * (1.0 - exp(-2.0 * sun.w)), 1e-30)) / sun.w);
    float radius = sqrt(max(0.0, drop * (2.0 - drop)));
    vec3 tangent, bitTangent;
    orthonormalBasis(sun.xyz, tangent, bitTangent);
    float angle = TAU * sampleUV.y;
    return normalize(tangent * (radius * cos(angle)) + bitTangent * (radius * sin(angle)) + sun.xyz * (1.0 - drop));
}

float sunPdf(vec3 direction) {
    float density = 0.0;
    for (int i = 0; i < SUN_COUNT; i++) {
        vec3 offset = direction - SUNS[i].xyz;
        float concentration = SUNS[i].w;
        density += concentration / (TAU * (1.0 - exp(-2.0 * concentration))) * exp(-0.5 * concentration * dot(offset, offset));
    }
    return density / float(SUN_COUNT);
}

// Share of bounces to aim from this hit. Matte light always gains. A shiny metal gains when a sun
// is within reach of its reflection, unless the reflection is already tighter than the sun.
float aimShare(in Lobes s) {
    float useful = s.opaqueDielectric * (1.0 - clamp(s.mat.subsurface, 0.0, 1.0));
    if (s.metallic > 0.0) {
        float reach = 0.0;
        for (int i = 0; i < SUN_COUNT; i++) {
            float NoL, NoV;
            if (!litFromAbove(s, SUNS[i].xyz, NoL, NoV)) continue;
            vec3 halfway = normalize(s.view + SUNS[i].xyz);
            float own = reflectionLobe(s, SUNS[i].xyz, NoL, NoV, halfway, vec3(1.0), 1.0).a;
            float peak = SUNS[i].w / TAU;
            reach = max(reach, own / (own + 0.5 / PI) * peak / (peak + own));
        }
        useful += s.metallic * reach;
    }
    return SUN_SHARE * useful;
}
#endif
