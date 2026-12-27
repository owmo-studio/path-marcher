#include <sdf>

#include <materials>
#include <surfaceMaterial>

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

vec4 render(in vec4 accumulatedAverage) {

    vec2 tileOrigin = round(uvOffset * uCanvasResolution);
    vec2 globalPixel = tileOrigin + gl_FragCoord.xy;
    uvec2 pixelIndex = uvec2(globalPixel);
    vec2 subPixelJitter = sampleCameraPixel(pixelIndex, uint(uSample - 1));
    vec2 uv = (globalPixel + subPixelJitter - 0.5 * uCanvasResolution) / uCanvasResolution.y;

    vec3 rayOrigin, rayDirection;
    cameraRayProjection(uv, rayOrigin, rayDirection);

    vec4 result = pathTrace(rayOrigin, rayDirection);
#ifdef SPLITS_LIGHT
    // Beauty drops a whole sample that isn't finite, so its parts go too.
    if (any(equal(floatBitsToUint(result.rgb) & 0x7f800000u, uvec3(0x7f800000u)))) clearSplit();
#endif
    result = finiteSample(result);
    return accumulatedAverage + (result - accumulatedAverage) / float(uSample);
}
