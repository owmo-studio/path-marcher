#include <lobes>
#include <subsurface>
#include <aim>

// Pick one lobe and a direction from it. Returns the light it carries and its density.
vec4 sampleLobe(in Lobes s, float rnd, vec2 diffuseUV, out vec3 rayOutgoing, inout Ray ray, inout Trace trace, out bool reflects) {
    vec3 n = s.n;
    reflects = true;

    // Cumulative Distribution Function
    float cdf[6];
    cdf[0] = s.diffuseW;
    cdf[1] = cdf[0] + s.sheenW;
    cdf[2] = cdf[1] + s.subsurfaceW;
    cdf[3] = cdf[2] + s.reflectW;
    cdf[4] = cdf[3] + s.clearcoatW;
    cdf[5] = cdf[4] + s.refractW;

    if (rnd < cdf[0]) // DIFFUSE
    {
        rayOutgoing = cosineSampleHemisphere(n, diffuseUV);
        float NoL, NoV;
        if (!litFromAbove(s, rayOutgoing, NoL, NoV)) return vec4(0.0);
        return diffuseLobe(s, rayOutgoing, NoL, NoV);

    } else if (rnd < cdf[1]) // SHEEN
    {
        // Draw a fresh visible facet after lobe selection so its conditional PDF is GGX.
        vec3 facet = D_GGX_VNDF(s.viewLocal, s.sheenRoughness, s.sheenRoughness, surfacePair(SHEEN_DIRECTION, 6u));
        rayOutgoing = normalize(reflect(-s.view, normalize(toWorld(s.t, s.b, n, facet))));
        float NoL, NoV;
        if (!litFromAbove(s, rayOutgoing, NoL, NoV)) return vec4(0.0);
        return sheenLobe(s, rayOutgoing, NoL, NoV);

    } else if (rnd < cdf[2]) // SCATTER (SSS)
    {
        reflects = false;
        vec3 color = boundedReflectance(s.mat.subsurfaceColor == vec3(0.0) ? s.mat.albedo : s.mat.subsurfaceColor);
        float strength = s.baseShare * s.coveredBase * s.subsurfaceStrength;

        // The cosine of the diffuse entry cancels against its density.
        vec3 entry = cosineSampleHemisphere(n, diffuseUV);
        vec3 point = ray.point - n * NUDGE;
        float clearance = -map(point).dist;
        if (trace.isRefracted || clearance <= 0.0) {
            // No body to walk through: the path is already inside glass, or the shape is
            // thinner than the surface offset. Scatter from the surface instead.
            rayOutgoing = entry;
            return vec4(strength * color, s.subsurfaceW);
        }

        // The entire interior walk is local to this BSDF call.
        vec3 throughput;
        rayOutgoing = -entry;
        if (!subsurfaceWalk(color, s.mat.subsurfaceRadius, point, rayOutgoing, clearance, throughput)) return vec4(0.0);

        // The path resumes from the exit point. Seams can report a normal that faces the walk.
        vec3 exitNormal = calcNormal(point, rayOutgoing, -1.0);
        ray.normal = dot(exitNormal, rayOutgoing) > 0.0 ? exitNormal : rayOutgoing;
        ray.point = point + ray.normal * NUDGE;
        return vec4(strength * throughput, s.subsurfaceW);

    } else if (rnd < cdf[3]) // REFLECTION
    {
        rayOutgoing = normalize(reflect(-s.view, s.facet));
        float NoL, NoV;
        if (!litFromAbove(s, rayOutgoing, NoL, NoV)) return vec4(0.0);
        return reflectionLobe(s, rayOutgoing, NoL, NoV, s.facet, s.F, s.reflectW);

    } else if (rnd < cdf[4]) // CLEARCOAT
    {
        rayOutgoing = normalize(reflect(-s.view, s.coatFacet));
        float NoL, NoV;
        if (!litFromAbove(s, rayOutgoing, NoL, NoV)) return vec4(0.0);
        return clearcoatLobe(s, rayOutgoing, NoL, NoV, s.coatFacet, s.clearcoatW);

    } else if (rnd < cdf[5]) // REFRACTION
    {
        reflects = false;
        float iorTransmitted = s.iorTransmitted;
        vec3 transmittance = s.transmittingDielectric * (1.0 - s.F_dielectric);
#ifdef DISPERSIVE_GLASS
        // Reflections leave the path with all its colors. Only light that enters the glass gets one.
        if (!trace.isRefracted && trace.wavelength == 0.0 && s.mat.dispersion > 0.0 && iorTransmitted != 1.0) {
            transmittance *= pickWavelength(shuffledPair(WAVELENGTH), trace.wavelength);
            iorTransmitted = iorAt(s.mat, trace.wavelength);
        }
#endif
        float eta = s.iorIncident / iorTransmitted;
        rayOutgoing = eta == 1.0 ? -s.view : refract(-s.view, s.facet, eta);
        if (dot(n, s.view) <= 0.0 || dot(n, rayOutgoing) >= 0.0)
            return vec4(0.0);

        trace.isRefracted = !trace.isRefracted;
        trace.lastIOR = iorTransmitted;
        // At equal indices transmission is discrete and goes straight through.
        if (eta == 1.0) return vec4(s.baseShare * transmittance, s.refractW);

        vec2 slopeWidth = vec2(s.mat.roughnessX, s.mat.roughnessY);
        vec3 localView = toLocal(s.t, s.b, n, s.view);
        vec3 localLight = toLocal(s.t, s.b, n, -rayOutgoing);
        float D = D_GGX_Anisotropic(toLocal(s.t, s.b, n, s.facet), slopeWidth);
        float visibility = visibilityGGXCorrelated(localView, localLight, slopeWidth);

        float viewCosHalf = dot(s.view, s.facet);
        float lightCosHalf = abs(dot(rayOutgoing, s.facet));
        // Rationalized form of eta * viewCosHalf - lightCosHalf from Snell's law.
        float halfDenom = ((eta - 1.0) * (eta + 1.0)) / (eta * viewCosHalf + lightCosHalf);
        float jacobian = lightCosHalf / (halfDenom * halfDenom);
        float halfPdf = ggxVisibleNormalPdfFactor(localView, slopeWidth) * D * viewCosHalf;

        // visibility includes 1 / (4 |n.view| |n.light|). eta² is for camera-path radiance.
        float cosine = abs(dot(n, rayOutgoing));
        vec3 btdf = transmittance * (4.0 * visibility * D * viewCosHalf * jacobian * eta * eta);
        return vec4(s.baseShare * btdf * cosine, s.refractW * halfPdf * jacobian);
    }

    // Only a material with nothing to reflect, scatter or transmit gets here.
    rayOutgoing = vec3(0.0);
    return vec4(0.0);
}

vec4 BSDF(vec3 rayIncoming, out vec3 rayOutgoing, inout Ray ray, in Material mat, inout Trace trace) {
    trace.hasBeenRefracted = trace.isRefracted;
    Lobes s = prepareLobes(rayIncoming, ray, mat, trace);
    float rnd = surfaceSample(LOBE_SELECTION, 2u);
    vec2 diffuseUV = surfacePair(DIFFUSE_DIRECTION, 4u);
    bool reflects;

#ifdef LIGHT_COUNT
    // Judge lights from where the next segment starts, just above the surface.
    vec3 point = ray.point + ray.normal * (2.0 * surfaceEpsilon(ray.point));
    Aim aim = aimAtLights(s, point);
    if (trace.isRefracted) {
        aim.share = 0.0;
        aim.checks = false;
    }

    // The caller finds out whether this light gets here. A bounce can reach the same light, so both
    // are divided by the combined density of the check and the bounce, and nothing counts twice.
    trace.checkLight = vec3(0.0);
    if (ANY_DRAWN && aim.checks) {
        trace.checkToward = sampleLights(aim, DRAWN, point, shuffledPair(LIGHT_POINT));
        float density = lightsPdf(aim, DRAWN, point, trace.checkToward);
        // Leave out a direction that the density rules out, such as the back of a panel.
        if (density > 0.0) trace.checkLight = evaluateLobes(s, trace.checkToward, 1.0 - aim.share,
            density + (ANY_UNDRAWN ? aim.share * lightsPdf(aim, UNDRAWN, point, trace.checkToward) : 0.0)).rgb;
    }

    // Aimed bounces carry every reflecting lobe at once, so a highlight is found as often as matte
    // light. The rest pick one lobe as usual. Either way the light is divided by the combined density
    // of both ways to reach its direction, which keeps the average the same. The first number of the
    // direction pair decides, so both kinds of bounce stay evenly spread.
    bool aimed = ANY_UNDRAWN && diffuseUV.x < aim.share;
    vec4 bsdf;
    if (aimed) {
        rayOutgoing = sampleLights(aim, UNDRAWN, point, vec2(diffuseUV.x / aim.share, diffuseUV.y));
        reflects = true;
    } else {
        diffuseUV.x = (diffuseUV.x - aim.share) / (1.0 - aim.share);
        bsdf = sampleLobe(s, rnd, diffuseUV, rayOutgoing, ray, trace, reflects);
        if (!(bsdf.a > 0.0)) return bsdf;
    }
    float aimedDensity = ANY_UNDRAWN && reflects && aim.share > 0.0 ? aim.share * lightsPdf(aim, UNDRAWN, point, rayOutgoing) : 0.0;
    float checkDensity = ANY_DRAWN && reflects && aim.checks ? lightsPdf(aim, DRAWN, point, rayOutgoing) : 0.0;
    if (aimed) {
        if (aimedDensity <= 0.0) return vec4(0.0);
        vec4 all = evaluateLobes(s, rayOutgoing, 1.0 - aim.share, aimedDensity);
        if (ANY_DRAWN && checkDensity > 0.0)
            trace.lampShare = evaluateLobes(s, rayOutgoing, 1.0 - aim.share, aimedDensity + checkDensity).rgb / max(all.rgb, 1e-20);
        else trace.lampShare = vec3(1.0);
        trace.facingWeight *= all.a;
        return vec4(all.rgb, all.a > 0.0 ? 1.0 : 0.0);
    }
    float density = (1.0 - aim.share) * bsdf.a + aimedDensity;
    trace.lampShare = vec3(density / (density + checkDensity));
    trace.facingWeight *= bsdf.a / density;
    bsdf.a = density;
    return bsdf;
#else
    return sampleLobe(s, rnd, diffuseUV, rayOutgoing, ray, trace, reflects);
#endif
}
