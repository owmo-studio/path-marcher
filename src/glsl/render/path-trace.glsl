#include <materialForm>
#include <fogConstants>
#include <fog>
#include <lights>

#if defined(SUBSURFACE) && defined(LIGHT_COUNT)
#define CHECKS_SUBSURFACE
#endif

// Whether light that scattered on the way can find the sky in two ways.
#if defined(LIGHT_COUNT) && (defined(FOG) || defined(CHECKS_SUBSURFACE))
#define SHARES_SKY
#endif

struct Trace {
    bool isRefracted;
    bool hasBeenRefracted;
    float lastIOR;
#ifdef DISPERSIVE_GLASS
    float wavelength; // the one color that this path follows, or 0 while it carries all of them
#endif
    float facingWeight; // scales facing in the alpha channel, so aiming bounces doesn't change its average
#ifdef LIGHT_COUNT
    vec3 checkFrom;   // where the light check at this hit starts
    vec3 checkToward; // and its direction
    vec3 checkLight;  // share of the light from there that leaves along the path
    vec3 lampShare;   // scales a lamp that this bounce reaches, since the check already counts part of it
#ifdef SHARES_SKY
    float skyShare;   // the same for the sky, after a scatter in mist or inside a body
#endif
#ifdef CHECKS_SUBSURFACE
    vec3 walkLight;   // light that a check found from inside a body
#endif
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
    trace.checkFrom = trace.checkToward = trace.checkLight = vec3(0.0);
    trace.lampShare = vec3(1.0);
#ifdef SHARES_SKY
    trace.skyShare = 1.0;
#endif
#ifdef CHECKS_SUBSURFACE
    trace.walkLight = vec3(0.0);
#endif
#endif
    return trace;
}

#include <rayMarch>
#ifdef RECORDS_LANDING
#include <landing>
#endif
#include <splitLight>

#ifdef LIGHT_COUNT
// Light that the renderer's own lamps and suns send to a point, if nothing is in the way. Optionally
// include the sky that the scene draws.
vec3 checkedLight(vec3 point, vec3 toward, bool sky) {
    vec3 radiance;
    float lampDist = nearestLamp(point, toward, false, radiance);
    if (lampDist == NO_LAMP) radiance = sunDiscs(toward, false) + (sky ? environment(toward) : vec3(0.0));
    float limit = min(lampDist - 2.0 * EPSILON, float(MAX_DIST));
#ifdef FEATHERED_LIGHTS
    FeatheredLamps lamps = featheredLamps(point, toward, limit, false, vec3(0.0), true);
    if (radiance == vec3(0.0)) limit = lamps.farthest;
    if (limit <= 0.0) return radiance;
#else
    if (radiance == vec3(0.0)) return radiance;
#endif
    Ray ray = rayMarch(point, toward, limit, false);
    bool blocked = ray.hit || (ray.steps >= MAX_STEPS && ray.dist < limit);
#ifdef FEATHERED_LIGHTS
    if (blocked) return featheredLamps(point, toward, ray.dist + 2.0 * EPSILON, false, vec3(0.0), true).radiance;
#else
    if (blocked) return vec3(0.0);
#endif
#ifdef FOG
    radiance *= fogTransmittance(point, toward, limit);
#endif
#ifdef FEATHERED_LIGHTS
    radiance = lamps.radiance + lamps.through * radiance;
#endif
    return radiance;
}
#endif

#include <dispersion>
#include <bsdf>

#include <fogLight>

#ifdef CLOUDY_GLASS
// Milky glass scatters light hundreds of times, and thin sheets reflect it inside just as often. These have
// a limit of their own, so they don't use up the surface hits.
const int MAX_GLASS_EVENTS = 1024;
// The first few use evenly spread numbers, which cuts grain in thin haze. Later ones are quicker without.
const int EVEN_GLASS_EVENTS = 4;
#endif

#ifndef DISABLE_RUSSIAN_ROULETTE
// End paths at random in proportion to the light they have lost. The others carry what those had.
bool endsPath(inout vec3 throughput, inout Trace trace) {
    float peak = max(throughput.r, max(throughput.g, throughput.b));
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
        if (surfaceSample(PATH_ROULETTE, 2u) >= survival) return true;
        throughput /= survival;
    }
    return false;
}
#endif

vec4 pathTrace(vec3 rayOrigin, vec3 rayDirection) {

    Trace trace = newTrace();
#ifdef SPLITS_LIGHT
    clearSplit();
    cameraSees = SEES_BACKGROUND;
    matteShare = lampMatteShare = vec3(0.0);
#endif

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
    int glassEvents = 0;
#endif
    int bounce = 0;
#ifdef FOG
    // Follow what the camera ray sees through the fog, dimmed. Then follow the light from the mist in
    // front of it too. Choosing one of the two instead would skip surface samples at random, and their
    // even spread is what keeps surfaces clean.
    bool meetsMist = false;
    vec3 mistPoint, mistDirection;
    float mistThrough = 1.0; // how much the mist's light counts, and shows past feathered lamps
    int scatters = 0;
    for (int part = 0; part < 2; part++) {
    if (part == 1) {
        if (!meetsMist) break;
#if defined(DEBUG_DRAW_NORMALS) || defined(DEBUG_DRAW_FACING) || defined(DEBUG_DRAW_MATIDS)
        break; // these views show what the camera ray lands on
#endif
        trace = newTrace();
        trace.facingWeight = 0.0; // facing describes the surfaces, as if the air were clear
        facingRatio = 0.0;
        steps = 0;
        sobolBounce = MIST_PATH;
        rayOrigin = mistPoint;
        rayDirection = mistDirection;
        vec3 found = mistThrough * scatterInMist(rayOrigin, 0, trace, rayDirection);
        accumulate += found;
#ifdef SPLITS_LIGHT
        cameraSees = SEES_MIST;
        lightSplit.volume += found;
#endif
        throughput = mistThrough * FOG_COLOR;
        scatters = 1;
    }
    for (bounce = part; bounce < MAX_SURFACE_HITS; bounce++) {
        sobolBounce = uint(bounce) + uint(part) * MIST_PATH;
#else
    for (bounce = 0; bounce < MAX_SURFACE_HITS; bounce++) {
        sobolBounce = uint(bounce);
#endif
#ifdef CLOUDY_GLASS
        sobolBounce += uint(glassEvents);
        bool even = glassEvents < EVEN_GLASS_EVENTS;
#endif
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
            scatterDist = -log(1.0 - (even ? shuffledPair(SCATTER_DISTANCE) : randomPair(DEEP_DISTANCE)).x) / mediumCloudiness;
        limit = min(limit, scatterDist);
#endif
#ifdef FOG
        // Mist is one more thing in the way. Pick where this ray meets it, and march no further.
        // The camera ray marches on, since it follows both the mist and what is behind it.
        bool cameraRay = bounce == 0;
        float mistDist = cameraRay || trace.isRefracted ? 1e30
            : fogDistance(rayOrigin, rayDirection, shuffledPair(SCATTER_DISTANCE).x);
        limit = min(limit, mistDist);
#endif
        Ray ray = rayMarch(rayOrigin, rayDirection, limit, true);
#ifdef LIGHT_COUNT
        // A lamp that touches a surface is in front of it.
        if (ray.dist > lampDist - 2.0 * EPSILON) ray.hit = false;
#endif
#ifdef FOG
        if (cameraRay) {
            // Follow the mist in front of the surface more often than the ray meets it, and count it for less.
            // Mist then looks even instead of hit or miss. In the thinnest haze that would take longer than
            // it saves, so those rays follow it less often.
            float mist = 1.0 - fogTransmittance(rayOrigin, rayDirection, ray.dist);
            float chance = min(1.0, 2.0 * sqrt(mist)), random = shuffledPair(SCATTER_DISTANCE).x;
            meetsMist = random < chance;
            if (meetsMist) {
                mistDist = min(ray.dist, fogDistance(rayOrigin, rayDirection, random / chance * mist));
                mistThrough = mist / chance;
            }
        }
#endif
#ifdef FEATHERED_LIGHTS
#ifdef FOG
        // The path from the mist also starts behind these lamps.
        if (cameraRay) mistThrough *= featheredLamps(rayOrigin, rayDirection, mistDist, true, vec3(0.0), false).through;
#else
        const bool cameraRay = false;
#endif
        FeatheredLamps lamps = featheredLamps(rayOrigin, rayDirection, ray.dist + 2.0 * EPSILON, bounce == 0,
            trace.isRefracted ? mediumAbsorption : vec3(0.0), cameraRay);
        vec3 lampLight = throughput * trace.lampShare * lamps.radiance;
        accumulate += lampLight;
#ifdef SPLITS_LIGHT
        splitPath(lampLight, lampMatteShare);
#endif
        throughput *= lamps.through;
#endif
#ifdef DEBUG_DRAW_STEPS
        marched += ray.steps;
#endif

        // Attenuate the segment before collecting light at its endpoint.
        if (trace.isRefracted)
            throughput *= exp(-ray.dist * mediumAbsorption);

#ifdef CLOUDY_GLASS
        if (!ray.hit && ray.dist >= scatterDist) {
            // Scatter evenly in every direction. This adds nothing to facing.
            steps += ray.steps;
            rayOrigin += rayDirection * scatterDist;
            rayDirection = uniformSphere(even ? surfacePair(DIFFUSE_DIRECTION, 4u) : randomPair(DEEP_DIRECTION));
#ifdef LIGHT_COUNT
            trace.lampShare = vec3(1.0);
#endif
            if (++glassEvents >= MAX_GLASS_EVENTS) break;
#ifndef DISABLE_RUSSIAN_ROULETTE
            if (!even && endsPath(throughput, trace)) break;
#endif
            bounce--;
            continue;
        }
#endif

#ifdef FOG
        // A march that ran out of steps before the mist counts as absorbed below.
        if (cameraRay) {
            mistPoint = rayOrigin + rayDirection * mistDist;
            mistDirection = rayDirection;
            throughput *= fogTransmittance(rayOrigin, rayDirection, ray.dist);
        } else if (!ray.hit && mistDist <= limit && ray.dist >= limit) {
            // Light that has scattered as often as the scene allows is lost in the mist.
            if (scatters >= FOG_MAX_SCATTERS) break;
            steps += ray.steps;
            rayOrigin += rayDirection * mistDist;
            vec3 found = throughput * scatterInMist(rayOrigin, bounce, trace, rayDirection);
            accumulate += found;
#ifdef SPLITS_LIGHT
            splitPath(found, matteShare);
            lampMatteShare = matteShare;
#endif
            // Dark mist absorbs some paths, and the rest carry its color.
            float brightest = max(FOG_COLOR.r, max(FOG_COLOR.g, FOG_COLOR.b));
            if (surfaceSample(PATH_ROULETTE, 2u) >= brightest) break;
            float weight;
            if (stopsScattering(++scatters, weight)) break;
            throughput *= FOG_COLOR / brightest * weight;
            trace.facingWeight *= weight;
            continue;
        }
#endif

#ifdef STOPS_AT_LANDING
        if (!ray.hit) return vec4(0.0);
#endif
        if (!ray.hit) {
            // A march that used its whole step budget short of its limit never resolved.
            // Treat the path as absorbed rather than escaped. Other samples fill the pixel in.
            bool exhausted = ray.steps >= MAX_STEPS && ray.dist < limit;
#ifdef DEBUG_DRAW_EXHAUSTED
            if (exhausted) accumulate = vec3(1.0, 0.0, 1.0);
#endif
#ifdef LIGHT_COUNT
#ifdef SHARES_SKY
            float skyShare = trace.skyShare;
#else
            const float skyShare = 1.0;
#endif
            if (!exhausted) {
                vec3 sky = vec3(0.0), lamp;
                if (lampDist < NO_LAMP) lamp = trace.lampShare * lampRadiance;
                else {
                    sky = skyShare * environment(rayDirection);
                    lamp = ANY_DRAWN ? trace.lampShare * sunDiscs(rayDirection, bounce == 0) : vec3(0.0);
                }
                accumulate += throughput * (sky + lamp);
#ifdef SPLITS_LIGHT
                splitPath(throughput * sky, matteShare);
                splitPath(throughput * lamp, lampMatteShare);
#endif
            }
#else
            if (!exhausted) {
                vec3 sky = environment(rayDirection) * throughput;
                accumulate += sky;
#ifdef SPLITS_LIGHT
                splitPath(sky, matteShare);
#endif
            }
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
#ifdef RECORDS_LANDING
        if (bounce == 0) recordLanding(ray, mat, Hit(ray.matID, ray.point, ray.normal, rayDirection,
            clamp(dot(-rayDirection, ray.normal), 0.0, 1.0), facingRatio, bounce, steps + ray.steps, trace.isRefracted));
#endif
#ifdef STOPS_AT_LANDING
        return vec4(0.0); // this draw only fills passes that describe the surface here
#endif

#ifdef DEBUG_DRAW_MATIDS
        accumulate = mat.matID;
        break;
#endif

        // BSDF
        vec3 outDirection;
#ifdef SHARES_SKY
        trace.skyShare = 1.0;
#endif
        vec4 bsdf = BSDF(-rayDirection, outDirection, ray, mat, trace);

        // Emission
        vec3 emitted = mat.emission * throughput, checked = vec3(0.0), walked = vec3(0.0);
        accumulate += emitted;

#ifdef LIGHT_COUNT
        // A bounce off the last hit can't reach a lamp, so the check leaves it out as well.
        if (ANY_DRAWN && bounce + 1 < MAX_SURFACE_HITS && trace.checkLight != vec3(0.0)) {
            checked = throughput * trace.checkLight * checkedLight(trace.checkFrom, trace.checkToward, false);
            accumulate += checked;
        }
#ifdef CHECKS_SUBSURFACE
        if (bounce + 1 < MAX_SURFACE_HITS) {
            walked = throughput * trace.walkLight;
            accumulate += walked;
        }
#endif
#endif
#ifdef SPLITS_LIGHT
        splitHit(emitted, checked, walked, trace.isRefracted);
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
        if (surfaceHits >= ROULETTE_DEPTH && surfaceHits < MAX_SURFACE_HITS && endsPath(throughput, trace)) break;
#endif

#ifdef CLOUDY_GLASS
        // Reflections inside cloudy glass count as its events.
        if (mediumCloudiness > 0.0 && trace.isRefracted && trace.hasBeenRefracted) {
            if (++glassEvents >= MAX_GLASS_EVENTS) break;
            bounce--;
        }
#endif
    }
#ifdef FOG
    }
#endif

#ifdef DEBUG_DRAW_STEPS
    // The macro's number is the step count drawn at full brightness. It is empty when set to true.
    int fullScale = DEBUG_DRAW_STEPS + 0;
    accumulate = vec3(min(float(marched) / float(fullScale > 0 ? fullScale : 512), 1.0));
#endif

    return vec4(accumulate, facingAlpha);
}
