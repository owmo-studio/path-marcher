/*
Geometric Attenuation (Geometry Term) "G"
- Microfacet masking and shadowing, reducing amount of light
- Smith, Bechmann, GGX, Schlick-GGX are popular models
*/

float G_SchlickGGX(float cosTheta, float alpha) {
    float k = (alpha + 1.0) * (alpha + 1.0) / 8.0;
    return cosTheta / (cosTheta * (1.0 - k) + k);
}

float G_Smith(vec3 n, vec3 v, vec3 l, float alphaX, float alphaY) {
    float NoV = max(dot(n, v), 0.0);
    float NoL = max(dot(n, l), 0.0);
    float G_v = G_SchlickGGX(NoV, alphaX);
    float G_l = G_SchlickGGX(NoL, alphaY);
    return G_v * G_l;
}

float G_Smith(vec3 n, vec3 v, vec3 l, float alpha) {
    return G_Smith(n, v, l, alpha, alpha); //
}

// Height-correlated Smith G2 / (4 * NoV * NoL), for positive surface cosines.
float visibilityGGXCorrelated(float NoV, float NoL, float slopeWidth) {
    float width2 = slopeWidth * slopeWidth;
    float viewRoot = sqrt(NoV * NoV + width2 * (1.0 - NoV * NoV));
    float lightRoot = sqrt(NoL * NoL + width2 * (1.0 - NoL * NoL));
    return 0.5 / (NoL * viewRoot + NoV * lightRoot);
}

// Stretch both directions along the same tangent axes used to sample the half-vector.
float visibilityGGXCorrelated(vec3 viewLocal, vec3 lightLocal, vec2 slopeWidth) {
    float viewRoot = length(vec3(viewLocal.xy * slopeWidth, viewLocal.z));
    float lightRoot = length(vec3(lightLocal.xy * slopeWidth, lightLocal.z));
    return 0.5 / (lightLocal.z * viewRoot + viewLocal.z * lightRoot);
}
