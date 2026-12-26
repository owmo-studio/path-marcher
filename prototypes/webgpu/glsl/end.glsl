// Collect the light of rays that found no surface, add finished paths to their pixels, and start the next sample.
layout(std430, set = 0, binding = 7) buffer Average { vec4 average[]; };

void main() {
    uint now = counts[ROUND] & 1u, slot = gl_GlobalInvocationID.x;
    if (slot >= counts[ENDING + now]) return;
    uint at = readQueue(ENDING + now, slot);
    uvec4 state = pathInts[at];
    uvec2 pixel = pathPixel(at);
    if ((state.z & BLANK) == 0u) {
        Path path = loadPath(at, state);
        if ((state.z & DONE) == 0u) {
            aimPath(path);
            March march = loadMarch(at, state, readPath(at, DIRECTION).w);
            // finishMarch() reads no map here, and the compiler can leave out everything that a surface needs.
            march.over = true;
            Ray ray = finishMarch(march, path.origin, path.direction, path.limit, false);
            ray.hit = false;
            if (followPath(path, ray)) {
                sendPath(at, path, state.z & KEPT_GLOBALS, state.w); // light that scatters in cloudy glass
                return;
            }
        }
        uint place = pixel.y * uint(uCanvasResolution.x) + pixel.x;
        vec4 before = state.w == 1u ? vec4(0.0) : average[place];
        average[place] = before + (finiteSample(pathResult(path)) - before) / float(state.w);
    }
    if (state.w >= uint(uLastSample)) return;

    uint next = state.w + 1u;
    vec2 jitter = sampleCameraPixel(pixel, next - 1u);
    vec3 rayOrigin, rayDirection;
    cameraRayProjection((vec2(pixel) + 0.5 + jitter - 0.5 * uCanvasResolution) / uCanvasResolution.y, rayOrigin, rayDirection);
    Path path = startPath(rayOrigin, rayDirection);
    sendPath(at, path, 0u, next);
}
