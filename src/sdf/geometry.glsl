// Included before the scene functions and again by ray marching; the guard keeps one copy.
#ifndef PATH_MARCHER_SDF
#define PATH_MARCHER_SDF

struct SDFBounds {
    bool hasOuterRadius;
    float outerRadius;
    bool hasInnerRadius;
    float innerRadius;
};

#ifdef KEEPS_PIECES
// Light inside glass has to notice when it reaches another shape without any air between. A plain union loses
// that, because its distance stays negative from one shape into the next. So opUnion() numbers what it joins.
struct SDF {
    float dist;
    vec3 matID;
    int piece; // 0 until it's joined
};

int pieceCount = 0;
bool inGlass = false; // whether the map is read for light inside glass

// Scenes write SDF(dist, matID), as ever.
SDF newSDF(float dist, vec3 matID) { return SDF(dist, matID, 0); }
#define SDF(dist, matID) newSDF(dist, matID)

// Whether two material IDs are the same, apart from rounding.
bool sameID(vec3 a, vec3 b) { return all(lessThan(abs(a - b), vec3(1e-3))); }
#else
struct SDF {
    float dist;
    vec3 matID;
};
#endif

#include <sdfShapes>
#include <sdfTransforms>
#include <sdfOperations>
#endif
