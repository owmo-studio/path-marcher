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
#ifdef AOVS_IMAGE
layout(location = AOVS_IMAGE) out vec4 out_aovs;
uniform sampler2D uAovsHistory;
#endif

#include <noise>

#include <render>

void main() {
    vec4 history = uSample == 1 ? vec4(0.0) : texture(uTexture, vTexcoord);
#ifdef SURFACE_IMAGE
    averageSurface = texture(uSurfaceHistory, vTexcoord);
#endif
#ifdef ANGLE_IMAGE
    averageAngle = texture(uAngleHistory, vTexcoord);
#endif
#ifdef AOVS_IMAGE
    averageAovs = texture(uAovsHistory, vTexcoord);
#endif
    out_rgba = render(history);
#ifdef SURFACE_IMAGE
    out_surface = averageSurface;
#endif
#ifdef ANGLE_IMAGE
    out_angle = averageAngle;
#endif
#ifdef AOVS_IMAGE
    out_aovs = averageAovs;
#endif
}
