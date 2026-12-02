uniform vec2 uCanvasResolution;
uniform vec2 uvOffset;
uniform vec2 uvScale;

in vec2 vTexcoord;

layout(location = 0) out vec4 out_rgba;

#include <noise>

#include <render>

void main() {
    vec4 history = uSample == 1 ? vec4(0.0) : texture(uTexture, vTexcoord);
    out_rgba = render(history);
}
