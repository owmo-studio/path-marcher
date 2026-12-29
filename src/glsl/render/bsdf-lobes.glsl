#include <geometricAttenuation>
#include <normalDistribution>
#include <reflectance>
#include <diffuse>

// Follow the authored tangent, flattened onto the surface. Without one, or where it points
// straight along the normal, use the automatic basis.
void materialBasis(vec3 n, vec3 tangent, out vec3 t, out vec3 b) {
    orthonormalBasis(n, t, b);
    if (tangent == vec3(0.0)) return;
    vec3 flattened = tangent - n * dot(n, tangent);
    if (dot(flattened, flattened) <= 1e-8 * dot(tangent, tangent)) return;
    t = normalize(flattened);
    b = cross(n, t);
}

// One material at one hit: its surface frame, the facets drawn for it, and how it shares light.
struct Lobes {
    Material mat;                // colors bounded and roughness squared
    float slopeWidthX, slopeWidthY; // how far the bumps lean along the tangent and across it, from roughness and anisotropy
    vec3 view;                   // unit direction back along the arriving ray
    vec3 viewLocal;
    vec3 n, t, b;
    vec3 facet, coatFacet;       // microfacet normals drawn for the base and the coat
    float metallic;
    float opaqueDielectric;      // the share that is neither metal nor glass
    float transmittingDielectric;
    float opaqueShare;           // opaqueDielectric, or 0 when that share has no color to return
    float iorIncident, iorTransmitted;
    bool fromInside;             // whether light arrives through the material itself
    float metalLoss;             // light a white metal loses between its bumps, per unit it reflects
    float metalSpread;           // share of a metal's bounces sent evenly, instead of off a facet
#ifdef GLASS
    bool roughGlass;             // whether light can bounce between the bumps of this glass
    float glassLoss;             // the light that adds, per unit of one bounce. For light checks only
#endif
    vec3 F, F_dielectric;        // Fresnel reflectance at the base facet
    float sheenRoughness, sheenBaseLoss;
    vec3 sheenReflectance;
    float coatWidth;
    float baseShare;             // left for the base under the coat
    float coveredBase;           // left for the opaque base under the sheen
    vec3 entersBase;             // light that gets inside the opaque base, instead of reflecting away
    float subsurfaceStrength;
    float diffuseW, sheenW, subsurfaceW, reflectW, clearcoatW, refractW; // chance of picking each lobe
};

// The facet model follows one bounce off the microscopic bumps of a rough metal and drops the light
// that bounces between them. Returns that lost light per unit reflected, (1 - E) / E, where E is
// the share a white metal reflects toward this view. The formula was fitted to E by integration:
// a white metal then reflects between 98.8% and 100.1% of its light at any angle and roughness.
// Uneven widths, as on brushed metal, lose about as much as even ones a little narrower than their average. How much
// narrower was fitted too: brushed metal returns 87% to 100.6% of its light, and mostly 97% or more.
float lostBetweenBumps(vec3 view, vec2 widths) {
    widths = min(widths, vec2(1.0));
    float z = clamp(view.z, 0.0, 1.0);
    float c = z / max(length(vec3(widths * view.xy, z)), 1e-6);
    float uneven = abs(widths.x - widths.y) / (widths.x + widths.y);
    float lean = widths.x > widths.y ? view.y * view.y : view.x * view.x; // toward the narrow side
    float a = sqrt(0.5 * dot(widths, widths));
    a *= 1.0 + uneven / (uneven + 0.1) * (0.215 * a * lean - 0.08) - 0.24 * uneven * c * lean;
    float a2 = a * a;
    float lost = c * (1.0 - c * c) * (0.2065 + 0.417 * c * c * c)
               + a2 * c * (3.7154 + 1.7817 * a * c) + 7.3878 * a2 * a * z * z;
    return lost / (1.0 + 2.7003 * z * z + a * c * (5.4603 - 3.4162 * c));
}

// Fresnel reflectance of the base at one facet. A colored metal can reflect one channel almost
// fully. Select by the peak channel so that light is not discarded by a lower average.
float baseReflectance(in Lobes s, float cosIncident, out vec3 F_dielectric, out vec3 F) {
    float cosTheta = max(1e-5, cosIncident);
    vec3 F_metal = s.metallic > 0.0 ? F_Schlick(cosTheta, s.mat.albedo) : vec3(0.0);
    F_dielectric = vec3(F_Dielectric(cosIncident, s.iorIncident, s.iorTransmitted));
    // Seen through glass, the opaque share is the back of a coat of paint. Nothing lies in front of it that reflects.
    F = mix(F_dielectric * (s.fromInside ? s.transmittingDielectric / max(1.0 - s.metallic, 1e-6) : 1.0), F_metal, s.metallic);
    float reflectance = clamp(max(F.r, max(F.g, F.b)), 0.0, 1.0);
    // Light that bounces between the bumps picks up the metal's color once more.
    F += s.metallic * s.metalLoss * F_metal * s.mat.albedo;
    if (!s.fromInside) F -= s.opaqueDielectric * s.sheenBaseLoss * F_dielectric;
    return reflectance;
}

// Chance of picking the base reflection at a facet with this Fresnel reflectance.
float reflectionChance(in Lobes s, float reflectance, vec3 F_dielectric) {
    float refracted = s.transmittingDielectric * (1.0 - F_dielectric.r);
    return s.baseShare * reflectance / max(s.opaqueShare + reflectance + refracted, 1e-6);
}

// Sheen BRDF with the GGX normal density factored out.
float sheenKernel(vec3 n, vec3 view, vec3 light, vec3 facet, float width) {
    float grazing = 1.0 - clamp(dot(view, facet), 0.0, 1.0);
    return grazing * G_Smith(n, view, light, width * width);
}

// Share of light that a smooth clear coat reflects. The coat has an ior of 1.5.
float coatReflectance(in Trace trace, float cosIncident) {
    return F_Dielectric(cosIncident, meetsNeighbor(trace) ? trace.lastIOR : 1.0, 1.5);
}

// Share of light that reflects off this facet and gets away. The rest runs into another bump, where
// nearly all of it enters the material below. That keeps rough plastic and rough coats from losing it.
float reflectsAway(in Lobes s, vec3 facet, vec2 slopeWidth) {
    return escapeBetweenBumps(normalize(s.viewLocal), toLocal(s.t, s.b, s.n, reflect(-s.view, facet)), slopeWidth);
}

Lobes prepareLobes(vec3 rayIncoming, in Ray ray, in Material mat, in Trace trace) {
    mat.albedo = boundedReflectance(mat.albedo);

    // Square both, as Blender and glTF do. Equal steps in roughness then look about equally far apart.
    // A pattern can push them out of range, where metal would lose most of its light.
    mat.roughness = clamp(mat.roughness, 0.0, 1.0);
    mat.roughness *= mat.roughness;
    mat.clearcoatRoughness = clamp(mat.clearcoatRoughness, 0.0, 1.0);
    mat.clearcoatRoughness *= mat.clearcoatRoughness;

    // Two floats that every branch sets whole. As one vec2 with a branch for each part, a scene of many materials took 7%
    // longer on an M1 Pro. An anisotropy that isn't a number takes no branch and leaves both at the floor below.
    float slopeWidthX = 0.0, slopeWidthY = 0.0;
    if (mat.anisotropy != 0.0) {
        float ani = min(abs(mat.anisotropy), 1.0);
        if (mat.anisotropy > 0.0) {
            slopeWidthX = mix(mat.roughness, 1.0, ani);
            slopeWidthY = mat.roughness;
        } else if (mat.anisotropy < 0.0) {
            slopeWidthX = mat.roughness;
            slopeWidthY = mix(mat.roughness, 1.0, ani);
        }
    } else {
        slopeWidthX = slopeWidthY = mat.roughness;
    }

    // Only GGX needs a width floor. EON reaches Lambertian at zero roughness.
    slopeWidthX = max(slopeWidthX, 1e-4);
    slopeWidthY = max(slopeWidthY, 1e-4);

    vec3 t, b;
    vec3 n = normalize(ray.normal);
    materialBasis(n, mat.tangent, t, b);

    vec3 viewLocal = toLocal(t, b, n, rayIncoming);
    vec3 h = D_GGX_VNDF(viewLocal, slopeWidthX, slopeWidthY, surfacePair(BASE_FACET, 4u));
    if (h.z < 0.0)
        h = -h;
    h = normalize(toWorld(t, b, n, h));

    Lobes s;
    s.slopeWidthX = slopeWidthX;
    s.slopeWidthY = slopeWidthY;
    s.view = normalize(rayIncoming);
    s.viewLocal = viewLocal;
    s.n = n;
    s.t = t;
    s.b = b;
    s.facet = h;

    float sheen = clamp(mat.sheen, 0.0, 1.0);
    s.sheenRoughness = clamp(mat.sheenRoughness, 0.0, 1.0) * (0.2 - 1e-5) + 1e-5;
    s.sheenReflectance = vec3(0.0);
    s.sheenBaseLoss = 0.0;
    float sheenSelectionFactor = 0.0;
    if (sheen > 0.0) {
        vec3 h_sheen = D_GGX_VNDF(viewLocal, s.sheenRoughness, s.sheenRoughness, surfacePair(SHEEN_WEIGHT, 6u));
        if (h_sheen.z < 0.0)
            h_sheen = -h_sheen;
        h_sheen = normalize(toWorld(t, b, n, h_sheen));

        // Pick sheen about as often as it returns light. The chance can't come from a random facet:
        // now and then one gives almost no chance, and a path that still picks sheen becomes a bright dot.
        float cosView = clamp(dot(n, s.view), 0.0, 1.0);
        sheenSelectionFactor = 4.0 * cosView * cosView * (1.0 - cosView) + 0.4 * s.sheenRoughness;
        s.sheenReflectance = boundedReflectance(sheen * mat.sheenColor);
        float peak = max(s.sheenReflectance.r, max(s.sheenReflectance.g, s.sheenReflectance.b));

        // KHR_materials_sheen, view-direction albedo scaling: base *= 1 - peak * E(view).
        // Estimate E for our own lobe from the existing visible-normal facet. The GGX
        // density cancels between f*cos and the reflection PDF, including at mirror widths.
        vec3 light = reflect(-s.view, h_sheen);
        float pdfWithoutD = pdfGGXVisibleReflection(clamp(dot(n, s.view), 0.0, 1.0), s.sheenRoughness, 1.0);
        float albedoSample = sheenKernel(n, s.view, light, h_sheen, s.sheenRoughness)
                           * max(dot(n, light), 0.0) / pdfWithoutD;
        s.sheenBaseLoss = peak * albedoSample;
    }

    s.coatWidth = max(mat.clearcoatRoughness, 1e-4);
    vec3 h_clearcoat = n;
    if (mat.clearcoat > 0.0) {
        h_clearcoat = D_GGX_VNDF(viewLocal, s.coatWidth, s.coatWidth, surfacePair(COAT_FACET, 6u));
        if (h_clearcoat.z < 0.0)
            h_clearcoat = -h_clearcoat;
        h_clearcoat = normalize(toWorld(t, b, n, h_clearcoat));
    }
    s.coatFacet = h_clearcoat;

    mat.specularColor = boundedReflectance(mat.specularColor);
    mat.clearcoat = clamp(mat.clearcoat, 0.0, 1.0);
    s.mat = mat;

    // Metal reflects. The dielectric fraction splits between its opaque base and glass.
    float transmission = clamp(mat.transmission, 0.0, 1.0);
    s.metallic = clamp(mat.metallic, 0.0, 1.0);
    s.opaqueDielectric = (1.0 - s.metallic) * (1.0 - transmission);
    s.transmittingDielectric = (1.0 - s.metallic) * transmission;

    s.metalLoss = s.metallic > 0.0
        ? lostBetweenBumps(normalize(viewLocal), vec2(slopeWidthX, slopeWidthY)) : 0.0;
    // Off the facets of a very rough metal, many bounces head back into it and the rest have to make up
    // for them. In a corner that adds up to bright dots, so send most of them evenly instead.
    float loss2 = s.metalLoss * s.metalLoss;
    s.metalSpread = s.metallic == 1.0 ? loss2 / (1.0 + loss2) : 0.0;

    // Fresnel. What touches glass comes after it directly, and otherwise air does.
    s.fromInside = trace.isRefracted && !meetsNeighbor(trace);
    s.iorIncident = trace.isRefracted ? trace.lastIOR : 1.0;
    s.iorTransmitted = s.fromInside ? 1.0 : mat.ior;
#ifdef DISPERSIVE_GLASS
    if (!s.fromInside && trace.wavelength > 0.0) s.iorTransmitted = iorAt(mat, trace.wavelength);
#endif
    // For a matte material, an `ior` of 1 stands for no reflection. Under glass it would make a mirror.
    if (meetsNeighbor(trace) && transmission <= 0.0 && mat.ior <= 1.0) s.iorTransmitted = s.iorIncident;
#ifdef GLASS
    s.roughGlass = s.transmittingDielectric > 0.0 && s.iorIncident != s.iorTransmitted
        && max(slopeWidthX, slopeWidthY) > 1e-4;
    s.glassLoss = 0.0;
#endif
    vec3 v = normalize(-rayIncoming);
    float reflectance = baseReflectance(s, clamp(abs(dot(v, h)), 0.0, 1.0), s.F_dielectric, s.F);
    float F_clearcoat = mat.clearcoat > 0.0 ? coatReflectance(trace, clamp(abs(dot(v, h_clearcoat)), 0.0, 1.0))
                                            * reflectsAway(s, h_clearcoat, vec2(s.coatWidth)) : 0.0;

    // Lobe Weights
    float subsurface = clamp(mat.subsurface, 0.0, 1.0);
    // Sheen covers only the opaque dielectric endpoint of a metal/glass mixture.
    s.coveredBase = s.opaqueDielectric * (1.0 - s.sheenBaseLoss);
    s.entersBase = s.fromInside ? vec3(1.0) : 1.0 - s.F_dielectric * reflectsAway(s, h, vec2(slopeWidthX, slopeWidthY));
    s.subsurfaceStrength = subsurface * s.entersBase.r;
    s.diffuseW = (1.0 - subsurface) * clamp(luma(mat.albedo), 0.0, 1.0);
    s.sheenW = sheen * sheenSelectionFactor;
    s.subsurfaceW = s.subsurfaceStrength;

    float sumDiffuseLike = s.diffuseW + s.sheenW + s.subsurfaceW;
    s.opaqueShare = sumDiffuseLike > 0.0 ? s.opaqueDielectric : 0.0;
    if (sumDiffuseLike > 0.0) {
        float scale = s.opaqueDielectric / sumDiffuseLike;
        s.diffuseW *= scale;
        s.sheenW *= scale;
        s.subsurfaceW *= scale;
    }

    // The coat reflects its Fresnel share first. Sample every base lobe from the remainder.
    s.clearcoatW = mat.clearcoat * F_clearcoat;
    s.baseShare = 1.0 - s.clearcoatW;
    s.reflectW = reflectance;
    s.refractW = s.transmittingDielectric * (1.0 - s.F_dielectric.r); // Dielectric Fresnel is achromatic.

    float baseSum = s.diffuseW + s.sheenW + s.subsurfaceW + s.reflectW + s.refractW;
    // Share the whole remainder between the base lobes. Any gap would end paths that carry light.
    float baseScale = s.baseShare / max(baseSum, 1e-6);
    s.diffuseW *= baseScale;
    s.sheenW *= baseScale;
    s.subsurfaceW *= baseScale;
    s.reflectW *= baseScale;
    s.refractW *= baseScale;
    return s;
}

// Whether both directions are above the surface. Rounding can leave a cosine just over 1, where
// the lobes would take the square root of a negative number.
bool litFromAbove(in Lobes s, vec3 light, out float NoL, out float NoV) {
    NoL = min(dot(s.n, light), 1.0);
    NoV = min(dot(s.n, s.view), 1.0);
    return NoL > 0.0 && NoV > 0.0;
}

// Each reflecting lobe toward one direction above the surface. rgb is the light it returns, cosine
// included. a is its density: the chance of picking the lobe times the chance of this direction.
vec4 diffuseLobe(in Lobes s, vec3 light, float NoL, float NoV) {
    vec3 share = s.baseShare * s.coveredBase * (1.0 - clamp(s.mat.subsurface, 0.0, 1.0)) * s.entersBase;
    vec3 brdf = evaluateEON(s.mat.albedo, clamp(s.mat.roughness, 0.0, 1.0), NoV, NoL, dot(s.view, light));
    return vec4(share * brdf * NoL, s.diffuseW * (NoL / PI));
}

vec4 sheenLobe(in Lobes s, vec3 light, float NoL, float NoV) {
    vec3 halfway = normalize(s.view + light);
    float D = D_GGX_Isotropic(s.n, halfway, s.sheenRoughness);
    float kernel = D * sheenKernel(s.n, s.view, light, halfway, s.sheenRoughness);
    return vec4(s.baseShare * s.opaqueDielectric * s.sheenReflectance * (kernel * NoL),
                s.sheenW * pdfGGXVisibleReflection(NoV, s.sheenRoughness, D));
}

vec4 reflectionLobe(in Lobes s, vec3 light, float NoL, float NoV, vec3 facet, vec3 F, float chance) {
    float D, visibility, density;
    if (s.mat.anisotropy == 0.0) {
        D = D_GGX_Isotropic(s.n, facet, s.slopeWidthX);
        visibility = visibilityGGXCorrelated(NoL, NoV, s.slopeWidthX);
        density = pdfGGXVisibleReflection(NoV, s.slopeWidthX, D);
    } else {
        vec2 slopeWidth = vec2(s.slopeWidthX, s.slopeWidthY);
        vec3 localView = normalize(s.viewLocal);
        D = D_GGX_Anisotropic(toLocal(s.t, s.b, s.n, facet), slopeWidth);
        visibility = visibilityGGXCorrelated(localView, toLocal(s.t, s.b, s.n, light), slopeWidth);
        density = pdfGGXVisibleReflection(localView, slopeWidth, D);
    }
    density = mix(density, NoL / PI, s.metalSpread);
    return vec4(s.baseShare * F * s.mat.specularColor * (D * visibility * NoL), chance * density);
}

// The coat is picked as often as it reflects light away, so its light and its density are the same number.
vec4 clearcoatLobe(in Lobes s, float NoL, float NoV, vec3 facet, float reflected) {
    float D = D_GGX_Isotropic(s.n, facet, s.coatWidth);
    float visibility = visibilityGGXCorrelated(NoL, NoV, s.coatWidth);
    return vec4(reflected * D * visibility * NoL);
}

// Every reflecting lobe toward one direction, each divided by `share` of its own density plus
// `other`, the density of reaching that direction another way. a does the same for density alone.
vec4 evaluateLobes(in Lobes s, vec3 light, float share, float other) {
    float NoL, NoV;
    if (!litFromAbove(s, light, NoL, NoV)) return vec4(0.0);
    vec3 halfway = normalize(s.view + light);
    float cosHalf = clamp(dot(s.view, halfway), 0.0, 1.0);

    vec4 lobe = diffuseLobe(s, light, NoL, NoV);
    vec4 total = lobe / (share * lobe.a + other);
#ifdef SPLITS_LIGHT
    matteLobe = total.rgb;
#endif
    if (s.sheenW > 0.0) {
        lobe = sheenLobe(s, light, NoL, NoV);
        total += lobe / (share * lobe.a + other);
    }
    vec3 F_dielectric, F;
    float reflectance = baseReflectance(s, cosHalf, F_dielectric, F);
#ifdef GLASS
    F += s.transmittingDielectric * s.glassLoss * F_dielectric;
#endif
    if (reflectance > 0.0) {
        lobe = reflectionLobe(s, light, NoL, NoV, halfway, F, reflectionChance(s, reflectance, F_dielectric));
        total += lobe / (share * lobe.a + other);
    }
    if (s.mat.clearcoat > 0.0) {
        lobe = clearcoatLobe(s, NoL, NoV, halfway, s.mat.clearcoat * F_Dielectric(cosHalf, 1.0, 1.5));
        total += lobe / (share * lobe.a + other);
    }
    return total;
}
