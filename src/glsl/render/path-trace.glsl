struct Trace {
    bool isRefracted;
    bool hasBeenRefracted;
    float lastIOR;
    float facingWeight; // scales facing in the alpha channel, so aiming bounces doesn't change its average
};

Trace newTrace() { return Trace(false, false, 1.0, 1.0); }

#include <materialForm>
#include <rayMarch>

#include <bsdf>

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
    int bounce = 0;
    for (bounce = 0; bounce < MAX_SURFACE_HITS; bounce++) {
        sobolBounce = uint(bounce);
        Ray ray = rayMarch(rayOrigin, rayDirection);
#ifdef DEBUG_DRAW_STEPS
        marched += ray.steps;
#endif

        // Attenuate the segment before collecting light at its endpoint.
        if (trace.isRefracted)
            throughput *= exp(-ray.dist * mediumAbsorption);

        if (!ray.hit) {
            // A march that used its whole step budget short of MAX_DIST never resolved.
            // Treat the path as absorbed rather than escaped. Other samples fill the pixel in.
            bool exhausted = ray.steps >= MAX_STEPS && ray.dist < float(MAX_DIST);
#ifdef DEBUG_DRAW_EXHAUSTED
            if (exhausted) accumulate = vec3(1.0, 0.0, 1.0);
#endif
            if (!exhausted) accumulate += environment(rayDirection) * throughput;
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
        vec4 bsdf = BSDF(-rayDirection, outDirection, ray, mat, trace);

        // Emission
        accumulate += mat.emission * throughput;

        // A rejected BSDF sample ends the path after any emission at this hit.
        if (!(bsdf.a > 0.0)) break;
        throughput *= bsdf.rgb / bsdf.a;

        // An entry sets the medium for subsequent segments, including internal reflections.
        if (trace.isRefracted && !trace.hasBeenRefracted)
            mediumAbsorption = (1.0 - boundedReflectance(mat.albedo)) * max(mat.absorptionCoefficient, 0.0);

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
#ifdef SUN_COUNT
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
