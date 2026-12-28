// What getMaterial(Hit hit) receives.
struct Hit {
    vec3 matID;          // material ID from map
    vec3 point;          // position in scene units
    vec3 normal;         // unit surface normal, facing the arriving ray
    vec3 rayDirection;   // unit direction the ray was traveling
    float facing;        // this hit alone: 1 seen head-on, 0 edge-on
    float facingTotal;   // running sum over the path, the same value as the older facingRatio
    int bounce;          // 0 where the camera ray lands, then 1, 2, ...
    int steps;           // march steps along the path so far, including the ray that landed here
    bool inside;         // true when the ray arrives from inside glass
};

// True while environment() is called for what the camera sees directly, so that a sky can light the scene and show in
// reflections without being the background. False for bounces and when the renderer looks for suns.
bool isCameraRay = false;

struct Material {
    vec3 albedo;                 // linear RGB surface color, peak-limited for transport
    vec3 emission;               // [0, ∞] emission color
    float subsurface;            // [0, 1] share of the opaque base transported below the surface
    vec3 subsurfaceColor;        // peak-limited color of the light that comes back out, vec3(0) uses albedo
    vec3 subsurfaceRadius;       // distance red, green and blue travel between scatters, in scene units
    float metallic;              // 0 dielectric, 1 metallic
    float roughness;             // [0, 1] smooth to rough, on the same scale as Blender
    vec3 specularTint;           // peak-limited reflection tint, vec3(0) uses white
    float anisotropy;            // [-1, 1] 0 round highlights, > 0 stretched along tangent, < 0 across it
    vec3 tangent;                // direction for anisotropy, any length, vec3(0) picks one from the normal
    float clearcoat;             // [0, 1] clearcoat
    float clearcoatRoughness;    // [0, 1] clearcoat smooth to rough
    float sheen;                 // [0, 1] sheen
    vec3 sheenColor;             // peak-limit sheen * color, vec3(0) uses white
    float sheenRoughness;        // [0, 1] sheen smooth to rough
    float transmission;          // [0, 1]
    float absorptionCoefficient; // [0, ∞] amount of absorption
    float cloudiness;            // [0, ∞] how often light scatters inside glass, per scene unit
    float ior;                   // [0, ∞] index of refraction
    float dispersion;            // [0, ∞] how far glass spreads colors apart, 20 / Abbe number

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
    mat.subsurfaceRadius = vec3(0.1);
    mat.metallic = 0.0;
    mat.roughness = 0.7;
    mat.specularTint = vec3(0.0);
    mat.anisotropy = 0.0;
    mat.tangent = vec3(0.0);
    mat.clearcoat = 0.0;
    mat.clearcoatRoughness = 0.3;
    mat.sheen = 0.0;
    mat.sheenColor = vec3(0.0);
    mat.sheenRoughness = 0.1;
    mat.transmission = 0.0;
    mat.absorptionCoefficient = 0.01;
    mat.cloudiness = 0.0;
    mat.ior = 1.0;
    mat.dispersion = 0.0;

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
