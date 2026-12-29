in vec2 vTexcoord;

layout(location = 0) out vec4 out_rgba;

#ifdef DEBUG_DRAW_TILES
uniform vec2 uCanvasResolution;
#endif

vec3 displayLinearToSRGB(vec3 rgb) {
    rgb = clamp(rgb, 0., 1.);
    return mix(pow(rgb, vec3(1. / 2.4)) * 1.055 - .055, rgb * 12.92, lessThan(rgb, vec3(0.0031308)));
}

#include <displayTransform>

// The canvas has 256 steps per channel, so a clean, smooth gradient would show a line at every step. Move each pixel
// by up to half a step to blend them (interleaved gradient noise, Jimenez 2014). Colors that the canvas can show
// exactly, such as pure black, stay exact, and greys stay grey.
float blendSteps() {
    float noise = fract(52.9829189 * fract(dot(uCanvasCorner + floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    return (noise - 0.5) * 0.99 / 255.0;
}

void main() {

#ifdef DEBUG_DRAW_TILES
    vec2 margin = max(0.005 * uCanvasResolution, vec2(1.0)) / vec2(textureSize(uTexture, 0));
    if (any(lessThan(vTexcoord, margin)) || vTexcoord.x >= 1.0 - margin.x || vTexcoord.y > 1.0 - margin.y) {
        out_rgba = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }
#endif
    out_rgba = vec4(displayTransform(texture(uTexture, vTexcoord)) + blendSteps(), 1.0);
}
