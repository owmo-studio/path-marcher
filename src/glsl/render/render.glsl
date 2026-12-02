#include <materials>
#include <surfaceMaterial>

#include <random>

#include <vectors>

#include <camera>

#include <environment>

#include <pathTrace>

vec2 sampleCameraPixel(uvec2 pixel, uint sampleIndex, out uint rngState) {
    // Use the x component of Jarzynski and Olano's pcg3d hash (JCGT 2020).
    uvec3 v = uvec3(pixel, sampleIndex) * 1664525u + 1013904223u;
    v.x += v.y * v.z;
    v.y += v.z * v.x;
    v.z += v.x * v.y;
    v ^= v >> 16u;
    rngState = v.x + v.y * v.z;

    // The upper 24 bits convert exactly to float. Draw each axis in order.
    float x = float(pcgBits(rngState) >> 8u);
    float y = float(pcgBits(rngState) >> 8u);
    return vec2(x, y) * (1.0 / 16777216.0) - 0.5;
}

vec4 render(in vec4 accumulatedAverage) {

    vec2 tileOrigin = round(uvOffset * uCanvasResolution);
    vec2 globalPixel = tileOrigin + gl_FragCoord.xy;
    uvec2 pixelIndex = uvec2(globalPixel);
    uint rngState;
    vec2 subPixelJitter = sampleCameraPixel(pixelIndex, uint(uSample), rngState);
    vec2 uv = (globalPixel + subPixelJitter - 0.5 * uCanvasResolution) / uCanvasResolution.y;

    vec3 rayOrigin, rayDirection;
    cameraRayProjection(uv, rayOrigin, rayDirection, rngState);

    vec4 result = pathTrace(rayOrigin, rayDirection, rngState);
    return accumulatedAverage + (result - accumulatedAverage) / float(uSample);
}
