// The passes besides beauty describe the surface that the camera ray of a sample lands on. They stay zero if it
// lands on nothing.
vec4 landedSurface = vec4(0.0); // color, then 1
vec4 landedAngle = vec4(0.0);   // direction out of the surface, then distance straight ahead of the camera
#ifdef AOVS_IMAGE
vec4 landedAovs = vec4(0.0);
#include <aovs>
#endif

void recordLanding(in Ray ray, in Material mat, in Hit hit) {
    // The color that light takes on here. Clear glass counts as white, and its tint comes from absorption.
    vec3 color = boundedReflectance(mat.albedo);
    vec3 below = mat.subsurfaceColor == vec3(0.0) ? color : boundedReflectance(mat.subsurfaceColor);
    vec3 base = mix(mix(color, below, clamp(mat.subsurface, 0.0, 1.0)), vec3(1.0), clamp(mat.transmission, 0.0, 1.0));
    landedSurface = vec4(mix(base, color, clamp(mat.metallic, 0.0, 1.0)), 1.0);
    landedAngle = vec4(ray.normal, dot(ray.point - uCameraPosition, normalize(uCameraLookAt - uCameraPosition)));
#ifdef AOVS_IMAGE
    landedAovs = sceneAovs(hit);
#endif
}

// Averages over the samples so far.
vec4 averageSurface, averageAngle;
#ifdef AOVS_IMAGE
vec4 averageAovs;
#endif

// As with light, a NaN or infinite number would stay for the rest of the render.
void averageLanding(inout vec4 average, inout vec4 value) {
    if (CURRENT_SAMPLE == 1) average = vec4(0.0);
    value = mix(vec4(0.0), value, lessThan(floatBitsToUint(value) & 0x7f800000u, uvec4(0x7f800000u)));
    average += (value - average) / float(CURRENT_SAMPLE);
    value = vec4(0.0);
}

// Add the current sample to the averages, and clear it for the next one.
void averageLanded() {
    averageLanding(averageSurface, landedSurface);
    averageLanding(averageAngle, landedAngle);
#ifdef AOVS_IMAGE
    averageLanding(averageAovs, landedAovs);
#endif
}
