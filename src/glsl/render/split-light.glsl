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
int checkSees;       // both again for the light check from the last hit, which can come after the path has turned
vec3 checkMatteShare;

// The same shares at the last surface, from BSDF().
vec3 matteLobe; // the matte part of what evaluateLobes() returned last
vec3 bounceMatte, lampMatte, checkMatte;

vec3 shareOf(vec3 part, vec3 whole) { return clamp(part / max(whole, 1e-30), 0.0, 1.0); }

void clearSplit() { lightSplit = SplitLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)); }

void startSplit() {
    clearSplit();
    cameraSees = checkSees = SEES_BACKGROUND;
    matteShare = lampMatteShare = checkMatteShare = vec3(0.0);
}

void splitAs(int sees, vec3 light, vec3 matte) {
    if (sees == SEES_SURFACE) {
        vec3 part = light * matte;
        lightSplit.diffuse += part;
        lightSplit.specular += light - part;
    } else if (sees == SEES_THROUGH) lightSplit.transmission += light;
    else if (sees == SEES_MIST) lightSplit.volume += light;
    else lightSplit.background += light;
}

void splitPath(vec3 light, vec3 matte) { splitAs(cameraSees, light, matte); }
void splitCheck(vec3 light) { splitAs(checkSees, light, checkMatteShare); }

// Sort the light found at a surface, and choose where the light goes that the path brings back from here on.
// `walked` comes from inside the body.
void splitHit(vec3 emitted, vec3 walked, bool refracted) {
    if (cameraSees == SEES_BACKGROUND) {
        lightSplit.emission += emitted;
        lightSplit.diffuse += walked;
        cameraSees = refracted ? SEES_THROUGH : SEES_SURFACE;
        matteShare = bounceMatte;
        lampMatteShare = lampMatte;
        checkSees = SEES_SURFACE;
        checkMatteShare = checkMatte;
    } else {
        splitPath(emitted + walked, matteShare);
        lampMatteShare = checkMatteShare = matteShare;
        checkSees = cameraSees;
    }
}

void averageLight(inout vec4 average, vec3 light) {
    if (CURRENT_SAMPLE == 1) average = vec4(0.0);
    average += (vec4(light, 0.0) - average) / float(CURRENT_SAMPLE);
}

#include <splitImages>
#endif
