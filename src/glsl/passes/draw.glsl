uniform vec2 uCanvasResolution;
uniform vec2 uvOffset;
uniform vec2 uvScale;

#ifdef DRAWS_BLOCKS
// Blocks of pixels from anywhere in the picture, side by side. The same block can be there several times, with other samples.
flat in vec2 blockShift;
flat in int blockSamples;
#define vTexcoord (gl_FragCoord.xy / uResolution)
#else
in vec2 vTexcoord;
#endif

#ifndef SKIPS_BEAUTY
layout(location = 0) out vec4 out_rgba;
#endif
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
#ifdef SURFACE_IMAGE
    averageSurface = texture(uSurfaceHistory, vTexcoord);
#endif
#ifdef ANGLE_IMAGE
    averageAngle = texture(uAngleHistory, vTexcoord);
#endif
#ifdef AOVS_IMAGE
    averageAovs = texture(uAovsHistory, vTexcoord);
#endif
#ifdef SPLITS_LIGHT
    readSplit();
#endif
#ifdef SKIPS_BEAUTY
    render(vec4(0.0));
#else
    vec4 history = uSample == 1 ? vec4(0.0) : texture(uTexture, vTexcoord);
    out_rgba = render(history);
#endif
#ifdef SURFACE_IMAGE
    out_surface = averageSurface;
#endif
#ifdef ANGLE_IMAGE
    out_angle = averageAngle;
#endif
#ifdef AOVS_IMAGE
    out_aovs = averageAovs;
#endif
#ifdef SPLITS_LIGHT
    writeSplit();
#endif
}
