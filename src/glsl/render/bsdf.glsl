#include <lobes>
#include <glassBumps>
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

#ifdef SPLITS_LIGHT
    // Light from below the surface counts as matte.
    bounceMatte = lampMatte = vec3(rnd < cdf[0] || (rnd >= cdf[1] && rnd < cdf[2]));
#endif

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
#ifdef CHECKS_SUBSURFACE
        KeptPoint kept;
        vec3 start = point;
        bool leaves = subsurfaceWalk(color, s.mat.subsurfaceRadius, point, rayOutgoing, clearance, throughput, kept);
        // Check lights straight through the body, and from a point where the walk scattered.
        vec3 found = vec3(0.0);
        for (int i = 0; i < 2; i++) {
            bool through = i == 0;
            if (!through && !(kept.weight > 0.0)) break;
            vec3 weight = through ? vec3(1.0) : kept.throughput * (kept.total / kept.weight);
            found += weight * lightFromInside(through ? start : kept.point, through ? -n : vec3(0.0), kept.sigma,
                through ? clearance : kept.clearance, through ? THROUGH_LIGHT : WALK_LIGHT);
        }
        trace.walkLight = strength / s.subsurfaceW * found;
        if (!leaves) return vec4(0.0);
        trace.skyShare = walkShare(kept.last, kept.total > 0.0 ? vec3(0.0) : -n, rayOutgoing);
#else
        if (!subsurfaceWalk(color, s.mat.subsurfaceRadius, point, rayOutgoing, clearance, throughput)) return vec4(0.0);
#endif

        // The path resumes from the exit point. Seams can report a normal that faces the walk.
        vec3 exitNormal = calcNormal(point, rayOutgoing, -1.0);
        ray.normal = dot(exitNormal, rayOutgoing) > 0.0 ? exitNormal : rayOutgoing;
        ray.point = point + ray.normal * NUDGE;
        return vec4(strength * throughput, s.subsurfaceW);

    } else if (rnd < cdf[3]) // REFLECTION
    {
        vec3 facet = s.facet, F = s.F;
        rayOutgoing = normalize(reflect(-s.view, facet));
        if (rnd < cdf[2] + s.reflectW * s.metalSpread) {
            rayOutgoing = cosineSampleHemisphere(n, diffuseUV);
            facet = normalize(s.view + rayOutgoing);
            vec3 F_dielectric;
            baseReflectance(s, clamp(dot(s.view, facet), 0.0, 1.0), F_dielectric, F);
        }
        float NoL, NoV;
        bool lit = litFromAbove(s, rayOutgoing, NoL, NoV);
#ifdef GLASS
        if (s.roughGlass) {
            float escapes = lit ? escapeChance(s, rayOutgoing, true) : 0.0;
            if (bumpPair(0u).x >= escapes)
                return bounceBetweenBumps(s, s.baseShare * s.transmittingDielectric * s.F_dielectric / s.reflectW,
                    s.iorTransmitted, rayOutgoing, trace, reflects);
            vec4 lobe = reflectionLobe(s, rayOutgoing, NoL, NoV, s.facet, s.F, s.reflectW);
            return vec4(lobe.rgb / escapes, lobe.a);
        }
#endif
        if (!lit) return vec4(0.0);
        return reflectionLobe(s, rayOutgoing, NoL, NoV, facet, F, s.reflectW);

    } else if (rnd < cdf[4]) // CLEARCOAT
    {
        rayOutgoing = normalize(reflect(-s.view, s.coatFacet));
        float NoL, NoV;
        if (!litFromAbove(s, rayOutgoing, NoL, NoV)) return vec4(0.0);
        float cosHalf = clamp(dot(s.view, s.coatFacet), 0.0, 1.0);
        return clearcoatLobe(s, NoL, NoV, s.coatFacet, s.mat.clearcoat * coatReflectance(trace, cosHalf));

    } else if (rnd < cdf[5]) // REFRACTION
    {
        reflects = false;
        float iorTransmitted = s.iorTransmitted;
        vec3 transmittance = s.transmittingDielectric * (1.0 - s.F_dielectric);
#ifdef DISPERSIVE_GLASS
        // Reflections leave the path with all its colors. Only light that enters the glass gets one.
        if ((!trace.isRefracted || meetsNeighbor(trace)) && trace.wavelength == 0.0 && s.mat.dispersion > 0.0 && iorTransmitted != 1.0) {
            transmittance *= pickWavelength(shuffledPair(WAVELENGTH), trace.wavelength);
            iorTransmitted = iorAt(s.mat, trace.wavelength);
        }
#endif
        float eta = s.iorIncident / iorTransmitted;
        rayOutgoing = eta == 1.0 ? -s.view : refract(-s.view, s.facet, eta);
        vec3 carried = s.baseShare * transmittance / s.refractW;
#ifdef GLASS
        if (s.roughGlass && bumpPair(0u).x >= escapeChance(s, rayOutgoing, false))
            return bounceBetweenBumps(s, carried, iorTransmitted, rayOutgoing, trace, reflects);
#endif
        if (dot(n, s.view) <= 0.0 || dot(n, rayOutgoing) >= 0.0)
            return vec4(0.0);

        // Nothing else reaches this direction, so its density can stay 1. eta² is for camera-path radiance.
        crossSurface(trace, iorTransmitted);
        return vec4(carried * (eta * eta), 1.0);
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

#ifdef GLASS
    // Light can leave rough glass toward a lamp in many ways, so check the lamps on the other side.
    bool leaves = trace.isRefracted && !meetsNeighbor(trace) && s.roughGlass && ANY_DRAWN;
    if (leaves) {
        point = ray.point - ray.normal * (2.0 * surfaceEpsilon(ray.point));
        aim = aimThroughGlass(s, point);
    }
    if (s.roughGlass && (aim.checks || aim.share > 0.0)) s.glassLoss = extraBumps(s);
#endif

    // The caller finds out whether this light gets here. A bounce can reach the same light, so both
    // are divided by the combined density of the check and the bounce, and nothing counts twice.
    trace.checkFrom = point;
    trace.checkLight = vec3(0.0);
#ifdef CHECKS_SUBSURFACE
    trace.walkLight = vec3(0.0);
#endif
    if (ANY_DRAWN && aim.checks) {
        trace.checkToward = sampleLights(aim, DRAWN, point, shuffledPair(LIGHT_POINT));
        float density = lightsPdf(aim, DRAWN, point, trace.checkToward);
        // Leave out a direction that the density rules out, such as the back of a panel.
#ifdef GLASS
        if (leaves) {
            vec4 lobe = refractionLobe(s, trace.checkToward);
            if (density > 0.0) trace.checkLight = lobe.rgb / (lobe.a + density);
        } else
#endif
        if (density > 0.0) trace.checkLight = evaluateLobes(s, trace.checkToward, 1.0 - aim.share,
            density + (ANY_UNDRAWN ? aim.share * lightsPdf(aim, UNDRAWN, point, trace.checkToward) : 0.0)).rgb;
#ifdef SPLITS_LIGHT
        checkMatte = shareOf(matteLobe, trace.checkLight);
#endif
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
#ifdef CHECKS_SUBSURFACE
        trace.walkLight /= 1.0 - aim.share;
#endif
        if (!(bsdf.a > 0.0)) return bsdf;
    }
    float aimedDensity = ANY_UNDRAWN && reflects && aim.share > 0.0 ? aim.share * lightsPdf(aim, UNDRAWN, point, rayOutgoing) : 0.0;
    float checkDensity = ANY_DRAWN && reflects && aim.checks && !trace.hasBeenRefracted ? lightsPdf(aim, DRAWN, point, rayOutgoing) : 0.0;
    if (aimed) {
        if (aimedDensity <= 0.0) return vec4(0.0);
        vec4 all = evaluateLobes(s, rayOutgoing, 1.0 - aim.share, aimedDensity);
#ifdef SPLITS_LIGHT
        bounceMatte = lampMatte = shareOf(matteLobe, all.rgb);
#endif
        if (ANY_DRAWN && checkDensity > 0.0) {
            vec3 fromLamp = evaluateLobes(s, rayOutgoing, 1.0 - aim.share, aimedDensity + checkDensity).rgb;
            trace.lampShare = fromLamp / max(all.rgb, 1e-20);
#ifdef SPLITS_LIGHT
            lampMatte = shareOf(matteLobe, fromLamp);
#endif
        } else trace.lampShare = vec3(1.0);
        trace.facingWeight *= all.a;
        return vec4(all.rgb, all.a > 0.0 ? 1.0 : 0.0);
    }
    float density = (1.0 - aim.share) * bsdf.a + aimedDensity;
    trace.lampShare = vec3(density / (density + checkDensity));
#ifdef GLASS
    if (leaves && aim.checks) {
        float own = trace.isRefracted ? 1.0 : refractionLobe(s, rayOutgoing).a;
        trace.lampShare = vec3(trace.isRefracted ? 1.0 : own / max(own + lightsPdf(aim, DRAWN, point, rayOutgoing), 1e-20));
    }
#endif
#ifdef CHECKS_SUBSURFACE
    trace.lampShare *= trace.skyShare;
#endif
    trace.facingWeight *= bsdf.a / density;
    bsdf.a = density;
    return bsdf;
#else
    return sampleLobe(s, rnd, diffuseUV, rayOutgoing, ray, trace, reflects);
#endif
}
