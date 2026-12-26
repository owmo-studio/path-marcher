#ifdef FOG
// Pick a new direction, as often as mistShare() says.
vec3 scatterFrom(vec3 direction, vec2 random) {
    if (FOG_FORWARD == 0.0) return uniformSphere(random);
    float side = (1.0 - FOG_FORWARD * FOG_FORWARD) / (1.0 - FOG_FORWARD + 2.0 * FOG_FORWARD * random.x);
    float turn = clamp((1.0 + FOG_FORWARD * FOG_FORWARD - side * side) / (2.0 * FOG_FORWARD), -1.0, 1.0);
    vec3 t, b;
    orthonormalBasis(direction, t, b);
    float angle = TAU * random.y;
    return normalize(turn * direction + sqrt(1.0 - turn * turn) * (cos(angle) * t + sin(angle) * b));
}

// White mist without end can scatter a path dozens of times. Late scatters take most of the time and
// usually bring back little light, so 1 in 4 samples goes past the 8th, and 1 in 4 of those past the
// 24th. Each counts 4 times as much, which keeps the average. Whole samples take part, not single
// pixels, because a GPU keeps neighboring pixels waiting for the longest path among them. Paths soon
// leave mist that thins with height, so this would only add grain there.
bool stopsScattering(int scatters, out float weight) {
    uint turn = uint(CURRENT_SAMPLE);
    bool endless = FOG_FALLOFF == 0.0, rare = endless && scatters == 8, rarer = endless && scatters == 24;
    weight = rare || rarer ? 4.0 : 1.0;
    return (rare && turn % 4u != 2u) || (rarer && turn % 16u != 10u);
}

// Turn a ray at a point in the mist. Returns the light that one light check finds from there, per unit that
// the path carries. A bounce can reach the same light, so both are divided by their combined density.
vec3 scatterInMist(vec3 point, int bounce, inout Trace trace, inout vec3 rayDirection) {
    vec3 rayIncoming = rayDirection;
    rayDirection = scatterFrom(rayIncoming, surfacePair(DIFFUSE_DIRECTION, 4u));
#ifdef LIGHT_COUNT
    Aim aim = aimFromWithin(point, rayIncoming, true);
    trace.skyShare = 1.0;
    trace.lampShare = vec3(1.0);
    // A bounce off the last hit can't reach a light, so the check leaves it out as well.
    if (!aim.checks || bounce + 1 >= MAX_SURFACE_HITS) return vec3(0.0);
    float share = mistShare(dot(rayIncoming, rayDirection));
    trace.skyShare = share / (share + lightsPdf(aim, EITHER, point, rayDirection));
    trace.lampShare = vec3(trace.skyShare);
    vec3 toward = sampleLights(aim, EITHER, point, shuffledPair(LIGHT_POINT));
    float density = lightsPdf(aim, EITHER, point, toward);
    if (density <= 0.0) return vec3(0.0);
    share = mistShare(dot(rayIncoming, toward));
    return FOG_COLOR * share / (share + density) * checkedLight(point, toward, true);
#else
    return vec3(0.0);
#endif
}
#endif
