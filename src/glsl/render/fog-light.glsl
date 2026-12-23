#ifdef FOG
// Share of light that mist scatters into one direction, per unit of solid angle. `turn` is the cosine of the
// angle it turns by, so 1 goes straight on. With FOG_FORWARD at 0 it is the same everywhere. From Henyey and
// Greenstein 1941, "Diffuse radiation in the Galaxy", where FOG_FORWARD is the average of `turn`.
float mistShare(float turn) {
    float side = 1.0 + FOG_FORWARD * FOG_FORWARD - 2.0 * FOG_FORWARD * turn;
    return 0.25 / PI * (1.0 - FOG_FORWARD * FOG_FORWARD) / (side * sqrt(side));
}

// Pick a new direction with that density.
vec3 scatterFrom(vec3 direction, vec2 random) {
    if (FOG_FORWARD == 0.0) return uniformSphere(random);
    float side = (1.0 - FOG_FORWARD * FOG_FORWARD) / (1.0 - FOG_FORWARD + 2.0 * FOG_FORWARD * random.x);
    float turn = clamp((1.0 + FOG_FORWARD * FOG_FORWARD - side * side) / (2.0 * FOG_FORWARD), -1.0, 1.0);
    vec3 t, b;
    orthonormalBasis(direction, t, b);
    float angle = TAU * random.y;
    return normalize(turn * direction + sqrt(1.0 - turn * turn) * (cos(angle) * t + sin(angle) * b));
}

#ifdef LIGHT_COUNT
// Mist checks every light except shapes that glow in the scene itself. White mist scatters many
// times without losing light, so its bounces don't aim: the extra weight would add up to bright specks.
Aim aimFromMist(vec3 point, vec3 rayIncoming) {
    Aim aim;
    float brightness = 0.0, drawnSeen = 0.0, sunsSeen = 0.0;
    aim.share = 0.0;
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        if (light.drawn) {
            LightView view = viewLight(light, point, vec3(0.0));
            aim.chance[i] = view.arriving;
            if (FOG_FORWARD != 0.0) aim.chance[i] *= mistShare(dot(rayIncoming, view.toward));
            brightness += aim.chance[i];
            drawnSeen += float(aim.chance[i] > 0.0);
        } else {
            aim.chance[i] = float(light.kind == SUN_LOBE);
            sunsSeen += aim.chance[i];
        }
    }
    shareChances(aim, brightness, drawnSeen, sunsSeen);
    // Join the two groups, so that all chances add up to 1.
    float seen = drawnSeen + sunsSeen;
    for (int i = 0; i < LIGHT_COUNT; i++) aim.chance[i] *= (LIGHTS[i].drawn ? drawnSeen : sunsSeen) / max(seen, 1.0);
    aim.checks = seen > 0.0;
    return aim;
}
#endif

// White mist without end can scatter a path dozens of times. Late scatters take most of the time and
// usually bring back little light, so 1 in 4 samples goes past the 8th, and 1 in 4 of those past the
// 24th. Each counts 4 times as much, which keeps the average. Whole samples take part, not single
// pixels, because a GPU keeps neighboring pixels waiting for the longest path among them. Paths soon
// leave mist that thins with height, so this would only add grain there.
bool stopsScattering(int scatters, out float weight) {
    uint turn = uint(uSample);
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
    Aim aim = aimFromMist(point, rayIncoming);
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
