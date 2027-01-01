// Where a direction is in a 360° photo, from 0 to 1 across and up. Straight up and down have no angle around.
vec2 panoramaPlace(vec3 direction) {
    // Avoid atan(y, ±0): on Metal the sign of -0 can swap left and right.
    float around = direction.z == 0.0 ? 0.25 * sign(direction.x) : atan(direction.x, -direction.z) / TAU;
    float horizontal = length(direction.xz);
    float up = horizontal == 0.0 ? 0.5 * sign(direction.y) : atan(direction.y, horizontal) / PI;
    return vec2(around, up) + 0.5;
}

// The light in a 360° photo from one direction. The middle of the photo is toward -z, straight ahead of a camera
// that looks that way. It blends the four nearest pixels itself, so the left and right edges join without a
// seam, and up doesn't blend with down, whatever the texture's settings are.
vec3 readPanorama(in highp sampler2D photo, vec3 direction) {
    ivec2 size = textureSize(photo, 0);
    vec2 place = panoramaPlace(direction) * vec2(size) - 0.5;
    ivec2 low = ivec2(floor(place));
    vec2 part = place - vec2(low);
    ivec2 x = (ivec2(low.x, low.x + 1) + size.x) % size.x, y = clamp(ivec2(low.y, low.y + 1), 0, size.y - 1);
    vec3 below = mix(texelFetch(photo, ivec2(x.x, y.x), 0).rgb, texelFetch(photo, ivec2(x.y, y.x), 0).rgb, part.x);
    vec3 above = mix(texelFetch(photo, ivec2(x.x, y.y), 0).rgb, texelFetch(photo, ivec2(x.y, y.y), 0).rgb, part.x);
    return mix(below, above, part.y);
}
