uniform vec2 uCanvasResolution;
uniform vec2 uvOffset;
uniform vec2 uvScale;

in vec2 vTexcoord;

layout(location = 0) out vec4 out_rgba;
#ifdef SURFACE_IMAGE
layout(location = SURFACE_IMAGE) out vec4 out_surface;
uniform sampler2D uSurfaceHistory;
#endif
#ifdef ANGLE_IMAGE
layout(location = ANGLE_IMAGE) out vec4 out_angle;
uniform sampler2D uAngleHistory;
#endif
#ifdef CUSTOM_IMAGE
layout(location = CUSTOM_IMAGE) out vec4 out_custom;
uniform sampler2D uCustomHistory;
#endif

#include <noise>

#include <render>

void main() {
    vec4 history = uSample == 1 ? vec4(0.0) : texture(uTexture, vTexcoord);
    out_rgba = render(history);
#ifdef SURFACE_IMAGE
    out_surface = averageLanding(texture(uSurfaceHistory, vTexcoord), landedSurface);
#endif
#ifdef ANGLE_IMAGE
    out_angle = averageLanding(texture(uAngleHistory, vTexcoord), landedAngle);
#endif
#ifdef CUSTOM_IMAGE
    out_custom = averageLanding(texture(uCustomHistory, vTexcoord), landedCustom);
#endif
}
