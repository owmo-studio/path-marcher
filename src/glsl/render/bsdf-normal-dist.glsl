/*
Normal Distribution Function "D"
- Changes depending on roughness (0 smooth, 1 is fuzzy)
- How to "scatter" the normals and randomize microfacets
- Blinn, Beckmann, GGX are all popular models for NDF functions
*/

vec3 D_GGX_VNDF(vec3 viewLocal, float roughnessX, float roughnessY, vec2 sampleUV) {
    vec3 v = normalize(vec3(viewLocal.x * roughnessX, viewLocal.y * roughnessY, viewLocal.z));
    float lensq = v.x * v.x + v.y * v.y;
    vec3 t = lensq > 0. ? vec3(-v.y, v.x, 0) * inversesqrt(lensq) : vec3(1, 0, 0);
    vec3 b = cross(v, t);
    float radius = sqrt(sampleUV.x);
    float phi = 2.0 * PI * sampleUV.y;
    vec2 r = vec2(radius * cos(phi), radius * sin(phi));
    float hemisphereBlend = 0.5 * (1.0 + v.z);
    r.y = (1.0 - hemisphereBlend) * sqrt(1.0 - r.x * r.x) + hemisphereBlend * r.y;
    vec3 h = r.x * t + r.y * b + sqrt(max(0.0, 1.0 - r.x * r.x - r.y * r.y)) * v;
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

float D_GGX(vec3 n, vec3 h, float alpha) {
    float NoH = CL01(dot(n, h));
    float NoH2 = NoH * NoH;
    float denom = NoH2 * (alpha - 1.0) + 1.0;
    return alpha / (PI * denom * denom);
}
