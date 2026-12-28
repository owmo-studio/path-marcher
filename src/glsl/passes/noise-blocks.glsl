// The average of each block of pixels, over those that are on the canvas.
layout(location = 0) out vec4 out_rgba;

uniform ivec2 uFirstBlock;

void main() {
    ivec2 corner = (ivec2(gl_FragCoord.xy) - uFirstBlock) * BLOCK_SIZE;
    vec2 sum = vec2(0.0);
    for (int y = 0; y < BLOCK_SIZE; y++) for (int x = 0; x < BLOCK_SIZE; x++) sum += texelFetch(uTexture, corner + ivec2(x, y), 0).xy;
    out_rgba = vec4(sum.x / max(sum.y, 1.0), 0.0, 0.0, 0.0);
}
