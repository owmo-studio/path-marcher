// What happens at a surface: find it exactly, read the material, add its light and pick the next ray.
// Light wanders inside wax for a long time, and few paths do that. When there is wax, those paths leave this stage
// and get one of their own, which starts the surface again from the beginning.
#ifdef RUNS_WALKS
const uint SOURCE = WALKING;
#else
const uint SOURCE = HITS;
#endif

void main() {
    uint slot = gl_GlobalInvocationID.x;
    if (slot >= counts[SOURCE]) return;
    uint at = readQueue(SOURCE, slot);
    uvec4 state = pathInts[at];
    Path path = loadPath(at, state);
    aimPath(path);
    March march = loadMarch(at, state, readPath(at, DIRECTION).w);
    march.over = march.hit = true;
#ifdef SCENE_HAS_CUT_FACES
    if ((state.z & IS_CUT) != 0u) march.cut = readPath(at, CUT);
#endif
    restoreGlobals(state.z);
    bool goesOn = followPath(path, finishMarch(march, path.origin, path.direction, path.limit, true));
#ifdef DEFERS_WALKS
    if (needsWalk) {
        push(WALKING, at);
        return;
    }
#endif
    uint flags = savedGlobals();
#ifdef LIGHT_COUNT
    if (path.checkWeight != vec3(0.0)) {
#ifdef QUEUES_CHECKS
        LightCheck check;
        if (startCheck(check, path.trace.checkFrom, path.trace.checkToward, false)) {
            Ray clear = newRay();
            clear.dist = check.limit;
            March way = startMarch(check.point, check.toward, check.limit);
            writePath(at, CHECK_FROM, vec4(check.point, check.limit));
            writePath(at, CHECK_TOWARD, vec4(check.toward, way.end));
            writePath(at, CHECK_LIGHT, vec4(path.checkWeight * finishCheck(check, clear), 0.0));
#ifdef FEATHERED_LIGHTS
            writePath(at, CHECK_WEIGHT, vec4(path.checkWeight, 0.0));
#endif
            flags |= CHECKING;
        } else path.light += path.checkWeight * check.radiance;
#else
        path.light += path.checkWeight * checkedLight(path.trace.checkFrom, path.trace.checkToward, false);
#endif
    }
#endif
    if (goesOn || (flags & CHECKING) != 0u) {
        sendPath(at, path, flags | (goesOn ? 0u : DONE), state.w);
        return;
    }
    writePath(at, LIGHT, vec4(path.light, path.facingRatio));
    writePath(at, THROUGHPUT, vec4(path.throughput, path.facingAlpha));
    pathInts[at] = uvec4(0u, 0u, DONE, state.w);
    // This round's ending stage has its size already, so the path waits for the next one.
    push(ENDING + 1u - (counts[ROUND] & 1u), at);
}
