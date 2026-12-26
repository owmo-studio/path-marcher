// What happens at a surface: find it exactly, read the material, add its light and pick the next ray.
// This follows the body of the loop in path-trace.glsl.
Ray landRay(vec3 rayOrigin, vec3 rayDirection, float startSide, vec4 bracket, vec4 marched, bool exact, int s) {
    float dist = marched.x;
    if (!exact) {
        float lower = bracket.x, upper = bracket.y, lowerClearance = bracket.z, upperClearance = bracket.w;
#ifdef SCENE_HAS_CUT_FACES
        if (min(lowerClearance, -upperClearance) > 10.0 * EPSILON) {
            vec4 face = nextCutFace(rayOrigin + rayDirection * lower, rayDirection);
            float incidence = dot(face.xyz, rayDirection);
            if (face.w <= upper - lower + 0.04 * EPSILON && abs(incidence) > 1e-6) {
                dist = clamp(lower + face.w, lower, upper);
                SDF beyond = map(rayOrigin + rayDirection * (startSide > 0.0 ? upper : lower));
                return Ray(dist, beyond.matID, rayOrigin + rayDirection * dist, -sign(incidence) * startSide * normalize(face.xyz), sign(beyond.dist), s, true);
            }
        }
#endif
        dist = mix(lower, upper, lowerClearance / (lowerClearance - upperClearance));
    }
    vec3 point = rayOrigin + rayDirection * dist;
    SDF sdf = map(point);
    return Ray(dist, sdf.matID, point, calcNormal(point, rayDirection, startSide), sign(sdf.dist), s, true);
}

// Light wanders inside wax for a long time, and few paths do that. When there is wax, those paths leave this stage
// and get one of their own, which starts the surface again from the beginning.
#ifdef RUNS_WALKS
const uint SOURCE = WALKING;
#else
const uint SOURCE = HITS;
#endif

void main() {
    uint now = counts[ROUND] & 1u, slot = gl_GlobalInvocationID.x;
    if (slot >= counts[SOURCE]) return;
    uint path = readQueue(SOURCE, slot);
    vec4 origin = readPath(path, ORIGIN), direction = readPath(path, DIRECTION), marched = readPath(path, MARCHED);
    vec4 light = readPath(path, LIGHT), carried = readPath(path, THROUGHPUT), medium = readPath(path, MEDIUM);
    uvec4 state = pathInts[path];
    int bounce = int(state.z & 0xffffu), steps = int(state.y);
    vec3 rayDirection = direction.xyz, throughput = carried.rgb;

    startSobol(pathPixel(path), state.w - 1u);
    sobolBounce = uint(bounce);
    Trace trace = newTrace();
    trace.isRefracted = (state.z & REFRACTED) != 0u;
    trace.lastIOR = medium.w;
    trace.facingWeight = marched.w;
#ifdef LIGHT_COUNT
    vec4 lampShare = readPath(path, LAMP_SHARE);
    trace.lampShare = lampShare.rgb;
#ifdef SHARES_SKY
    trace.skyShare = lampShare.a;
#endif
#endif

    Ray ray = landRay(origin.xyz, rayDirection, direction.w, readPath(path, BRACKET), marched, (state.z & EXACT) != 0u, int(state.x));
    if (trace.isRefracted) throughput *= exp(-ray.dist * medium.rgb);
    float facing = dot(-rayDirection, ray.normal);
    light.a += facing;
    carried.a += trace.facingWeight * facing;
    if (trace.isRefracted) ray.normal = -ray.normal;

    restoreGlobals(state.z);
#ifdef MATERIAL_TAKES_HIT
    Material mat = getMaterial(Hit(ray.matID, ray.point, ray.normal, rayDirection,
        clamp(dot(-rayDirection, ray.normal), 0.0, 1.0), light.a, bounce, steps + ray.steps, trace.isRefracted));
#else
    Material mat = getMaterial(ray.matID, steps, light.a, ray.point, ray.normal);
#endif
    vec3 outDirection;
#ifdef SHARES_SKY
    trace.skyShare = 1.0;
#endif
    vec4 bsdf = BSDF(-rayDirection, outDirection, ray, mat, trace);
#ifdef DEFERS_WALKS
    if (needsWalk) {
        push(WALKING, path);
        return;
    }
#endif
    light.rgb += mat.emission * throughput;
#ifdef LIGHT_COUNT
    bool checks = ANY_DRAWN && bounce + 1 < MAX_SURFACE_HITS && trace.checkLight != vec3(0.0);
#ifdef QUEUES_CHECKS
    // As in checkedLight(), up to its march.
    vec3 radiance = vec3(0.0);
    float lampDist = checks ? nearestLamp(trace.checkFrom, trace.checkToward, false, radiance) : 0.0;
    if (lampDist == NO_LAMP) radiance = sunDiscs(trace.checkToward, false);
    checks = checks && radiance != vec3(0.0);
    if (checks) writePath(path, CHECK_LIGHT, vec4(throughput * trace.checkLight * radiance, 0.0));
#else
    if (checks)
        light.rgb += throughput * trace.checkLight * checkedLight(trace.checkFrom, trace.checkToward, false);
#endif
#ifdef CHECKS_SUBSURFACE
    if (bounce + 1 < MAX_SURFACE_HITS) light.rgb += throughput * trace.walkLight;
#endif
#endif

    bool goesOn = bsdf.a > 0.0 && bounce + 1 < MAX_SURFACE_HITS;
    if (goesOn) {
        throughput *= bsdf.rgb / bsdf.a;
        if (trace.isRefracted && !trace.hasBeenRefracted)
            medium.rgb = (1.0 - boundedReflectance(mat.albedo)) * max(mat.absorptionCoefficient, 0.0);
#ifndef DISABLE_RUSSIAN_ROULETTE
        float peak = max(throughput.r, max(throughput.g, throughput.b));
        if (!(peak > 0.0) || (bounce + 1 >= ROULETTE_DEPTH && endsPath(throughput, trace))) goesOn = false;
#endif
    }
    writePath(path, LIGHT, light);
    writePath(path, THROUGHPUT, vec4(throughput, carried.a));
    if (goesOn) {
        vec3 offsetNormal = dot(outDirection, ray.normal) >= 0.0 ? ray.normal : -ray.normal;
        sendRay(path, ray.point + offsetNormal * (2.0 * surfaceEpsilon(ray.point)), outDirection);
        writePath(path, MEDIUM, vec4(medium.rgb, trace.lastIOR));
        writePath(path, MARCHED, vec4(0.0, 0.0, 0.0, trace.facingWeight));
#ifdef LIGHT_COUNT
#ifdef SHARES_SKY
        writePath(path, LAMP_SHARE, vec4(trace.lampShare, trace.skyShare));
#else
        writePath(path, LAMP_SHARE, vec4(trace.lampShare, 1.0));
#endif
#endif
    }
    state = uvec4(0u, uint(steps + ray.steps), uint(bounce + 1) | (trace.isRefracted ? REFRACTED : 0u) | savedGlobals(), state.w);
#if defined(LIGHT_COUNT) && defined(QUEUES_CHECKS)
    if (checks) {
        // Send the check first. The marching stage puts the next ray back after it.
        writePath(path, NEXT_ORIGIN, readPath(path, ORIGIN));
        writePath(path, NEXT_DIRECTION, readPath(path, DIRECTION));
        writePath(path, ORIGIN, vec4(trace.checkFrom, min(lampDist - 2.0 * EPSILON, float(MAX_DIST))));
        writePath(path, DIRECTION, vec4(trace.checkToward, 2.0));
        state.z |= CHECKING | (goesOn ? 0u : LAST);
        goesOn = true;
    }
#endif
    pathInts[path] = state;
    push(goesOn ? MARCHING + 1u - now : ENDING + 1u - now, path);
}
