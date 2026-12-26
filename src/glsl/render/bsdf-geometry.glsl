/*
Geometric Attenuation (Geometry Term) "G"
- Microfacet masking and shadowing, reducing amount of light
- Smith, Bechmann, GGX, Schlick-GGX are popular models
*/

float G_SchlickGGX(float cosTheta, float alpha) {
    float k = (alpha + 1.0) * (alpha + 1.0) / 8.0;
    return cosTheta / (cosTheta * (1.0 - k) + k);
}

float G_Smith(vec3 n, vec3 v, vec3 l, float alpha) {
    float NoV = max(dot(n, v), 0.0);
    float NoL = max(dot(n, l), 0.0);
    return G_SchlickGGX(NoV, alpha) * G_SchlickGGX(NoL, alpha);
}

// Height-correlated Smith G2 / (4 * NoV * NoL), for positive surface cosines.
float visibilityGGXCorrelated(float NoV, float NoL, float slopeWidth) {
    float width2 = slopeWidth * slopeWidth;
    float viewRoot = sqrt(NoV * NoV + width2 * (1.0 - NoV * NoV));
    float lightRoot = sqrt(NoL * NoL + width2 * (1.0 - NoL * NoL));
    return 0.5 / (NoL * viewRoot + NoV * lightRoot);
}

// Chance that light which reaches `view` off one bump leaves toward `light` without meeting another.
// It is the Smith term that the one-bounce lobes already include. Both directions are in the surface frame.
float escapeBetweenBumps(vec3 view, vec3 light, vec2 slopeWidth) {
    if (light.z <= 0.0 || view.z <= 0.0) return 0.0;
    float viewRoot = length(vec3(view.xy * slopeWidth, view.z));
    float lightRoot = length(vec3(light.xy * slopeWidth, light.z));
    return light.z * (viewRoot + view.z) / (light.z * viewRoot + view.z * lightRoot);
}

// Stretch both directions along the same tangent axes used to sample the half-vector.
float visibilityGGXCorrelated(vec3 viewLocal, vec3 lightLocal, vec2 slopeWidth) {
    float viewRoot = length(vec3(viewLocal.xy * slopeWidth, viewLocal.z));
    float lightRoot = length(vec3(lightLocal.xy * slopeWidth, lightLocal.z));
    return 0.5 / (lightLocal.z * viewRoot + viewLocal.z * lightRoot);
}
