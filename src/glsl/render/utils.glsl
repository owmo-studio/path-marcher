float dot2(in vec3 v) { return dot(v, v); }
float lenSQ(vec2 v) { return v.x * v.x + v.y * v.y; }
float lenSQ(vec3 v) { return v.x * v.x + v.y * v.y + v.z * v.z; }
float vmax(vec2 v) { return max(v.x, v.y); }
float vmax(vec3 v) { return max(max(v.x, v.y), v.z); }
float vmax(vec4 v) { return max(max(v.x, v.y), max(v.z, v.w)); }
float vmin(vec2 v) { return min(v.x, v.y); }
float vmin(vec3 v) { return min(min(v.x, v.y), v.z); }
float vmin(vec4 v) { return min(min(v.x, v.y), min(v.z, v.w)); }
float luma(vec3 color) { return dot(color, vec3(0.299, 0.587, 0.114)); }
float pow2(float x) { return x * x; }

// Where a direction is in a 360° photo, from 0 to 1 across and up. Straight up and down have no angle around.
vec2 panoramaPlace(vec3 direction) {
    float around = direction.x == 0.0 && direction.z == 0.0 ? 0.0 : atan(direction.x, -direction.z);
    return vec2(around / TAU, atan(direction.y, length(direction.xz)) / PI) + 0.5;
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

#ifndef VERTEX_SHADER
// For displayTransform and postShader: where this pixel is in the picture, from 0 to 1 across and up. With `region`, that is
// its place in the whole picture.
vec2 placeInImage() { return (uCanvasCorner + gl_FragCoord.xy) / uPictureSize; }
#endif
