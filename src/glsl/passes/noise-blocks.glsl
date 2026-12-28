// The average of each block of pixels, over those that are on the canvas. Blocks without new samples keep theirs.
layout(location = 0) out vec4 out_rgba;

uniform sampler2D uTable;
uniform ivec2 uFirstBlock;

void main() {
    ivec2 block = ivec2(gl_FragCoord.xy);
    if (texelFetch(uTable, block, 0).y == 0.0) discard;
    ivec2 corner = (block - uFirstBlock) * BLOCK_SIZE;
    vec3 sum = vec3(0.0);
    for (int y = 0; y < BLOCK_SIZE; y++) for (int x = 0; x < BLOCK_SIZE; x++) sum += texelFetch(uTexture, corner + ivec2(x, y), 0).xyz;
    float count = max(sum.y, 1.0);
    // The second counts single bright dots for more than their share, because they stand out. It equals the first for
    // even grain.
    out_rgba = vec4(sum.x / count, sqrt(sum.z / count / 3.0), 0.0, 0.0);
}
