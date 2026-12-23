#include <materialForm>
#include <lights>

struct Trace {
    bool isRefracted;
    bool hasBeenRefracted;
    float lastIOR;
#ifdef DISPERSIVE_GLASS
    float wavelength; // the one color that this path follows, or 0 while it carries all of them
#endif
    float facingWeight; // scales facing in the alpha channel, so aiming bounces doesn't change its average
#ifdef LIGHT_COUNT
    vec3 checkToward; // direction of the light check at this hit
    vec3 checkLight;  // share of the light from there that leaves along the path
    vec3 lampShare;   // scales a lamp that this bounce reaches, since the check already counts part of it
#endif
};

Trace newTrace() {
    Trace trace;
    trace.isRefracted = trace.hasBeenRefracted = false;
    trace.lastIOR = trace.facingWeight = 1.0;
#ifdef DISPERSIVE_GLASS
    trace.wavelength = 0.0;
#endif
#ifdef LIGHT_COUNT
    trace.checkToward = trace.checkLight = vec3(0.0);
    trace.lampShare = vec3(1.0);
#endif
    return trace;
}

#include <rayMarch>

#include <dispersion>
#include <bsdf>

#ifdef LIGHT_COUNT
// Light that the renderer's own lamps and suns send to a point, if nothing is in the way.
vec3 checkedLight(vec3 point, vec3 toward) {
    vec3 radiance;
    float lampDist = nearestLamp(point, toward, false, radiance);
    if (lampDist == NO_LAMP) radiance = sunDiscs(toward, false);
    if (radiance == vec3(0.0)) return radiance;
    float limit = min(lampDist - 2.0 * EPSILON, float(MAX_DIST));
    Ray ray = rayMarch(point, toward, limit, false);
    return ray.hit || (ray.steps >= MAX_STEPS && ray.dist < limit) ? vec3(0.0) : radiance;
}
#endif

vec4 pathTrace(vec3 rayOrigin, vec3 rayDirection) {

    Trace trace = newTrace();

    int steps = 0;
#ifdef DEBUG_DRAW_STEPS
    int marched = 0;
#endif
    float facingRatio = 0.0;
    float facingAlpha = 0.0;
    vec3 accumulate = vec3(0.0);
    vec3 throughput = vec3(1.0);

    vec3 mediumAbsorption = vec3(0.0);
#ifdef CLOUDY_GLASS
    float mediumCloudiness = 0.0;
#endif
    int bounce = 0;
    for (bounce = 0; bounce < MAX_SURFACE_HITS; bounce++) {
        sobolBounce = uint(bounce);
#ifdef LIGHT_COUNT
        // Lamps are not part of the scene's shapes. March only as far as the nearest one.
        vec3 lampRadiance;
        float lampDist = ANY_DRAWN ? nearestLamp(rayOrigin, rayDirection, bounce == 0, lampRadiance) : NO_LAMP;
        float limit = min(lampDist, float(MAX_DIST));
#else
        float limit = float(MAX_DIST);
#endif
#ifdef CLOUDY_GLASS
        // In cloudy glass, pick how far light gets before it scatters, and march no further.
        float scatterDist = 1e30;
        if (trace.isRefracted && mediumCloudiness > 0.0)
            scatterDist = -log(1.0 - shuffledPair(SCATTER_DISTANCE).x) / mediumCloudiness;
        limit = min(limit, scatterDist);
#endif
        Ray ray = rayMarch(rayOrigin, rayDirection, limit, true);
#ifdef LIGHT_COUNT
        // A lamp that touches a surface is in front of it.
        if (ray.dist > lampDist - 2.0 * EPSILON) ray.hit = false;
#endif
#ifdef DEBUG_DRAW_STEPS
        marched += ray.steps;
#endif

        // Attenuate the segment before collecting light at its endpoint.
        if (trace.isRefracted)
            throughput *= exp(-ray.dist * mediumAbsorption);

#ifdef CLOUDY_GLASS
        if (!ray.hit && ray.dist >= scatterDist) {
            // Scatter evenly in every direction. This counts as a hit, but adds nothing to facing.
            steps += ray.steps;
            rayOrigin += rayDirection * scatterDist;
            rayDirection = uniformSphere(surfacePair(DIFFUSE_DIRECTION, 4u));
#ifdef LIGHT_COUNT
            trace.lampShare = vec3(1.0);
#endif
            // Light only fades between scatters. The next surface decides whether the path goes on.
            continue;
        }
#endif

        if (!ray.hit) {
            // A march that used its whole step budget short of its limit never resolved.
            // Treat the path as absorbed rather than escaped. Other samples fill the pixel in.
            bool exhausted = ray.steps >= MAX_STEPS && ray.dist < limit;
#ifdef DEBUG_DRAW_EXHAUSTED
            if (exhausted) accumulate = vec3(1.0, 0.0, 1.0);
#endif
#ifdef LIGHT_COUNT
            if (!exhausted) accumulate += throughput * (lampDist < NO_LAMP ? trace.lampShare * lampRadiance
                : environment(rayDirection) + (ANY_DRAWN ? trace.lampShare * sunDiscs(rayDirection, bounce == 0) : vec3(0.0)));
#else
            if (!exhausted) accumulate += environment(rayDirection) * throughput;
#endif
            break;
        }

        float facing = dot(-rayDirection, ray.normal);
        facingRatio += facing;
        facingAlpha += trace.facingWeight * facing;

#ifdef DEBUG_DRAW_NORMALS
        accumulate = pow((ray.normal + 1.0) * 0.5, vec3(2.2));
        break;
#endif

#ifdef DEBUG_DRAW_FACING
        accumulate = vec3(facingRatio);
        break;
#endif

        if (trace.isRefracted)
            ray.normal = -ray.normal;

#ifdef MATERIAL_TAKES_HIT
        Material mat = getMaterial(Hit(ray.matID, ray.point, ray.normal, rayDirection,
            clamp(dot(-rayDirection, ray.normal), 0.0, 1.0), facingRatio, bounce, steps + ray.steps, trace.isRefracted));
#else
        Material mat = getMaterial(ray.matID, steps, facingRatio, ray.point, ray.normal);
#endif

#ifdef DEBUG_DRAW_MATIDS
        accumulate = mat.matID;
        break;
#endif

        // BSDF
        vec3 outDirection;
        vec3 outside = ray.point + ray.normal * (2.0 * surfaceEpsilon(ray.point));
        vec4 bsdf = BSDF(-rayDirection, outDirection, ray, mat, trace);

        // Emission
        accumulate += mat.emission * throughput;

#ifdef LIGHT_COUNT
        // A bounce off the last hit can't reach a lamp, so the check leaves it out as well.
        if (ANY_DRAWN && bounce + 1 < MAX_SURFACE_HITS && trace.checkLight != vec3(0.0))
            accumulate += throughput * trace.checkLight * checkedLight(outside, trace.checkToward);
#endif

        // A rejected BSDF sample ends the path after any emission at this hit.
        if (!(bsdf.a > 0.0)) break;
        throughput *= bsdf.rgb / bsdf.a;

        // An entry sets the medium for subsequent segments, including internal reflections.
        if (trace.isRefracted && !trace.hasBeenRefracted) {
            mediumAbsorption = (1.0 - boundedReflectance(mat.albedo)) * max(mat.absorptionCoefficient, 0.0);
#ifdef CLOUDY_GLASS
            mediumCloudiness = mat.cloudiness;
#endif
        }

        // Offset into the hemisphere of the outgoing ray, including internal reflections.
        rayDirection = outDirection;
        vec3 offsetNormal = dot(rayDirection, ray.normal) >= 0.0 ? ray.normal : -ray.normal;
        rayOrigin = ray.point + offsetNormal * (2.0 * surfaceEpsilon(ray.point));

        steps += ray.steps;

#ifndef DISABLE_RUSSIAN_ROULETTE
        float peak = max(throughput.r, max(throughput.g, throughput.b));
        if (!(peak > 0.0)) break;
        int surfaceHits = bounce + 1;
        if (surfaceHits >= ROULETTE_DEPTH && surfaceHits < MAX_SURFACE_HITS) {
            // Air surrounds the single tracked medium. Its entry radiance factor is
            // reversed on exit, so remove it only when estimating survival.
            float etaScale = trace.isRefracted ? trace.lastIOR * trace.lastIOR : 1.0;
            float survival = min(1.0, peak * etaScale);
#ifdef LIGHT_COUNT
            // Aimed bounces change how bright a path is, so they change its odds here. Weigh facing
            // by the odds the path would have had.
            trace.facingWeight = min(trace.facingWeight, peak * etaScale) / survival;
#endif
            if (survival < 1.0) {
                if (surfaceSample(PATH_ROULETTE, 2u) >= survival) break;
                throughput /= survival;
            }
        }
#endif
    }

#ifdef DEBUG_DRAW_STEPS
    // The macro's number is the step count drawn at full brightness. It is empty when set to true.
    int fullScale = DEBUG_DRAW_STEPS + 0;
    accumulate = vec3(min(float(marched) / float(fullScale > 0 ? fullScale : 512), 1.0));
#endif

    return vec4(accumulate, facingAlpha);
}
