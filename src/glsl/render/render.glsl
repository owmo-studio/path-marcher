#include <materials>
#include <surfaceMaterial>

#include <random>

#include <vectors>

#include <camera>

#include <environment>

#include <pathTrace>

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
    return accumulatedAverage + (result - accumulatedAverage) / float(uSample);
}
