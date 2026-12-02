in vec2 vTexcoord;

layout(location = 0) out vec4 out_rgba;

#ifdef DEBUG_DRAW_STITCH
uniform vec2 uCanvasResolution;
#endif

vec3 displayLinearToSRGB(vec3 rgb) {
    rgb = clamp(rgb, 0., 1.);
    return mix(pow(rgb, vec3(1. / 2.4)) * 1.055 - .055, rgb * 12.92, lessThan(rgb, vec3(0.0031308)));
}

#include <displayTransform>

void main() {

#ifdef DEBUG_DRAW_STITCH
    vec2 margin = 0.005 * uCanvasResolution / vec2(textureSize(uTexture, 0));
    if (any(lessThan(vTexcoord, margin)) || vTexcoord.x >= 1.0 - margin.x || vTexcoord.y > 1.0 - margin.y) {
        out_rgba = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }
#endif
    out_rgba = vec4(displayTransform(texture(uTexture, vTexcoord)), 1.0);
}
