/*
Normal Distribution Function "D"
- Changes depending on roughness (0 smooth, 1 is fuzzy)
- How to "scatter" the normals and randomize microfacets
- Blinn, Beckmann, GGX are all popular models for NDF functions
*/

vec3 D_GGX_VNDF(vec3 viewLocal, float roughnessX, float roughnessY, vec2 sampleUV) {
    vec3 v = normalize(vec3(viewLocal.x * roughnessX, viewLocal.y * roughnessY, viewLocal.z));
    float phi = 2.0 * PI * sampleUV.y;
    float z = (1.0 - sampleUV.x) * (1.0 + v.z) - v.z;
    float sinTheta = sqrt(clamp(1.0 - z * z, 0.0, 1.0));
    vec3 h = vec3(sinTheta * cos(phi), sinTheta * sin(phi), z) + v;
    return normalize(vec3(roughnessX * h.x, roughnessY * h.y, max(0.0, h.z)));
}

// Use sin²(theta) from the cross product to retain precision for near-mirror normals.
float D_GGX_Isotropic(vec3 n, vec3 h, float slopeWidth) {
    float width2 = slopeWidth * slopeWidth;
    vec3 tangentComponent = cross(n, h);
    float cosHalf = dot(n, h);
    float denom = dot(tangentComponent, tangentComponent) + width2 * cosHalf * cosHalf;
    return width2 / (PI * denom * denom);
}

float pdfGGXVisibleReflection(float cosView, float slopeWidth, float density) {
    float width2 = slopeWidth * slopeWidth;
    // D(h) * G1(view) / (4 * cosView), with the grazing-angle division cancelled.
    float cosView2 = cosView * cosView;
    return density / (2.0 * (cosView + sqrt(cosView2 + width2 * (1.0 - cosView2))));
}

float D_GGX_Anisotropic(vec3 halfLocal, vec2 slopeWidth) {
    vec3 scaledHalf = vec3(halfLocal.xy / slopeWidth, halfLocal.z);
    float halfNorm2 = dot(scaledHalf, scaledHalf);
    return 1.0 / (PI * slopeWidth.x * slopeWidth.y * halfNorm2 * halfNorm2);
}

// G1(view) / cosView in the tangent frame of the GGX visible-normal sampler.
float ggxVisibleNormalPdfFactor(vec3 viewLocal, vec2 slopeWidth) {
    vec3 stretchedView = vec3(viewLocal.xy * slopeWidth, viewLocal.z);
    return 2.0 / (viewLocal.z + length(stretchedView));
}

float pdfGGXVisibleReflection(vec3 viewLocal, vec2 slopeWidth, float density) {
    return 0.25 * density * ggxVisibleNormalPdfFactor(viewLocal, slopeWidth);
}
