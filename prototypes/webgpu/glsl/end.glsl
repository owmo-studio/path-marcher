// Collect the light of rays that left the scene, add finished paths to their pixels, and start the next sample.
layout(std430, set = 0, binding = 7) buffer Average { vec4 average[]; };

void main() {
    uint now = counts[ROUND] & 1u, slot = gl_GlobalInvocationID.x;
    if (slot >= counts[ENDING + now]) return;
    uint path = readQueue(ENDING + now, slot);
    uvec4 state = pathInts[path];
    uvec2 pixel = pathPixel(path);
    if ((state.z & BLANK) == 0u) {
        vec4 light = readPath(path, LIGHT), carried = readPath(path, THROUGHPUT);
        if ((state.z & (ESCAPED | EXHAUSTED)) == ESCAPED) {
            vec3 throughput = carried.rgb, rayDirection = readPath(path, DIRECTION).xyz;
            if ((state.z & REFRACTED) != 0u) throughput *= exp(-readPath(path, MARCHED).x * readPath(path, MEDIUM).rgb);
#ifdef LIGHT_COUNT
            vec4 share = readPath(path, LAMP_SHARE);
            bool seen = (state.z & 0xffffu) == 0u;
            vec3 lampRadiance;
            float lampDist = ANY_DRAWN ? nearestLamp(readPath(path, ORIGIN).xyz, rayDirection, seen, lampRadiance) : NO_LAMP;
            light.rgb += throughput * (lampDist < NO_LAMP ? share.rgb * lampRadiance
                : share.a * environment(rayDirection) + (ANY_DRAWN ? share.rgb * sunDiscs(rayDirection, seen) : vec3(0.0)));
#else
            light.rgb += environment(rayDirection) * throughput;
#endif
        }
        uint at = pixel.y * uint(uCanvasResolution.x) + pixel.x;
        vec4 before = state.w == 1u ? vec4(0.0) : average[at];
        average[at] = before + (finiteSample(vec4(light.rgb, carried.a)) - before) / float(state.w);
    }
    if (state.w >= uint(uLastSample)) return;

    uint next = state.w + 1u;
    vec2 jitter = sampleCameraPixel(pixel, next - 1u);
    vec3 rayOrigin, rayDirection;
    cameraRayProjection((vec2(pixel) + 0.5 + jitter - 0.5 * uCanvasResolution) / uCanvasResolution.y, rayOrigin, rayDirection);
    Trace trace = newTrace();
    sendRay(path, rayOrigin, rayDirection);
    writePath(path, THROUGHPUT, vec4(vec3(1.0), 0.0));
    writePath(path, LIGHT, vec4(0.0));
    writePath(path, MEDIUM, vec4(vec3(0.0), trace.lastIOR));
    writePath(path, MARCHED, vec4(0.0, 0.0, 0.0, trace.facingWeight));
#ifdef LIGHT_COUNT
    writePath(path, LAMP_SHARE, vec4(1.0));
#endif
    pathInts[path] = uvec4(0u, 0u, 0u, next);
    push(MARCHING + 1u - now, path);
}
