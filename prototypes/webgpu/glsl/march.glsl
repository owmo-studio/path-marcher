// March every waiting ray by a limited number of steps, then sort it: on, to a surface, or out of the scene.
void main() {
    uint now = counts[ROUND] & 1u, slot = gl_GlobalInvocationID.x;
    if (slot >= counts[MARCHING + now]) return;
    uint at = readQueue(MARCHING + now, slot);
    uvec4 state = pathInts[at];
    bool checking = (state.z & CHECKING) != 0u;
    vec4 from = readPath(at, checking ? CHECK_FROM : ORIGIN), toward = readPath(at, checking ? CHECK_TOWARD : DIRECTION);
    March march = loadMarch(at, state, toward.w);
    int budget = uMarchBudget;
#ifdef SCENE_HAS_BOUNDS
    // A ray that misses the box starts at its end.
    march.over = march.steps == 0 && march.dist >= march.end;
#endif
    while (true) {
        if (!march.over) for (; budget > 0; budget--) {
            march.over = !marchStep(march, from.xyz, toward.xyz, !checking);
            if (march.over) break;
        }
#ifdef LIGHT_COUNT
        if (checking && march.over) {
            bool blocked = march.hit || (march.steps >= MAX_STEPS && march.dist < march.end);
            if (!blocked) writePath(at, LIGHT, readPath(at, LIGHT) + readPath(at, CHECK_LIGHT));
#ifdef FEATHERED_LIGHTS
            else writePath(at, LIGHT, readPath(at, LIGHT) + vec4(readPath(at, CHECK_WEIGHT).rgb
                * featheredLamps(from.xyz, toward.xyz, march.dist + 2.0 * EPSILON, false, vec3(0.0), true).radiance, 0.0));
#endif
            state.z &= ~CHECKING;
            if ((state.z & DONE) != 0u) {
                pathInts[at] = state;
                push(ENDING + now, at);
                return;
            }
            // Spend the rest of the budget on the path's next ray.
            checking = false;
            from = readPath(at, ORIGIN);
            toward = readPath(at, DIRECTION);
            march = startMarch(from.xyz, toward.xyz, from.w);
            continue;
        }
#endif
        break;
    }
    saveMarch(at, march);
    state.x = uint(march.steps);
#ifdef SCENE_HAS_CUT_FACES
    if (march.hit && march.cut.xyz != vec3(0.0)) {
        writePath(at, CUT, march.cut);
        state.z |= IS_CUT;
    }
#endif
    pathInts[at] = state;
    push(!march.over ? MARCHING + 1u - now : march.hit ? HITS : ENDING + now, at);
}
