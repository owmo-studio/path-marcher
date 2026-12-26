// March every waiting ray by a limited number of steps. The loop is the one in ray-march.glsl, which can
// stop and carry on here. The surface stage does what comes after it. ONE_READ_PER_WALL and SCENE_HAS_BOUNDS
// follow the WebGL 2 speedups of the same names, when the prototype runs on source code that has them.
struct March { float dist, field, lower, upper, lowerClearance, upperClearance, nextFaceDist, beforeFace, startSide; int steps; };
const int RUNNING = 0, ON_SURFACE = 1, IN_BRACKET = 2, PAST_LIMIT = 3;

int marchOn(vec3 rayOrigin, vec3 rayDirection, float limit, int budget, inout March m) {
    vec3 point = rayOrigin + rayDirection * m.dist;
    for (int i = 0; i < budget; i++) {
        if (m.steps >= MAX_STEPS) return PAST_LIMIT;
        if (m.field == 0.0) return ON_SURFACE;
        float clearance = m.startSide * m.field;
        if (clearance < 0.0) {
            m.upper = m.dist;
            m.upperClearance = clearance;
        } else {
            m.lower = m.dist;
            m.lowerClearance = clearance;
        }
        float nextDist;
        if (m.upper >= 0.0) {
            nextDist = 0.5 * (m.lower + m.upper);
            if (m.upper - m.lower <= EPSILON || (LONG_RANGE && (nextDist <= m.lower || nextDist >= m.upper))) return IN_BRACKET;
#ifdef ONE_READ_PER_WALL
            if (m.beforeFace > m.lower && m.beforeFace < m.upper) nextDist = m.beforeFace;
            m.beforeFace = -1.0;
#endif
        } else {
            float shortest = LONG_RANGE ? max(EPSILON, 1.2e-7 * m.dist) : EPSILON;
            nextDist = min(m.dist + max(clearance * STEP_SCALE, shortest), limit);
#ifdef SCENE_HAS_CUT_FACES
            if (clearance <= CUT_FACE_REACH) {
                if (m.nextFaceDist < m.dist) m.nextFaceDist = m.dist + nextCutFace(point, rayDirection).w;
                if (m.nextFaceDist <= nextDist && m.nextFaceDist < limit) {
#ifdef ONE_READ_PER_WALL
                    m.beforeFace = m.nextFaceDist - 0.5 * EPSILON;
                    nextDist = min(m.nextFaceDist + 0.5 * EPSILON, limit);
#else
                    float before = max(m.dist, m.nextFaceDist - 0.5 * EPSILON);
                    float beforeClearance = clearance;
                    if (before > m.dist) beforeClearance = m.startSide * map(rayOrigin + rayDirection * before).dist;
                    if (beforeClearance <= 0.0) {
                        nextDist = before;
                    } else {
                        m.lower = before;
                        m.lowerClearance = beforeClearance;
                        nextDist = min(m.nextFaceDist + 0.5 * EPSILON, limit);
                    }
#endif
                    m.nextFaceDist = -1.0;
                }
            } else {
                m.nextFaceDist = -1.0;
            }
#endif
        }
        if (nextDist == m.dist) return PAST_LIMIT;
        m.dist = nextDist;
        point = rayOrigin + rayDirection * nextDist;
        m.field = map(point).dist;
        m.steps++;
    }
    return RUNNING;
}

void main() {
    uint now = counts[ROUND] & 1u, slot = gl_GlobalInvocationID.x;
    if (slot >= counts[MARCHING + now]) return;
    uint path = readQueue(MARCHING + now, slot);
    vec4 origin = readPath(path, ORIGIN), direction = readPath(path, DIRECTION);
    vec4 marched = readPath(path, MARCHED);
    uvec4 state = pathInts[path];
    March m;
    float first = 0.0;
#ifdef SCENE_HAS_BOUNDS
    vec2 inside = crossBounds(origin.xyz, direction.xyz);
    first = inside.x;
#endif
    if (direction.w == 2.0) {
        float field = map(origin.xyz + direction.xyz * first).dist;
        m = March(first, field, 0.0, -1.0, 0.0, 0.0, -1.0, -1.0, sign(field), 0);
        direction.w = m.startSide;
#ifdef LIGHT_COUNT
        if (ANY_DRAWN) {
            vec3 unused;
            origin.w = min(origin.w, nearestLamp(origin.xyz, direction.xyz, (state.z & 0xffffu) == 0u, unused));
            writePath(path, ORIGIN, origin);
        }
#endif
        writePath(path, DIRECTION, direction);
    } else {
        vec4 bracket = readPath(path, BRACKET);
        m = March(marched.x, marched.y, bracket.x, bracket.y, bracket.z, bracket.w, marched.z, -1.0, direction.w, int(state.x));
#ifdef ONE_READ_PER_WALL
        // Only one of the two is ever set, so they share a field.
        if (marched.z <= 0.0) {
            m.nextFaceDist = -1.0;
            m.beforeFace = marched.z < 0.0 ? -marched.z : -1.0;
        }
#endif
    }
#ifdef SCENE_HAS_BOUNDS
    float end = min(inside.y, origin.w);
    int status = first < end ? marchOn(origin.xyz, direction.xyz, end, uMarchBudget, m) : PAST_LIMIT;
    // The rest of the way is empty.
    if (status == PAST_LIMIT && (first >= end || m.dist >= end)) m.dist = origin.w;
#else
    int status = marchOn(origin.xyz, direction.xyz, origin.w, uMarchBudget, m);
#endif
#ifdef ONE_READ_PER_WALL
    m.nextFaceDist = m.nextFaceDist > 0.0 ? m.nextFaceDist : m.beforeFace > 0.0 ? -m.beforeFace : 0.0;
#endif
    writePath(path, BRACKET, vec4(m.lower, m.upper, m.lowerClearance, m.upperClearance));
    writePath(path, MARCHED, vec4(m.dist, m.field, m.nextFaceDist, marched.w));
    state.x = uint(m.steps);

    bool hit = status == ON_SURFACE || status == IN_BRACKET;
    // A lamp that touches a surface is in front of it.
    if (hit && origin.w < float(MAX_DIST) && m.dist > origin.w - 2.0 * EPSILON) hit = false;
    if (status == ON_SURFACE) state.z |= EXACT;
    if (status != RUNNING && !hit) state.z |= ESCAPED | (m.steps >= MAX_STEPS && m.dist < origin.w ? EXHAUSTED : 0u);
    pathInts[path] = state;
    push(status == RUNNING ? MARCHING + 1u - now : hit ? HITS : ENDING + now, path);
}
