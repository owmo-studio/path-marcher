// The extra outputs describe the surface that the camera ray of a sample lands on. They stay zero if it
// lands on nothing.
vec4 landedSurface = vec4(0.0); // color, then 1
vec4 landedAngle = vec4(0.0);   // direction out of the surface, then distance straight ahead of the camera
#ifdef CUSTOM_IMAGE
vec4 landedCustom = vec4(0.0);
#include <customOutput>
#endif

void recordLanding(in Ray ray, in Material mat, in Hit hit) {
    // The color that light takes on here. Clear glass counts as white, and its tint comes from absorption.
    vec3 color = boundedReflectance(mat.albedo);
    vec3 below = mat.subsurfaceColor == vec3(0.0) ? color : boundedReflectance(mat.subsurfaceColor);
    vec3 base = mix(mix(color, below, clamp(mat.subsurface, 0.0, 1.0)), vec3(1.0), clamp(mat.transmission, 0.0, 1.0));
    landedSurface = vec4(mix(base, color, clamp(mat.metallic, 0.0, 1.0)), 1.0);
    landedAngle = vec4(ray.normal, dot(ray.point - uCameraPosition, normalize(uCameraLookAt - uCameraPosition)));
#ifdef CUSTOM_IMAGE
    landedCustom = customOutput(hit);
#endif
}

// Add a sample to an average. As with light, a NaN or infinite number would stay for the rest of the render.
vec4 averageLanding(vec4 average, vec4 value) {
    if (uSample == 1) average = vec4(0.0);
    value = mix(vec4(0.0), value, lessThan(floatBitsToUint(value) & 0x7f800000u, uvec4(0x7f800000u)));
    return average + (value - average) / float(uSample);
}
