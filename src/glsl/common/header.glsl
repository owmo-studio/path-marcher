#version 300 es

precision highp int;
precision highp float;

#define PI 3.1415926535897932384626433832795
#define TAU 6.283185307179586476925286766559
#define RECIPROCAL_PI (1.0 / PI)

// Debug views. Enable one with the renderer's defines option, e.g. {DEBUG_DRAW_NORMALS: true}.
// #define DEBUG_DRAW_NORMALS
// #define DEBUG_DRAW_MATIDS
// #define DEBUG_DRAW_FACING
// #define DEBUG_DRAW_STEPS
// #define DEBUG_DRAW_STITCH
// #define DEBUG_DRAW_EXHAUSTED

#define MAX_DIST _MAX_DISTANCE_
// Allow shallow rays to clear a close approach and continue toward later surfaces.
#define MAX_STEPS _MAX_STEPS_
#define STEP_SCALE _STEP_SCALE_
#define CUT_FACE_REACH _CUT_FACE_REACH_
#define EPSILON 0.0001
#define NUDGE (EPSILON * 2.0)
// Bound each interior walk so very dense or complex bodies cannot stall the GPU.
#define SSS_MAX_STEPS 1024u
#define SSS_MAX_QUERIES 8192

#define ROULETTE_DEPTH _ROULETTE_DEPTH_

#ifdef DEBUG_DRAW_NORMALS
#define MAX_SURFACE_HITS 1
#else
#define MAX_SURFACE_HITS _MAX_SURFACE_HITS_
#endif
