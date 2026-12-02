layout(location = 0) out vec4 out_rgba;

// uTexture is the full tone-mapped image. gl_FragCoord is in image pixels,
// including when the progressive preview redraws a single tile.
void main() {
    out_rgba = texelFetch(uTexture, ivec2(gl_FragCoord.xy), 0);
}
