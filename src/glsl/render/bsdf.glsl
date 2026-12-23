#include <geometricAttenuation>
#include <normalDistribution>
#include <reflectance>
#include <diffuse>
#include <subsurface>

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

// Sheen BRDF with the GGX normal density factored out.
float sheenKernel(vec3 n, vec3 view, vec3 light, vec3 facet, float width) {
    float grazing = 1.0 - clamp(dot(view, facet), 0.0, 1.0);
    return grazing * G_Smith(n, view, light, width * width);
}

vec4 BSDF(vec3 rayIncoming, out vec3 rayOutgoing, inout Ray ray, in Material mat, inout Trace trace) {

    trace.hasBeenRefracted = trace.isRefracted;
    mat.albedo = boundedReflectance(mat.albedo);

    if (mat.anisotropy != 0.0) {
        float ani = abs(mat.anisotropy);
        if (mat.anisotropy > 0.0) {
            mat.roughnessX = mix(mat.roughness, 1.0, ani);
            mat.roughnessY = mat.roughness;
        } else if (mat.anisotropy < 0.0) {
            mat.roughnessX = mat.roughness;
            mat.roughnessY = mix(mat.roughness, 1.0, ani);
        }
    } else {
        mat.roughnessX = mat.roughnessY = mat.roughness;
    }

    // Only GGX needs a width floor. EON reaches Lambertian at zero roughness.
    mat.roughnessX = max(mat.roughnessX, 1e-4);
    mat.roughnessY = max(mat.roughnessY, 1e-4);

    vec3 t, b;
    vec3 n = normalize(ray.normal);
    materialBasis(n, mat.tangent, t, b);

    vec3 viewLocal = toLocal(t, b, n, rayIncoming);
    vec3 h = D_GGX_VNDF(viewLocal, mat.roughnessX, mat.roughnessY, surfacePair(BASE_FACET, 4u));
    if (h.z < 0.0)
        h = -h;
    h = normalize(toWorld(t, b, n, h));

    float sheen = clamp(mat.sheen, 0.0, 1.0);
    float sheenRoughness = clamp(mat.sheenRoughness, 0.0, 1.0) * (0.2 - 1e-5) + 1e-5;
    vec3 sheenReflectance = vec3(0.0);
    float sheenSelectionFactor = 0.0;
    float sheenBaseLoss = 0.0;
    if (sheen > 0.0) {
        vec3 h_sheen = D_GGX_VNDF(viewLocal, sheenRoughness, sheenRoughness, surfacePair(SHEEN_WEIGHT, 6u));
        if (h_sheen.z < 0.0)
            h_sheen = -h_sheen;
        h_sheen = normalize(toWorld(t, b, n, h_sheen));

        vec3 view = normalize(rayIncoming);
        sheenSelectionFactor = 1.0 - clamp(abs(dot(view, h_sheen)), 1e-5, 1.0);
        vec3 tint = mat.sheenColor == vec3(0.0) ? vec3(1.0) : mat.sheenColor;
        sheenReflectance = boundedReflectance(sheen * tint);
        float peak = max(sheenReflectance.r, max(sheenReflectance.g, sheenReflectance.b));

        // KHR_materials_sheen, view-direction albedo scaling: base *= 1 - peak * E(view).
        // Estimate E for our own lobe from the existing visible-normal facet. The GGX
        // density cancels between f*cos and the reflection PDF, including at mirror widths.
        vec3 light = reflect(-view, h_sheen);
        float pdfWithoutD = pdfGGXVisibleReflection(clamp(dot(n, view), 0.0, 1.0), sheenRoughness, 1.0);
        float albedoSample = sheenKernel(n, view, light, h_sheen, sheenRoughness)
                           * max(dot(n, light), 0.0) / pdfWithoutD;
        sheenBaseLoss = peak * albedoSample;
    }

    float coatWidth = max(mat.clearcoatRoughness, 1e-4);
    vec3 h_clearcoat = n;
    if (mat.clearcoat > 0.0) {
        h_clearcoat = D_GGX_VNDF(viewLocal, coatWidth, coatWidth, surfacePair(COAT_FACET, 6u));
        if (h_clearcoat.z < 0.0)
            h_clearcoat = -h_clearcoat;
        h_clearcoat = normalize(toWorld(t, b, n, h_clearcoat));
    }

    // Fresnel
    vec3 v = normalize(-rayIncoming);
    float cosIncident = clamp(abs(dot(v, h)), 0.0, 1.0);
    float cosTheta = max(1e-5, cosIncident);

    float metallic = clamp(mat.metallic, 0.0, 1.0);
    vec3 F_metal = metallic > 0.0 ? F_Schlick(cosTheta, mat.albedo) : vec3(0.0);

    // The tracer tracks a single interior medium surrounded by air.
    float iorIncident = trace.isRefracted ? trace.lastIOR : 1.0;
    float iorTransmitted = trace.isRefracted ? 1.0 : mat.ior;
    vec3 F_dielectric = vec3(F_Dielectric(cosIncident, iorIncident, iorTransmitted));

    float cosThetaClearcoat = clamp(abs(dot(v, h_clearcoat)), 0.0, 1.0);
    float F_clearcoat = mat.clearcoat > 0.0 ? F_Dielectric(cosThetaClearcoat, 1.0, 1.5) : 0.0;

    vec3 F = mix(F_dielectric, F_metal, metallic);
    // A colored metal can reflect one channel almost fully. Select by the peak channel so
    // that light is not discarded by a lower average.
    float reflectance = clamp(max(F.r, max(F.g, F.b)), 0.0, 1.0);

    // Lobe Weights
    float diffuse = clamp(luma(mat.albedo), 0.0, 1.0);
    float subsurface = clamp(mat.subsurface, 0.0, 1.0);
    float clearcoat = clamp(mat.clearcoat, 0.0, 1.0);
    float transmission = clamp(mat.transmission, 0.0, 1.0);

    // Metal reflects. The dielectric fraction splits between its opaque base and glass.
    float opaqueDielectric = (1.0 - metallic) * (1.0 - transmission);
    float transmittingDielectric = (1.0 - metallic) * transmission;
    // Sheen covers only the opaque dielectric endpoint of a metal/glass mixture.
    float coveredBase = opaqueDielectric * (1.0 - sheenBaseLoss);
    F -= opaqueDielectric * sheenBaseLoss * F_dielectric;
    float diffuseShare = 1.0 - subsurface;
    float diffuseW = diffuseShare * diffuse;
    float sheenW = sheen * sheenSelectionFactor;
    float subsurfaceStrength = subsurface * (1.0 - F_dielectric.r);

    float subsurfaceW = subsurfaceStrength;

    float sumDiffuseLike = diffuseW + sheenW + subsurfaceW;
    if (sumDiffuseLike > 0.0) {
        float scale = opaqueDielectric / sumDiffuseLike;
        diffuseW *= scale;
        sheenW *= scale;
        subsurfaceW *= scale;
    }

    // The coat reflects its Fresnel share first. Sample every base lobe from the remainder.
    float clearcoatW = clearcoat * F_clearcoat;
    float baseShare = 1.0 - clearcoatW;
    float reflectW = reflectance;
    vec3 transmittance = transmittingDielectric * (1.0 - F_dielectric);
    float refractW = transmittance.r; // Dielectric Fresnel is achromatic.

    float baseSum = diffuseW + sheenW + subsurfaceW + reflectW + refractW;
    // Share the whole remainder between the base lobes. Any gap would end paths that carry light.
    float baseScale = baseShare / max(baseSum, 1e-6);
    diffuseW *= baseScale;
    sheenW *= baseScale;
    subsurfaceW *= baseScale;
    reflectW *= baseScale;
    refractW *= baseScale;

    // Cumulative Distribution Function
    float cdf[6];
    cdf[0] = diffuseW;
    cdf[1] = cdf[0] + sheenW;
    cdf[2] = cdf[1] + subsurfaceW;
    cdf[3] = cdf[2] + reflectW;
    cdf[4] = cdf[3] + clearcoatW;
    cdf[5] = cdf[4] + refractW;

    vec4 bsdf = vec4(0.0);
    float rnd = surfaceSample(LOBE_SELECTION, 2u);

    if (rnd < cdf[0]) // DIFFUSE
    {
        rayOutgoing = cosineSampleHemisphere(n, surfacePair(DIFFUSE_DIRECTION, 4u));

        vec3 v = normalize(rayOutgoing);
        vec3 l = normalize(rayIncoming);

        float NoV = dot(n, v);
        float NoL = dot(n, l);

        if (NoV <= 0. || NoL <= 0.) {
            return vec4(0.0);
        }

        NoV = clamp(NoV, 0.0, 1.0);
        NoL = clamp(NoL, 0.0, 1.0);

        float diffusePDF = NoV / PI;

        vec3 diffuseBRDF = evaluateEON(mat.albedo, clamp(mat.roughness, 0.0, 1.0), NoL, NoV, dot(l, v));
        bsdf.rgb = coveredBase * diffuseShare * (1.0 - F_dielectric) * diffuseBRDF;
        bsdf.a = diffuseW * diffusePDF;

    } else if (rnd < cdf[1]) // SHEEN
    {
        // Draw a fresh visible facet after lobe selection so its conditional PDF is GGX.
        vec3 facetLocal = D_GGX_VNDF(viewLocal, sheenRoughness, sheenRoughness, surfacePair(SHEEN_DIRECTION, 6u));
        vec3 facet = normalize(toWorld(t, b, n, facetLocal));
        rayOutgoing = reflect(-rayIncoming, facet);

        vec3 v = normalize(rayOutgoing);
        vec3 l = normalize(rayIncoming);

        float NoV = dot(n, v);
        float NoL = dot(n, l);

        if (NoV <= 0. || NoL <= 0.) {
            return vec4(0.0);
        }

        NoL = clamp(NoL, 0.0, 1.0);

        vec3 sheenHalf = normalize(l + v);
        float D = D_GGX_Isotropic(n, sheenHalf, sheenRoughness);
        bsdf.rgb = opaqueDielectric * sheenReflectance * (D * sheenKernel(n, l, v, sheenHalf, sheenRoughness));
        bsdf.a = sheenW * pdfGGXVisibleReflection(NoL, sheenRoughness, D);

    } else if (rnd < cdf[2]) // SCATTER (SSS)
    {
        vec3 color = boundedReflectance(mat.subsurfaceColor == vec3(0.0) ? mat.albedo : mat.subsurfaceColor);
        float strength = baseShare * coveredBase * subsurfaceStrength;

        // The cosine of the diffuse entry cancels against its density.
        vec3 entry = cosineSampleHemisphere(n, surfacePair(DIFFUSE_DIRECTION, 4u));
        vec3 point = ray.point - n * NUDGE;
        float clearance = -map(point).dist;
        if (trace.isRefracted || clearance <= 0.0) {
            // No body to walk through: the path is already inside glass, or the shape is
            // thinner than the surface offset. Scatter from the surface instead.
            rayOutgoing = entry;
            return vec4(strength * color, subsurfaceW);
        }

        // The entire interior walk is local to this BSDF call.
        vec3 throughput;
        rayOutgoing = -entry;
        if (!subsurfaceWalk(color, mat.subsurfaceRadius, point, rayOutgoing, clearance, throughput)) return vec4(0.0);

        // The path resumes from the exit point. Seams can report a normal that faces the walk.
        vec3 exitNormal = calcNormal(point, rayOutgoing, -1.0);
        ray.normal = dot(exitNormal, rayOutgoing) > 0.0 ? exitNormal : rayOutgoing;
        ray.point = point + ray.normal * NUDGE;
        return vec4(strength * throughput, subsurfaceW);

    } else if (rnd < cdf[3]) // REFLECTION
    {
        rayOutgoing = reflect(-rayIncoming, h);

        vec3 v = normalize(rayOutgoing);
        vec3 l = normalize(rayIncoming);

        float NoV = dot(n, v);
        float NoL = dot(n, l);

        if (NoV <= 0. || NoL <= 0.) {
            return vec4(0.0);
        }

        NoV = clamp(NoV, 0.0, 1.0);
        NoL = clamp(NoL, 0.0, 1.0);
        vec3 reflectBRDF;
        float reflectPDF;
        if (mat.anisotropy == 0.0) {
            float D = D_GGX_Isotropic(n, h, mat.roughnessX);
            reflectBRDF = F * D * visibilityGGXCorrelated(NoV, NoL, mat.roughnessX);
            // l points back toward the camera/previous bounce that conditioned the sample.
            reflectPDF = pdfGGXVisibleReflection(NoL, mat.roughnessX, D);
        } else {
            vec2 slopeWidth = vec2(mat.roughnessX, mat.roughnessY);
            vec3 halfLocal = toLocal(t, b, n, h);
            vec3 localView = normalize(viewLocal);
            vec3 localLight = toLocal(t, b, n, v);
            float D = D_GGX_Anisotropic(halfLocal, slopeWidth);
            reflectBRDF = F * D * visibilityGGXCorrelated(localView, localLight, slopeWidth);
            reflectPDF = pdfGGXVisibleReflection(localView, slopeWidth, D);
        }

        vec3 specularTint = mat.specularTint == vec3(0.0) ? vec3(1.0) : boundedReflectance(mat.specularTint);
        bsdf.rgb = reflectBRDF * specularTint;
        bsdf.a = reflectW * reflectPDF;

    } else if (rnd < cdf[4]) // CLEARCOAT
    {
        rayOutgoing = reflect(-rayIncoming, h_clearcoat);

        vec3 v = normalize(rayOutgoing);
        vec3 l = normalize(rayIncoming);

        float NoV = dot(n, v);
        float NoL = dot(n, l);

        if (NoV <= 0. || NoL <= 0.) {
            return vec4(0.0);
        }

        NoV = clamp(NoV, 0.0, 1.0);
        NoL = clamp(NoL, 0.0, 1.0);
        float D = D_GGX_Isotropic(n, h_clearcoat, coatWidth);
        float visibility = visibilityGGXCorrelated(NoV, NoL, coatWidth);
        float reflection = clearcoatW * D * visibility * NoV;
        return vec4(vec3(reflection), clearcoatW * pdfGGXVisibleReflection(NoL, coatWidth, D));

    } else if (rnd < cdf[5]) // REFRACTION
    {
        float eta = iorIncident / iorTransmitted;
        vec3 incidentView = normalize(rayIncoming);
        rayOutgoing = eta == 1.0 ? -incidentView : refract(-incidentView, h, eta);
        if (dot(n, incidentView) <= 0.0 || dot(n, rayOutgoing) >= 0.0)
            return vec4(0.0);

        trace.isRefracted = !trace.isRefracted;
        trace.lastIOR = iorTransmitted;
        // At equal indices transmission is discrete and goes straight through.
        if (eta == 1.0) return vec4(baseShare * transmittance, refractW);

        vec2 slopeWidth = vec2(mat.roughnessX, mat.roughnessY);
        vec3 localView = toLocal(t, b, n, incidentView);
        vec3 localLight = toLocal(t, b, n, -rayOutgoing);
        float D = D_GGX_Anisotropic(toLocal(t, b, n, h), slopeWidth);
        float visibility = visibilityGGXCorrelated(localView, localLight, slopeWidth);

        float viewCosHalf = dot(incidentView, h);
        float lightCosHalf = abs(dot(rayOutgoing, h));
        // Rationalized form of eta * viewCosHalf - lightCosHalf from Snell's law.
        float halfDenom = ((eta - 1.0) * (eta + 1.0)) / (eta * viewCosHalf + lightCosHalf);
        float jacobian = lightCosHalf / (halfDenom * halfDenom);
        float halfPdf = ggxVisibleNormalPdfFactor(localView, slopeWidth) * D * viewCosHalf;

        // visibility includes 1 / (4 |n.view| |n.light|). eta² is for camera-path radiance.
        bsdf.rgb = transmittance * (4.0 * visibility * D * viewCosHalf * jacobian * eta * eta);
        bsdf.a = refractW * halfPdf * jacobian;
    } else {
        // Only a material with nothing to reflect, scatter or transmit gets here.
        rayOutgoing = vec3(0.0);
        return vec4(0.0);
    }

    bsdf.rgb *= baseShare * abs(dot(n, rayOutgoing));

    return bsdf;
}
