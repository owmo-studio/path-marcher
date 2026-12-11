#version 300 es

precision highp int;
precision highp float;

#define PI 3.1415926535897932384626433832795
#define TAU 6.283185307179586476925286766559
#define RECIPROCAL_PI (1.0 / PI)
#define BASE_SCALE 1024.0

// #define DEBUG_DRAW_NORMALS
// #define DEBUG_DRAW_MATIDS
// #define DEBUG_DRAW_FACING
// #define DEBUG_DRAW_STEPS
// #define DEBUG_DRAW_STITCH
// #define DEBUG_DRAW_EXHAUSTED

#define MAX_DIST _MAX_DISTANCE_
// Allow shallow rays to clear a close approach and continue toward later surfaces.
#define MAX_STEPS _MAX_STEPS_
#define STEP_SCALE 1.0
#define EPSILON 0.0001
#define NUDGE (EPSILON * 2.0)
#define SSS_STEP 0.1
// Bound the interior walk so extreme thickness or scattering cannot stall the GPU.
#define SSS_MAX_STEPS 256u

#define ROULETTE_DEPTH _ROULETTE_DEPTH_

#ifdef DEBUG_DRAW_NORMALS
#define MAX_SURFACE_HITS 1
#else
#define MAX_SURFACE_HITS _MAX_SURFACE_HITS_
#endif

#define CL(T, x, y) clamp((T), 0., 1.)
#define SS(T, x, y) smoothstep(x, y, T)
#define CL01(T) CL((T), 0., 1.)
#define SS01(T) SS((T), 0., 1.)
#define SSCL01(T) CL01(SS01(T))
#define MAP(n, a, b, x, y) (((n - a) / (b - a)) * (y - x) + x)
#define MPV(n, x, y) (MAP(CL01(n), 0.0, 1.0, x, y))
#define MPS(n, x, y) (MAP(n, -1.0, 1.0, x, y))
#define MPR(n, v) (((n) / (1.0)) * (v - (-v)) + (-v))
#define isNaN(x) ((x) != (x))
#define isInf(x) ((x) == (x) + 1.)
#define atan2(x, y) (atan(y, x))


vec3 linearToGamma(const in vec3 linearColor) { return pow(linearColor, vec3(0.4545)); }

vec3 gammaToLinear(const in vec3 gammaColor) { return pow(gammaColor, vec3(2.2)); }
