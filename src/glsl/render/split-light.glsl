#ifdef SPLITS_LIGHT
// Light passes. All light that a sample brings back goes to the pass of what the camera sees first, so the passes
// add up to beauty. Matte and reflected light can arrive together, such as from a light check. Each lobe
// then gets its own part.
struct SplitLight { vec3 background, emission, volume, diffuse, specular, transmission; };
SplitLight lightSplit;

// What the camera saw first on this path. Until it lands on something, that's the background.
const int SEES_BACKGROUND = 0, SEES_SURFACE = 1, SEES_THROUGH = 2, SEES_MIST = 3;
int cameraSees;
vec3 matteShare;     // the part of this path's light that left the first surface as matte light
vec3 lampMatteShare; // the same for lamps at the end of its next ray, which are weighted on their own

// The same shares at the last surface, from BSDF().
vec3 matteLobe; // the matte part of what evaluateLobes() returned last
vec3 bounceMatte, lampMatte, checkMatte;

vec3 shareOf(vec3 part, vec3 whole) { return clamp(part / max(whole, 1e-30), 0.0, 1.0); }

void clearSplit() { lightSplit = SplitLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)); }

void splitSurface(vec3 light, vec3 matte) {
    vec3 part = light * matte;
    lightSplit.diffuse += part;
    lightSplit.specular += light - part;
}

void splitPath(vec3 light, vec3 matte) {
    if (cameraSees == SEES_SURFACE) splitSurface(light, matte);
    else if (cameraSees == SEES_THROUGH) lightSplit.transmission += light;
    else if (cameraSees == SEES_MIST) lightSplit.volume += light;
    else lightSplit.background += light;
}

// Sort the light found at a surface, and the light that the path brings back from here on. `checked` comes
// from a light check, and `walked` from inside the body.
void splitHit(vec3 emitted, vec3 checked, vec3 walked, bool refracted) {
    if (cameraSees == SEES_BACKGROUND) {
        lightSplit.emission += emitted;
        splitSurface(checked, checkMatte);
        lightSplit.diffuse += walked;
        cameraSees = refracted ? SEES_THROUGH : SEES_SURFACE;
        matteShare = bounceMatte;
        lampMatteShare = lampMatte;
    } else {
        splitPath(emitted + checked + walked, matteShare);
        lampMatteShare = matteShare;
    }
}

vec4 averageSplit(vec4 average, vec3 light) {
    if (uSample == 1) average = vec4(0.0);
    return average + (vec4(light, 0.0) - average) / float(uSample);
}
#endif
