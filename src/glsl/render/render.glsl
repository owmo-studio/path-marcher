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

// Pick the camera ray of the current sample.
void startSample(out vec2 uv, out vec3 rayOrigin, out vec3 rayDirection) {
    vec2 tileOrigin = round(uvOffset * uCanvasResolution);
    vec2 globalPixel = tileOrigin + gl_FragCoord.xy;
    uvec2 pixelIndex = uvec2(globalPixel);
    vec2 subPixelJitter = sampleCameraPixel(pixelIndex, uint(CURRENT_SAMPLE - 1));
    vec2 place = vec2(placeUnderLens(globalPixel.x, subPixelJitter.x), globalPixel.y + subPixelJitter.y);
    uv = (place - 0.5 * uCanvasResolution) / uCanvasResolution.y;
    cameraRayProjection(uv, rayOrigin, rayDirection);
}

// Add the current sample to the running averages.
void finishSample(vec4 result, inout vec4 average) {
#ifdef SPLITS_LIGHT
    // Beauty drops a whole sample that isn't finite, so its parts go too.
    if (any(equal(floatBitsToUint(result.rgb) & 0x7f800000u, uvec3(0x7f800000u)))) clearSplit();
    averageSplit();
#endif
    average += (finiteSample(result) - average) / float(CURRENT_SAMPLE);
#ifdef RECORDS_LANDING
    averageLanded();
#endif
}

#ifndef MARCH_CHUNK
vec4 render(in vec4 average) {
    vec2 uv;
    vec3 rayOrigin, rayDirection;
    startSample(uv, rayOrigin, rayDirection);
    finishSample(pathTrace(rayOrigin, rayDirection), average);
    return average;
}
#else
// A GPU works on neighboring pixels together, and each step takes as long as the slowest of them. If every pixel
// finished its march before any could go on, many would wait most of the time. So march a few steps at a time, let
// the rays that are done bounce, and start the next sample as soon as a path ends. The neighbors then wait for every
// bounce instead, which costs more than it saves where bounces are slow, such as between many lamps. Fog never gets
// here, because the renderer gives those scenes one sample per draw.
vec4 render(in vec4 average) {
    Path path;
    bool goesOn = false;
    March march;
    vec3 from, toward;
    float limit;
    march.over = true;
#ifdef LIGHT_COUNT
    LightCheck check;
    bool checking = false; // whether this march is a light check rather than the path's own ray
#else
    const bool checking = false;
#endif
    // This always ends long before the count does. The count shows graphics drivers that it ends.
    for (int turn = 0; turn < 0x7fffffff; ++turn) {
        if (march.over) {
#ifdef LIGHT_COUNT
            if (checking) {
                from = check.point;
                toward = check.toward;
                limit = check.limit;
            } else
#endif
            {
                if (!goesOn) {
                    vec2 uv;
                    startSample(uv, from, toward);
                    path = startPath(from, toward);
                }
                aimPath(path);
                from = path.origin;
                toward = path.direction;
                limit = path.limit;
            }
            march = startMarch(from, toward, limit, !checking && path.trace.isRefracted);
        }
        if (!march.over) for (int i = 0; i < MARCH_CHUNK; ++i) {
            march.over = !marchStep(march, from, toward, !checking);
            if (march.over) break;
        }
        if (!march.over) continue;

        Ray ray = finishMarch(march, from, toward, limit, !checking);
#ifdef LIGHT_COUNT
        if (checking) {
            addChecked(path, finishCheck(check, ray));
            checking = false;
        } else {
            goesOn = followPath(path, ray);
            if (ANY_DRAWN && path.checkWeight != vec3(0.0)) {
                checking = startCheck(check, path.trace.checkFrom, path.trace.checkToward, false);
                if (checking) continue;
                addChecked(path, check.radiance);
            }
        }
#else
        goesOn = followPath(path, ray);
#endif
        if (!goesOn) {
            finishSample(pathResult(path), average);
            if (++laterSamples >= uSampleCount) break;
        }
    }
    return average;
}
#endif
