#include <sdf>

#include <materials>
#include <getMaterial>

#include <random>

#include <vectors>

#include <camera>

#include <environment>

#include <pathTrace>

// A NaN or infinite sample would stay in the running mean for the rest of the render.
// Test the exponent bits, since compilers may fold x != x away. Drop non-finite
// radiance and facing ratio separately so one does not discard the other.
vec4 finiteSample(vec4 value) {
    bvec4 finite = lessThan(floatBitsToUint(value) & 0x7f800000u, uvec4(0x7f800000u));
    return vec4(all(finite.rgb) ? value.rgb : vec3(0.0), finite.a ? value.a : 0.0);
}

vec2 sampleCameraPixel(uvec2 pixel, uint index) {
    startSobol(pixel, index);
    return vec2(sobolSample(CAMERA_X, 0u), sobolSample(CAMERA_Y, 0u)) - 0.5;
}

// Pick the camera ray of the current sample.
void startSample(out vec2 uv, out vec3 rayOrigin, out vec3 rayDirection) {
#ifdef DRAWS_BLOCKS
    vec2 globalPixel = blockShift + gl_FragCoord.xy;
#else
    vec2 tileOrigin = round(uvOffset * uCanvasResolution);
    vec2 globalPixel = tileOrigin + gl_FragCoord.xy;
#endif
    uvec2 pixelIndex = uvec2(globalPixel);
    vec2 subPixelJitter = sampleCameraPixel(pixelIndex, uint(SAMPLE_NUMBER - 1));
    uv = placeInView(globalPixel, subPixelJitter);
    cameraRayProjection(uv, rayOrigin, rayDirection);
}

// Add the current sample to the running averages.
void finishSample(vec4 result, inout vec4 average) {
#ifdef SPLITS_LIGHT
    // Beauty drops a whole sample that isn't finite, so its parts go too.
    if (any(equal(floatBitsToUint(result.rgb) & 0x7f800000u, uvec3(0x7f800000u)))) clearSplit();
    averageSplit();
#endif
    average += (finiteSample(result) - average) / float(uSample);
#ifdef RECORDS_LANDING
    averageLanded();
#endif
}

vec4 render(in vec4 average) {
    vec2 uv;
    vec3 rayOrigin, rayDirection;
    startSample(uv, rayOrigin, rayDirection);
    finishSample(pathTrace(rayOrigin, rayDirection), average);
    return average;
}
