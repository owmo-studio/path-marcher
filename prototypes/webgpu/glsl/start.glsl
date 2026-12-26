// Put every pixel of the tile in the ending queue as a blank path, so that the ending stage starts them all.
void main() {
    uvec2 pixel = gl_GlobalInvocationID.xy;
    if (any(greaterThanEqual(pixel, uvec2(uTileExtent)))) return;
    uint at = pixel.y * uint(uTileSize) + pixel.x;
    pathInts[at] = uvec4(0u, 0u, BLANK, uint(uFirstSample - 1));
    push(ENDING + 1u, at);
}
