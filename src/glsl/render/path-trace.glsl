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
#ifdef KEEPS_PIECES
    bool touches; // whether the last hit was where another shape touches the glass around the path, without any air
#endif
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
#ifdef KEEPS_PIECES
    trace.touches = false;
#endif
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

// Whether the path came through glass to another shape that touches it, so that what follows isn't air.
bool meetsNeighbor(in Trace trace) {
#ifdef KEEPS_PIECES
    return trace.touches;
#else
    return false;
#endif
}

#include <rayMarch>
#ifdef RECORDS_LANDING
#include <landing>
#endif
#include <splitLight>

#ifdef LIGHT_COUNT
// A look from a point toward the renderer's own lamps and suns, to see whether anything is in the way.
struct LightCheck {
    vec3 point, toward;
    float limit;    // how far to march
    vec3 radiance;  // what arrives if the way is clear
#ifdef FEATHERED_LIGHTS
    FeatheredLamps lamps;
#endif
};

// Prepare a check. It can include the sky that the scene draws. Returns whether it takes a march to find out.
bool startCheck(out LightCheck check, vec3 point, vec3 toward, bool sky) {
    check.point = point;
    check.toward = toward;
    float lampDist = nearestLamp(point, toward, false, check.radiance);
    if (lampDist == NO_LAMP) check.radiance = sunDiscs(toward, false) + (sky || CHECKS_SKY ? environment(toward) : vec3(0.0));
    check.limit = min(lampDist - 2.0 * EPSILON, float(MAX_DIST));
#ifdef FEATHERED_LIGHTS
    check.lamps = featheredLamps(point, toward, check.limit, false, vec3(0.0), true);
    if (check.radiance == vec3(0.0)) check.limit = check.lamps.farthest;
    return check.limit > 0.0;
#else
    return check.radiance != vec3(0.0);
#endif
}

// Light that arrives, given what the march came to.
vec3 finishCheck(LightCheck check, Ray ray) {
    bool blocked = ray.hit || (ray.steps >= MAX_STEPS && ray.dist < check.limit);
#ifdef FEATHERED_LIGHTS
    if (blocked) return featheredLamps(check.point, check.toward, ray.dist + 2.0 * EPSILON, false, vec3(0.0), true).radiance;
#else
    if (blocked) return vec3(0.0);
#endif
    vec3 radiance = check.radiance;
#ifdef FOG
    radiance *= fogTransmittance(check.point, check.toward, check.limit);
#endif
#ifdef FEATHERED_LIGHTS
    radiance = check.lamps.radiance + check.lamps.through * radiance;
#endif
    return radiance;
}

// Do a whole check at once.
vec3 checkedLight(vec3 point, vec3 toward, bool sky) {
    LightCheck check;
    if (!startCheck(check, point, toward, sky)) return check.radiance;
    return finishCheck(check, rayMarch(point, toward, check.limit, false));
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
// In glass like milk, some light would wander far longer than that and get lost. So let it scatter more and more
// rarely after a while, which sends it out not far from where it would have come out.
const float THINS_AFTER = 256.0, HALVES_EVERY = 128.0;
#endif

#ifdef KEEPS_PIECES
// Light goes straight on between touching pieces of glass that bend it equally. A path can cross this many.
const int MAX_GLASS_CROSSINGS = 1024;

// Whether nothing happens to light that crosses into this material from the glass it's in.
bool goesStraightInto(in Material mat, in Trace trace) {
    float ior = mat.ior;
#ifdef DISPERSIVE_GLASS
    if (trace.wavelength > 0.0) ior = iorAt(mat, trace.wavelength);
    else if (mat.dispersion > 0.0) return false;
#endif
    return ior == trace.lastIOR && mat.transmission >= 1.0 && mat.metallic <= 0.0 && mat.clearcoat <= 0.0 && mat.emission == vec3(0.0);
}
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

// A path on its way through the scene, with everything it needs to go on after a march.
struct Path {
    vec3 origin, direction; // the ray to march next
    float limit;            // and how far
    vec3 light;             // what the path has collected
    vec3 throughput;        // and the share of further light that it brings back
    Trace trace;
    int bounce, steps;
    float facingRatio, facingAlpha;
    vec3 mediumAbsorption;
#ifdef KEEPS_PIECES
    int crossings;          // how often it went straight from one piece of glass into another
#endif
#ifdef LIGHT_COUNT
    float lampDist;         // the nearest lamp on this ray
    vec3 lampRadiance;
    vec3 checkWeight;       // how much a light check from the last hit counts, or 0 if there is none left to do
#endif
#ifdef CLOUDY_GLASS
    float mediumCloudiness, scatterDist;
    int glassEvents;
#endif
#ifdef FOG
    // Follow what the camera ray sees through the fog, dimmed. Then follow the light from the mist in
    // front of it too. Choosing one of the two instead would skip surface samples at random, and their
    // even spread is what keeps surfaces clean.
    bool meetsMist, fromMist;
    vec3 mistPoint, mistDirection;
    float mistDist;
    float mistThrough;      // how much the mist's light counts, and shows past feathered lamps
    int scatters;
#endif
#ifdef DEBUG_DRAW_STEPS
    int marched;
#endif
};

// Prepare the next ray: pick its random numbers and how far it can go.
void aimPath(inout Path path) {
    sobolBounce = uint(path.bounce);
#ifdef FOG
    if (path.fromMist) sobolBounce += MIST_PATH;
#endif
#ifdef CLOUDY_GLASS
    sobolBounce += uint(path.glassEvents);
    bool even = path.glassEvents < EVEN_GLASS_EVENTS;
#endif
#ifdef LIGHT_COUNT
    // Lamps are not part of the scene's shapes. March only as far as the nearest one.
    path.lampDist = ANY_DRAWN ? nearestLamp(path.origin, path.direction, path.bounce == 0, path.lampRadiance) : NO_LAMP;
    path.limit = min(path.lampDist, float(MAX_DIST));
#else
    path.limit = float(MAX_DIST);
#endif
#ifdef CLOUDY_GLASS
    // In cloudy glass, pick how far light gets before it scatters, and march no further.
    path.scatterDist = 1e30;
    if (path.trace.isRefracted && path.mediumCloudiness > 0.0)
        path.scatterDist = -log(1.0 - (even ? shuffledPair(SCATTER_DISTANCE) : randomPair(DEEP_DISTANCE)).x) / path.mediumCloudiness
            * exp2(max(float(path.glassEvents) - THINS_AFTER, 0.0) / HALVES_EVERY);
    path.limit = min(path.limit, path.scatterDist);
#endif
#ifdef FOG
    // Mist is one more thing in the way. Pick where this ray meets it, and march no further.
    // The camera ray marches on, since it follows both the mist and what is behind it.
    path.mistDist = path.bounce == 0 || path.trace.isRefracted ? 1e30
        : fogDistance(path.origin, path.direction, shuffledPair(SCATTER_DISTANCE).x);
    path.limit = min(path.limit, path.mistDist);
#endif
}

Path startPath(vec3 rayOrigin, vec3 rayDirection) {
    Path path;
    path.origin = rayOrigin;
    path.direction = rayDirection;
    path.light = path.mediumAbsorption = vec3(0.0);
    path.throughput = vec3(1.0);
    path.trace = newTrace();
#ifdef SPLITS_LIGHT
    startSplit();
#endif
    path.bounce = path.steps = 0;
    path.facingRatio = path.facingAlpha = 0.0;
#ifdef KEEPS_PIECES
    path.crossings = 0;
#endif
#ifdef LIGHT_COUNT
    path.lampRadiance = path.checkWeight = vec3(0.0);
#endif
#ifdef CLOUDY_GLASS
    path.mediumCloudiness = 0.0;
    path.glassEvents = 0;
#endif
#ifdef FOG
    path.meetsMist = path.fromMist = false;
    path.mistPoint = path.mistDirection = vec3(0.0);
    path.mistThrough = 1.0;
    path.scatters = 0;
#endif
#ifdef DEBUG_DRAW_STEPS
    path.marched = 0;
#endif
    return path;
}

// Take on what the inside of a material does to light.
void enterMedium(inout Path path, in Material mat) {
    path.mediumAbsorption = (1.0 - boundedReflectance(mat.albedo)) * max(mat.absorptionCoefficient, 0.0);
#ifdef CLOUDY_GLASS
    path.mediumCloudiness = mat.cloudiness;
#endif
}

// The sky that a ray ends in.
vec3 skyAlong(in Path path) {
    isCameraRay = path.bounce == 0;
    vec3 sky = environment(path.direction);
    isCameraRay = false;
    return sky;
}

// Collect the light at the end of a ray and turn the path there. Returns whether it goes on. The light check from
// there is left to do.
bool turnPath(inout Path path, Ray ray) {
#ifdef CLOUDY_GLASS
    bool even = path.glassEvents < EVEN_GLASS_EVENTS;
#endif
#ifdef LIGHT_COUNT
    // A lamp that touches a surface is in front of it.
    if (ray.dist > path.lampDist - 2.0 * EPSILON) ray.hit = false;
#endif
#ifdef FOG
    bool cameraRay = path.bounce == 0;
    if (cameraRay) {
        // Follow the mist in front of the surface more often than the ray meets it, and count it for less.
        // Mist then looks even instead of hit or miss. In the thinnest haze that would take longer than
        // it saves, so those rays follow it less often.
        float mist = 1.0 - fogTransmittance(path.origin, path.direction, ray.dist);
        float chance = min(1.0, 2.0 * sqrt(mist)), random = shuffledPair(SCATTER_DISTANCE).x;
        path.meetsMist = random < chance;
        if (path.meetsMist) {
            path.mistDist = min(ray.dist, fogDistance(path.origin, path.direction, random / chance * mist));
            path.mistThrough = mist / chance;
        }
    }
#endif
#ifdef FEATHERED_LIGHTS
#ifdef FOG
    // The path from the mist also starts behind these lamps.
    if (cameraRay) path.mistThrough *= featheredLamps(path.origin, path.direction, path.mistDist, true, vec3(0.0), false).through;
#else
    const bool cameraRay = false;
#endif
    FeatheredLamps lamps = featheredLamps(path.origin, path.direction, ray.dist + 2.0 * EPSILON, path.bounce == 0,
        path.trace.isRefracted ? path.mediumAbsorption : vec3(0.0), cameraRay);
    vec3 lampLight = path.throughput * path.trace.lampShare * lamps.radiance;
    path.light += lampLight;
#ifdef SPLITS_LIGHT
    splitPath(lampLight, lampMatteShare);
#endif
    path.throughput *= lamps.through;
#endif
#ifdef DEBUG_DRAW_STEPS
    path.marched += ray.steps;
#endif

    // Attenuate the segment before collecting light at its endpoint.
    if (path.trace.isRefracted)
        path.throughput *= exp(-ray.dist * path.mediumAbsorption);

#ifdef CLOUDY_GLASS
    if (!ray.hit && ray.dist >= path.scatterDist) {
        // Scatter evenly in every direction. This adds nothing to facing.
        path.steps += ray.steps;
        path.origin += path.direction * path.scatterDist;
        path.direction = uniformSphere(even ? surfacePair(DIFFUSE_DIRECTION, 4u) : randomPair(DEEP_DIRECTION));
#ifdef LIGHT_COUNT
        path.trace.lampShare = vec3(1.0);
#endif
        if (++path.glassEvents >= MAX_GLASS_EVENTS) return false;
#ifndef DISABLE_RUSSIAN_ROULETTE
        if (!even && endsPath(path.throughput, path.trace)) return false;
#endif
        path.bounce--;
        return true;
    }
#endif

#ifdef FOG
    // A march that ran out of steps before the mist counts as absorbed below.
    if (cameraRay) {
        path.mistPoint = path.origin + path.direction * path.mistDist;
        path.mistDirection = path.direction;
        path.throughput *= fogTransmittance(path.origin, path.direction, ray.dist);
    } else if (!ray.hit && path.mistDist <= path.limit && ray.dist >= path.limit) {
        // Light that has scattered as often as the scene allows is lost in the mist.
        if (path.scatters >= FOG_MAX_SCATTERS) return false;
        path.steps += ray.steps;
        path.origin += path.direction * path.mistDist;
        vec3 found = path.throughput * scatterInMist(path.origin, path.bounce, path.trace, path.direction);
        path.light += found;
#ifdef SPLITS_LIGHT
        splitPath(found, matteShare);
        lampMatteShare = matteShare;
#endif
        // Dark mist absorbs some paths, and the rest carry its color.
        float brightest = max(FOG_COLOR.r, max(FOG_COLOR.g, FOG_COLOR.b));
        if (surfaceSample(PATH_ROULETTE, 2u) >= brightest) return false;
        float weight;
        if (stopsScattering(++path.scatters, weight)) return false;
        path.throughput *= FOG_COLOR / brightest * weight;
        path.trace.facingWeight *= weight;
        return true;
    }
#endif

#ifdef STOPS_AT_LANDING
    if (!ray.hit) return false;
#endif
    if (!ray.hit) {
        // A march that used its whole step budget short of its limit never resolved.
        // Treat the path as absorbed rather than escaped. Other samples fill the pixel in.
        bool exhausted = ray.steps >= MAX_STEPS && ray.dist < path.limit;
#ifdef DEBUG_DRAW_EXHAUSTED
        if (exhausted) path.light = vec3(1.0, 0.0, 1.0);
#endif
#ifdef LIGHT_COUNT
#ifdef SHARES_SKY
        float skyShare = path.trace.skyShare;
#else
        const float skyShare = 1.0;
#endif
        if (!exhausted) {
            vec3 sky = vec3(0.0), lamp;
            if (path.lampDist < NO_LAMP) lamp = path.trace.lampShare * path.lampRadiance;
            else {
                sky = (CHECKS_SKY ? path.trace.lampShare : vec3(skyShare)) * skyAlong(path);
                lamp = ANY_DRAWN ? path.trace.lampShare * sunDiscs(path.direction, path.bounce == 0) : vec3(0.0);
            }
            path.light += path.throughput * (sky + lamp);
#ifdef SPLITS_LIGHT
            splitPath(path.throughput * sky, CHECKS_SKY ? lampMatteShare : matteShare);
            splitPath(path.throughput * lamp, lampMatteShare);
#endif
        }
#else
        if (!exhausted) {
            vec3 sky = skyAlong(path) * path.throughput;
            path.light += sky;
#ifdef SPLITS_LIGHT
            splitPath(sky, matteShare);
#endif
        }
#endif
        return false;
    }

    float facing = dot(-path.direction, ray.normal);
    path.facingRatio += facing;
    path.facingAlpha += path.trace.facingWeight * facing;

#ifdef DEBUG_DRAW_NORMALS
    path.light = pow((ray.normal + 1.0) * 0.5, vec3(2.2));
    return false;
#endif

#ifdef DEBUG_DRAW_FACING
    path.light = vec3(path.facingRatio);
    return false;
#endif

    if (path.trace.isRefracted)
        ray.normal = -ray.normal;

#ifdef MATERIAL_TAKES_HIT
    Material mat = getMaterial(Hit(ray.matID, ray.point, ray.normal, path.direction,
        clamp(dot(-path.direction, ray.normal), 0.0, 1.0), path.facingRatio, path.bounce, path.steps + ray.steps, path.trace.isRefracted));
#else
    Material mat = getMaterial(ray.matID, path.steps, path.facingRatio, ray.point, ray.normal);
#endif
#ifdef RECORDS_LANDING
    if (path.bounce == 0) recordLanding(ray, mat, Hit(ray.matID, ray.point, ray.normal, path.direction,
        clamp(dot(-path.direction, ray.normal), 0.0, 1.0), path.facingRatio, path.bounce, path.steps + ray.steps, path.trace.isRefracted));
#endif
#ifdef STOPS_AT_LANDING
    return false; // this draw only fills passes that describe the surface here
#endif

#ifdef DEBUG_DRAW_MATIDS
    path.light = mat.matID;
    return false;
#endif

#ifdef KEEPS_PIECES
    path.trace.touches = ray.touches;
    if (ray.touches) {
        if (ray.goesOn || goesStraightInto(mat, path.trace)) {
            // This is no surface to the path, so it doesn't count as a hit.
            path.facingRatio -= facing;
            path.facingAlpha -= path.trace.facingWeight * facing;
            path.steps += ray.steps;
            path.origin = ray.point;
            if (!ray.goesOn) {
                path.origin -= ray.normal * (2.0 * surfaceEpsilon(ray.point));
                enterMedium(path, mat);
            }
#ifdef CLOUDY_GLASS
            path.glassEvents++; // the next scatter needs numbers of its own
#endif
            path.bounce--;
            return ++path.crossings < MAX_GLASS_CROSSINGS;
        }
        // Light spreads less inside glass and is brighter there. What glows looks the same as with air between.
        mat.emission *= path.trace.lastIOR * path.trace.lastIOR;
    }
#endif

    // BSDF
    vec3 outDirection;
#ifdef SHARES_SKY
    path.trace.skyShare = 1.0;
#endif
    vec4 bsdf = BSDF(-path.direction, outDirection, ray, mat, path.trace);

    // Emission
    vec3 emitted = mat.emission * path.throughput, walked = vec3(0.0);
    path.light += emitted;

#ifdef LIGHT_COUNT
    // A bounce off the last hit can't reach a lamp, so the check leaves it out as well.
    if (ANY_DRAWN && path.bounce + 1 < MAX_SURFACE_HITS) path.checkWeight = path.throughput * path.trace.checkLight;
#ifdef CHECKS_SUBSURFACE
    if (path.bounce + 1 < MAX_SURFACE_HITS) {
        walked = path.throughput * path.trace.walkLight;
        path.light += walked;
    }
#endif
#endif
#ifdef SPLITS_LIGHT
    splitHit(emitted, walked, path.trace.isRefracted);
#endif

    // A rejected BSDF sample ends the path after any emission at this hit.
    if (!(bsdf.a > 0.0)) return false;
    path.throughput *= bsdf.rgb / bsdf.a;

    // An entry sets the medium for subsequent segments, including internal reflections.
    bool enters = path.trace.isRefracted && !path.trace.hasBeenRefracted;
    if (meetsNeighbor(path.trace)) enters = dot(outDirection, ray.normal) < 0.0;
    if (enters) enterMedium(path, mat);

    // Offset into the hemisphere of the outgoing ray, including internal reflections.
    path.direction = outDirection;
    vec3 offsetNormal = dot(path.direction, ray.normal) >= 0.0 ? ray.normal : -ray.normal;
    path.origin = ray.point + offsetNormal * (2.0 * surfaceEpsilon(ray.point));

    path.steps += ray.steps;

#ifndef DISABLE_RUSSIAN_ROULETTE
    float peak = max(path.throughput.r, max(path.throughput.g, path.throughput.b));
    if (!(peak > 0.0)) return false;
    int surfaceHits = path.bounce + 1;
    if (surfaceHits >= ROULETTE_DEPTH && surfaceHits < MAX_SURFACE_HITS && endsPath(path.throughput, path.trace)) return false;
#endif

#ifdef CLOUDY_GLASS
    // Reflections inside cloudy glass count as its events.
    if (path.mediumCloudiness > 0.0 && path.trace.isRefracted && path.trace.hasBeenRefracted) {
        if (++path.glassEvents >= MAX_GLASS_EVENTS) return false;
        path.bounce--;
    }
#endif
    return true;
}

#ifdef FOG
// Once the camera's own path has ended, go back to the mist in front of it. Returns whether there is any to follow.
bool startMist(inout Path path) {
#if defined(DEBUG_DRAW_NORMALS) || defined(DEBUG_DRAW_FACING) || defined(DEBUG_DRAW_MATIDS) || defined(STOPS_AT_LANDING)
    return false; // these show what the camera ray lands on
#endif
    if (path.fromMist || !path.meetsMist) return false;
    path.fromMist = true;
    path.trace = newTrace();
    path.trace.facingWeight = 0.0; // facing describes the surfaces, as if the air were clear
    path.facingRatio = 0.0;
    path.steps = 0;
    path.bounce = 1;
    sobolBounce = MIST_PATH;
    path.origin = path.mistPoint;
    path.direction = path.mistDirection;
    vec3 found = path.mistThrough * scatterInMist(path.origin, 0, path.trace, path.direction);
    path.light += found;
#ifdef SPLITS_LIGHT
    cameraSees = SEES_MIST;
    lightSplit.volume += found;
#endif
    path.throughput = path.mistThrough * FOG_COLOR;
    path.scatters = 1;
    return path.bounce < MAX_SURFACE_HITS;
}
#endif

// Handle what a march came to. Returns whether the path goes on.
bool followPath(inout Path path, Ray ray) {
    return turnPath(path, ray) && ++path.bounce < MAX_SURFACE_HITS;
}

// Light in RGB, and how much the surfaces along the path face it in alpha.
vec4 pathResult(Path path) {
#ifdef DEBUG_DRAW_STEPS
    // The macro's number is the step count drawn at full brightness. It is empty when set to true.
    int fullScale = DEBUG_DRAW_STEPS + 0;
    path.light = vec3(min(float(path.marched) / float(fullScale > 0 ? fullScale : 512), 1.0));
#endif
    return vec4(path.light, path.facingAlpha);
}

#ifdef LIGHT_COUNT
// Add what the light check from the last hit found.
void addChecked(inout Path path, vec3 radiance) {
    vec3 checked = path.checkWeight * radiance;
    path.light += checked;
#ifdef SPLITS_LIGHT
    splitCheck(checked);
#endif
    path.checkWeight = vec3(0.0);
}

// Do the light check that a hit left, if any.
void checkLights(inout Path path) {
    if (!ANY_DRAWN || path.checkWeight == vec3(0.0)) return;
    addChecked(path, checkedLight(path.trace.checkFrom, path.trace.checkToward, false));
}
#endif

// Follow one path from start to end.
vec4 pathTrace(vec3 rayOrigin, vec3 rayDirection) {
    Path path = startPath(rayOrigin, rayDirection);
    // This always ends long before the count does. The count shows graphics drivers that it ends.
    for (int turn = 0; turn < 0x7fffffff; ++turn) {
        aimPath(path);
        bool goesOn = followPath(path, rayMarch(path.origin, path.direction, path.limit, true, path.trace.isRefracted));
#ifdef LIGHT_COUNT
        checkLights(path);
#endif
#ifdef FOG
        if (!goesOn) goesOn = startMist(path);
#endif
        if (!goesOn) break;
    }
    return pathResult(path);
}
