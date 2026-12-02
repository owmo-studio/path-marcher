struct Material {
    vec3 albedo;                 // linear RGB surface color, peak-limited for transport
    vec3 emission;               // [0, ∞] emission color
    float subsurface;            // [0, 1] share of the opaque base transported below the surface
    vec3 subsurfaceColor;        // one-time exit tint, vec3(0) uses albedo
    vec3 subsurfaceAbsorption;   // additional RGB absorption per scene unit, zero by default
    float subsurfaceThickness;   // [0, ∞] material thickness
    float scatterCoefficient;    // [0, 1] amount of scattering
    float metallic;              // 0 dielectric, 1 metallic
    float roughness;             // [0, 1] smooth to rough
    vec3 specularTint;           // peak-limited reflection tint, vec3(0) uses white
    float anisotropy;            // [1, -1] 0 = isotropic, X/Y anistropic
    float clearcoat;             // [0, 1] clearcoat
    float clearcoatRoughness;    // [0, 1] clearcoat smooth to rough
    float sheen;                 // [0, 1] sheen
    vec3 sheenColor;             // peak-limit sheen * color, vec3(0) uses white
    float sheenRoughness;        // [0, 1] sheen smooth to rough
    float transmission;          // [0, 1]
    float absorptionCoefficient; // [0, ∞] amount of absorption
    float ior;                   // [0, ∞] index of refraction

    // DO NOT SET
    vec3 matID;
    float roughnessX;
    float roughnessY;
};

Material newMaterial(vec3 matID) {
    Material mat;

    mat.albedo = vec3(0.5);
    mat.emission = vec3(0.0);
    mat.subsurface = 0.0;
    mat.subsurfaceColor = vec3(0.0);
    mat.subsurfaceAbsorption = vec3(0.0);
    mat.subsurfaceThickness = 1.0;
    mat.scatterCoefficient = 0.01;
    mat.metallic = 0.0;
    mat.roughness = 0.5;
    mat.specularTint = vec3(0.0);
    mat.anisotropy = 0.0;
    mat.clearcoat = 0.0;
    mat.clearcoatRoughness = 0.1;
    mat.sheen = 0.0;
    mat.sheenColor = vec3(0.0);
    mat.sheenRoughness = 0.1;
    mat.transmission = 0.0;
    mat.absorptionCoefficient = 0.01;
    mat.ior = 1.0;

    mat.matID = matID;
    mat.roughnessX = 0.0;
    mat.roughnessY = 0.0;

    return mat;
}

Material newMaterial() { return newMaterial(vec3(0.0)); }

// Preserve linear RGB ratios when an authored reflectance exceeds one.
vec3 boundedReflectance(vec3 color) {
    color = max(color, vec3(0.0));
    float peak = max(color.r, max(color.g, color.b));
    return color / max(1.0, peak);
}
