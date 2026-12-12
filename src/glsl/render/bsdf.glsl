#include <geometricAttenuation>
#include <normalDistribution>
#include <reflectance>
#include <diffuse>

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
    orthonormalBasis(n, t, b);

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
    float F_luma = clamp(luma(F), 0.0, 1.0);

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
    float reflectW = F_luma;
    vec3 transmittance = transmittingDielectric * (1.0 - F_dielectric);
    float refractW = transmittance.r; // Dielectric Fresnel is achromatic.

    float baseSum = diffuseW + sheenW + subsurfaceW + reflectW + refractW;
    float baseScale = baseShare / max(1.0, baseSum);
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

        // The entire interior walk is local to this BSDF call.
        float eta = iorIncident / iorTransmitted;
        vec3 refractRay = eta == 1.0 ? -rayIncoming : refract(-rayIncoming, h, eta);

        vec3 currentPos = ray.point + -ray.normal * NUDGE;
        vec3 currentDir = refractRay;
        float cumulativeDistance = 0.0;

        vec3 subsurfaceColor = mat.subsurfaceColor == vec3(0.0) ? mat.albedo : boundedReflectance(mat.subsurfaceColor);

        if (dot(currentDir, ray.normal) >= 0.0 || mat.subsurfaceThickness <= 0.0) {
            rayOutgoing = vec3(0.0);
            return vec4(0.0);
        }

        float fieldDistance = map(currentPos).dist;
        for (uint walkStep = 0u; cumulativeDistance < mat.subsurfaceThickness && walkStep < SSS_MAX_STEPS; walkStep++) {
            float stepLimit = min(SSS_STEP, mat.subsurfaceThickness - cumulativeDistance);
            float scatterDistance = stepLimit;
            if (mat.scatterCoefficient > 0.0) {
                // Exponential free flight: P(scatter before distance d) = 1 - exp(-sigma * d).
                scatterDistance = -log(max(1.0 - interiorSample(FLIGHT_DISTANCE, walkStep), 1e-30)) / mat.scatterCoefficient;
            }
            float travel = min(stepLimit, scatterDistance);
            Ray r = rayMarchStep(currentPos, currentDir, travel, fieldDistance);
            cumulativeDistance += r.dist;
            currentPos = r.point;

            if (r.hit) {

                // At an inside-to-outside crossing, GLSL refract needs the inward normal.
                vec3 exitDirection = eta == 1.0 ? currentDir : refract(currentDir, -r.normal, iorTransmitted / iorIncident);
                float cosThetaExit = clamp(dot(currentDir, r.normal), 0.0, 1.0);
                float fresnel = F_Dielectric(cosThetaExit, iorTransmitted, iorIncident);
                if (interiorSample(BOUNDARY_FRESNEL, walkStep) < fresnel || dot(exitDirection, r.normal) <= 0.0) {
                    currentDir = reflect(currentDir, r.normal);
                    // A fixed march step can finish beyond the surface. Restart just inside.
                    currentPos = r.point - r.normal * (map(r.point).dist + NUDGE);
                    fieldDistance = map(currentPos).dist;
                } else {
                    rayOutgoing = exitDirection;
                    ray.normal = r.normal;
                    ray.point = r.point + r.normal * NUDGE;
                    // The sampled free flight, phase and exit probabilities cancel in throughput.
                    // The walk crosses back into its starting medium, so the two IOR factors cancel too.
                    // Homogeneous absorption accumulates over every segment of the walk.
                    vec3 sigmaA = max(mat.absorptionCoefficient, 0.0) + max(mat.subsurfaceAbsorption, vec3(0.0));
                    vec3 attenuation = exp(-sigmaA * cumulativeDistance);
                    return vec4(baseShare * coveredBase * subsurfaceStrength * subsurfaceColor * attenuation, subsurfaceW);
                }
            } else if (scatterDistance < stepLimit) {
                vec3 scatterDirLocal = sampleHenyeyGreenstein(mat.anisotropy,
                    vec2(interiorSample(PHASE_DIRECTION, walkStep), interiorSample(PHASE_DIRECTION + 1u, walkStep)));
                vec3 tangent, bitTangent;
                orthonormalBasis(currentDir, tangent, bitTangent);
                currentDir = normalize(toWorld(tangent, bitTangent, currentDir, scatterDirLocal));
            }
        }

        // The distance or step budget ended inside the medium. No surface-to-surface sample exists.
        rayOutgoing = vec3(0.0);
        return vec4(0.0);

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
        // The remaining probability represents absorption.
        rayOutgoing = vec3(0.0);
        return vec4(0.0);
    }

    bsdf.rgb *= baseShare * abs(dot(n, rayOutgoing));

    return bsdf;
}
