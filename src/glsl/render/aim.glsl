#ifdef LIGHT_COUNT
// Light is found in two ways besides ordinary bounces. Lights that the renderer draws get a direct
// check: pick a point on one, and add its light if nothing is in the way. Lights that the scene
// draws have an unknown brightness, so some bounces aim at them instead.

// Largest share of bounces that aim at lights. Aiming more often makes the other bounces heavier,
// which leaves bright specks.
const float AIM_SHARE = 0.5;

// Checks favor the lights that seem to matter most here. A light can be hidden, though, so this
// share is split evenly between every light that could be seen.
const float EVEN_SHARE = 0.25;

struct Aim {
    float share;               // chance that a bounce aims at a light the scene draws
    bool checks;               // whether a light the renderer draws could be seen
    float chance[LIGHT_COUNT]; // chance of each light. Drawn lights add up to 1, and so do the others.
};

// Turn how much each light matters into chances.
void shareChances(inout Aim aim, float brightness, float drawnSeen, float otherSeen) {
    aim.checks = drawnSeen > 0.0;
    for (int i = 0; i < LIGHT_COUNT; i++) {
        if (aim.chance[i] <= 0.0) continue;
        aim.chance[i] = LIGHTS[i].drawn ? mix(aim.chance[i] / brightness, 1.0 / drawnSeen, EVEN_SHARE) : 1.0 / otherSeen;
    }
}

Aim aimAtLights(in Lobes s, vec3 point) {
    Aim aim;
    float matte = s.opaqueDielectric * (1.0 - clamp(s.mat.subsurface, 0.0, 1.0));
    float brightness = 0.0, drawnSeen = 0.0, otherSeen = 0.0;
    aim.share = 0.0;
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        aim.chance[i] = 0.0;
        if (matte + s.metallic <= 0.0 && !light.drawn) continue;
        LightView view = viewLight(light, point, s.n);
        if (view.solidAngle <= 0.0 || (light.drawn && view.above <= 0.0)) continue;
#ifdef SKY_LIGHT
        // Its bright parts can be anywhere, so judge a reflection by where it mostly goes.
        if (light.kind == WHOLE_SKY) view.toward = reflect(-s.view, s.n);
#endif
        // How likely a reflection is to reach the light by itself. Matte light always needs help. A
        // reflection does when the light is within its reach, unless it is tighter than the light.
        float reach = 0.0;
        float NoL, NoV;
        if (matte < 1.0 && litFromAbove(s, view.toward, NoL, NoV)) {
            vec3 halfway = normalize(s.view + view.toward);
            float own = reflectionLobe(s, view.toward, NoL, NoV, halfway, vec3(1.0), 1.0).a;
            if (s.mat.clearcoat > 0.0 && light.drawn)
                own = max(own, clearcoatLobe(s, NoL, NoV, halfway, 1.0).a);
            reach = own / (own + 0.5 / PI) / (1.0 + own * view.solidAngle);
        }
        if (light.drawn) {
            aim.chance[i] = view.arriving * mix(reach, 1.0, matte);
            brightness += aim.chance[i];
            drawnSeen += float(aim.chance[i] > 0.0);
        } else {
            // An aimed bounce gives up on glass and metal light from elsewhere, so aim less there. It
            // ends at once when the light is below the surface. That costs a little noise in shaded
            // areas and saves more time.
            aim.chance[i] = 1.0;
            aim.share += AIM_SHARE * (matte + s.metallic * reach);
            otherSeen += 1.0;
        }
    }
    aim.share /= max(otherSeen, 1.0);
    shareChances(aim, brightness, drawnSeen, otherSeen);
    return aim;
}

#ifdef GLASS
// The same for light on its way out of rough glass. It checks the lamps on the other side of the surface.
Aim aimThroughGlass(in Lobes s, vec3 point) {
    Aim aim;
    float brightness = 0.0, drawnSeen = 0.0;
    aim.share = 0.0;
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        aim.chance[i] = 0.0;
        if (!light.drawn) continue;
        LightView view = viewLight(light, point, -s.n);
        if (view.solidAngle <= 0.0 || view.above <= 0.0) continue;
        float own = refractionLobe(s, view.toward).a;
        aim.chance[i] = view.arriving * own / (own + 0.5 / PI) / (1.0 + own * view.solidAngle);
        brightness += aim.chance[i];
        drawnSeen += float(aim.chance[i] > 0.0);
    }
    shareChances(aim, brightness, drawnSeen, 0.0);
    return aim;
}
#endif

const int UNDRAWN = 0, DRAWN = 1, EITHER = 2;

bool inGroup(int i, int group) { return group == EITHER || LIGHTS[i].drawn == (group == DRAWN); }

// A direction toward one of a group of lights.
vec3 sampleLights(in Aim aim, int group, vec3 point, vec2 sampleUV) {
    int pick = 0;
    for (int i = 0; i < LIGHT_COUNT; i++) {
        if (!inGroup(i, group) || aim.chance[i] <= 0.0) continue;
        pick = i;
        if (sampleUV.x < aim.chance[i]) break;
        sampleUV.x -= aim.chance[i];
    }
    sampleUV.x = clamp(sampleUV.x / max(aim.chance[pick], 1e-6), 0.0, 1.0);
    return sampleLight(LIGHTS[pick], point, sampleUV);
}

// The density of sampleLights() at a direction.
float lightsPdf(in Aim aim, int group, vec3 point, vec3 direction) {
    float density = 0.0;
    for (int i = 0; i < LIGHT_COUNT; i++)
        if (inGroup(i, group) && aim.chance[i] > 0.0)
            density += aim.chance[i] * lightPdf(LIGHTS[i], point, direction);
    return density;
}

// Where light scatters in mist or inside a body, it can come from any side. Check every light there,
// except shapes that glow in the scene itself. White mist scatters many times without losing light, so its
// bounces don't aim: the extra weight would add up to bright specks.
Aim aimFromWithin(vec3 point, vec3 rayIncoming, bool mist) {
    Aim aim;
    float brightness = 0.0, drawnSeen = 0.0, sunsSeen = 0.0;
    aim.share = 0.0;
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        if (light.drawn) {
            LightView view = viewLight(light, point, vec3(0.0));
            aim.chance[i] = view.arriving;
#ifdef FOG
            if (mist && FOG_FORWARD != 0.0) aim.chance[i] *= light.kind == WHOLE_SKY ? 0.25 / PI : mistShare(dot(rayIncoming, view.toward));
#endif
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

#ifdef CHECKS_SUBSURFACE
// The share of light that goes into one direction inside a body, per unit of solid angle. It spreads out
// from the surface like matte light, toward `inward`. After it scatters, `inward` is 0 and it goes every way.
float insideShare(vec3 inward, vec3 direction) {
    return inward == vec3(0.0) ? 0.25 / PI : max(0.0, dot(inward, direction)) / PI;
}

// Light that one check finds from a point inside a body. It leaves in a straight line, as a walk does. The
// walk can reach the same light by itself, so both are divided by their combined density.
vec3 lightFromInside(vec3 point, vec3 inward, vec3 sigma, float clearance, uint purpose) {
    Aim aim = aimFromWithin(point, vec3(0.0), false);
    if (!aim.checks) return vec3(0.0);
    vec3 toward = sampleLights(aim, EITHER, point, shuffledPair(purpose));
    float share = insideShare(inward, toward);
    float density = lightsPdf(aim, EITHER, point, toward);
    if (share <= 0.0 || density <= 0.0) return vec3(0.0);

    // From further inside, less than a hundred-thousandth of the light gets out.
    float longest = 12.0 / min(sigma.r, min(sigma.g, sigma.b));
    int queries = 1024;
    bool exits;
    float dist = interiorMarch(point, toward, longest, clearance, queries, exits);
    if (!exits) return vec3(0.0);
    vec3 exit = point + toward * dist;
    // The same direction as calcNormal(). Some graphics drivers take minutes to compile another copy of it.
    float e = surfaceEpsilon(exit);
    vec3 normal = 1e-9 * toward;
    for (int i = 0; i < 3; i++) {
        vec3 axis = vec3(i == 0, i == 1, i == 2);
        normal += axis * (map(exit + axis * e).dist - map(exit - axis * e).dist);
    }
    normal = dot(normal, toward) > 0.0 ? normalize(normal) : toward;
    exit += normal * (NUDGE + 2.0 * e);
    return exp(-sigma * dist) * checkedLight(exit, toward, true) * (share / (share + density));
}

// How much of a light the walk itself counts when it leaves the body toward it.
float walkShare(vec3 point, vec3 inward, vec3 direction) {
    float share = insideShare(inward, direction);
    return share / (share + lightsPdf(aimFromWithin(point, vec3(0.0), false), EITHER, point, direction));
}
#endif
#endif
