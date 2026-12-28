// Everything that comes before the sky in the draw pass, since the sky may use it.
uniform vec2 uCanvasResolution;
uniform vec2 uvOffset;
uniform vec2 uvScale;
#include <noise>
#include <sdf>
#include <materials>
#include <surfaceMaterial>
#include <random>
#include <vectors>
#include <camera>
#include <environment>

out vec4 out_rgba;

#ifdef SKY_TABLE
// Each pixel measures one cell of the table in sky-light.glsl: its average light in red.
void main() {
    const int FINE = 4;
    float light = 0.0;
    for (int i = 0; i < FINE * FINE; i++) {
        vec2 angles = ((floor(gl_FragCoord.xy) + (vec2(i % FINE, i / FINE) + 0.5) / float(FINE)) / vec2(SKY_TABLE) - 0.5) * vec2(TAU, PI);
        light += max(0.0, luma(environment(vec3(cos(angles.y) * sin(angles.x), sin(angles.y), -cos(angles.y) * cos(angles.x)))));
    }
    out_rgba = vec4(light / float(FINE * FINE), 0.0, 0.0, 1.0);
}
#else
// Each pixel measures one patch of the sky, on the six faces of a cube side by side. It returns the
// light from the patch, and that light's average direction times its amount.
void main() {
    const int FINE = 16;
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    float cell = 2.0 / float(SKY_CELLS);
    int face = pixel.x / SKY_CELLS;
    vec2 corner = vec2(pixel.x % SKY_CELLS, pixel.y) * cell - 1.0;
    vec4 total = vec4(0.0);
    for (int i = 0; i < FINE * FINE; i++) {
        vec2 place = corner + (vec2(i % FINE, i / FINE) + 0.5) * cell / float(FINE);
        vec3 toward = vec3(place, face < 3 ? 1.0 : -1.0);
        toward = face % 3 == 0 ? toward.zxy : face % 3 == 1 ? toward.yzx : toward;
        float reach2 = dot(toward, toward);
        toward *= inversesqrt(reach2);
        float light = max(0.0, luma(environment(toward)));
        // The part of a full sphere that this step covers shrinks toward the corners of the cube.
        light *= inversesqrt(reach2) / reach2;
        total += light * vec4(toward, 1.0);
    }
    out_rgba = total * (cell * cell / float(FINE * FINE));
}
#endif
