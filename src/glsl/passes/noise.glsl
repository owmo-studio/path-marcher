// How much each pixel changes with its new samples, as it looks on screen. Light that looks the same is clean, however
// far its numbers are apart.
layout(location = 0) out vec4 out_rgba;

uniform sampler2D uEarlier;
uniform ivec2 uCorner; // of the tile in uTexture
uniform ivec2 uEarlierCorner;
uniform ivec2 uTileSize; // without what lies outside the canvas

vec3 displayLinearToSRGB(vec3 rgb) {
    rgb = clamp(rgb, 0., 1.);
    return mix(pow(rgb, vec3(1. / 2.4)) * 1.055 - .055, rgb * 12.92, lessThan(rgb, vec3(0.0031308)));
}

#include <displayTransform>

void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    if (any(greaterThanEqual(pixel, uTileSize))) {
        out_rgba = vec4(0.0);
        return;
    }
    vec3 now = clamp(displayTransform(texelFetch(uTexture, uCorner + pixel, 0)), 0.0, 1.0);
    vec3 earlier = clamp(displayTransform(texelFetch(uEarlier, uEarlierCorner + pixel, 0)), 0.0, 1.0);
    vec3 change = (now - earlier) * 255.0;
    float square = dot(change, change) / 3.0;
    out_rgba = vec4(square, 1.0, square * square, 0.0);
}
