// Today's path loop, unchanged, in one compute shader that takes some samples of every pixel in a tile.
layout(std430, set = 0, binding = 7) buffer Average { vec4 average[]; };
uniform vec2 uTileExtent;
uniform int uFirstSample;
uniform int uLastSample;

void main() {
    if (any(greaterThanEqual(gl_GlobalInvocationID.xy, uvec2(uTileExtent)))) return;
    fragCoord = vec4(vec2(gl_GlobalInvocationID.xy) + 0.5, 0.0, 1.0);
    uvec2 pixel = uvec2(round(uvOffset * uCanvasResolution)) + gl_GlobalInvocationID.xy;
    uint at = pixel.y * uint(uCanvasResolution.x) + pixel.x;
    vec4 mean = uFirstSample == 1 ? vec4(0.0) : average[at];
    for (currentSample = uFirstSample; currentSample <= uLastSample; currentSample++) mean = render(mean);
    average[at] = mean;
}
