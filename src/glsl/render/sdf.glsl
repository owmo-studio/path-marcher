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

float sdPlane(vec3 p, vec3 n, float h) { return dot(p, n) + h; }

float sdPlane(vec3 p, vec4 v) { return sdPlane(p, v.xyz, v.w); }

float sdSphere(vec3 p, float s) { return length(p) - s; }

float sdTorus(vec3 p, float radius, float tube) {
    return length(vec2(length(p.xz) - radius, p.y)) - tube;
}

float sdBox(vec3 p, vec3 b) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdCappedCylinder(vec3 p, float h, float r) {
    vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

// Unsigned: never negative, so it is invisible on its own. Use the overload with a thickness.
float udQuad(in vec3 v1, in vec3 v2, in vec3 v3, in vec3 v4, in vec3 p) {

    if (dot(cross(v2 - v1, v4 - v1), cross(v4 - v3, v2 - v3)) < 0.0) {
        vec3 tmp = v3;
        v3 = v4;
        v4 = tmp;
    }

    vec3 v21 = v2 - v1;
    vec3 p1 = p - v1;
    vec3 v32 = v3 - v2;
    vec3 p2 = p - v2;
    vec3 v43 = v4 - v3;
    vec3 p3 = p - v3;
    vec3 v14 = v1 - v4;
    vec3 p4 = p - v4;
    vec3 nor = cross(v21, v14);

    return sqrt((sign(dot(cross(v21, nor), p1)) + sign(dot(cross(v32, nor), p2)) + sign(dot(cross(v43, nor), p3)) + sign(dot(cross(v14, nor), p4)) < 3.0) ? min(min(dot2(v21 * clamp(dot(v21, p1) / dot2(v21), 0.0, 1.0) - p1), dot2(v32 * clamp(dot(v32, p2) / dot2(v32), 0.0, 1.0) - p2)), min(dot2(v43 * clamp(dot(v43, p3) / dot2(v43), 0.0, 1.0) - p3), dot2(v14 * clamp(dot(v14, p4) / dot2(v14), 0.0, 1.0) - p4))) : dot(nor, p1) * dot(nor, p1) / dot2(nor));
}

// A quad with rounded edges, extending `thickness` to each side of its plane.
float udQuad(vec3 v1, vec3 v2, vec3 v3, vec3 v4, vec3 p, float thickness) {
    return udQuad(v1, v2, v3, v4, p) - thickness;
}

// Transforms
mat3 rotmat(vec3 axis, float angle) {
    axis = normalize(axis);
    float s = sin(angle);
    float c = cos(angle);
    float oc = 1.0 - c;
    return mat3(oc * axis.x * axis.x + c, oc * axis.x * axis.y - axis.z * s, oc * axis.z * axis.x + axis.y * s, oc * axis.x * axis.y + axis.z * s, oc * axis.y * axis.y + c, oc * axis.y * axis.z - axis.x * s, oc * axis.z * axis.x - axis.y * s, oc * axis.y * axis.z + axis.x * s, oc * axis.z * axis.z + c);
}

vec3 opRotate(in vec3 p, vec3 axis, float angle) {
    mat3 m = rotmat(axis, angle);
    p *= m;
    return p;
}

mat3 rotateX(float theta) {
    float c = cos(theta);
    float s = sin(theta);
    return mat3(vec3(1, 0, 0), vec3(0, c, -s), vec3(0, s, c));
}

mat3 rotateY(float theta) {
    float c = cos(theta);
    float s = sin(theta);
    return mat3(vec3(c, 0, s), vec3(0, 1, 0), vec3(-s, 0, c));
}

mat3 rotateZ(float theta) {
    float c = cos(theta);
    float s = sin(theta);
    return mat3(vec3(c, -s, 0), vec3(s, c, 0), vec3(0, 0, 1));
}

vec2 rotate(vec2 v, float a) {
    float s = sin(a);
    float c = cos(a);
    mat2 m = mat2(c, -s, s, c);
    return m * v;
}

// HG RAY

vec2 pMod2(inout vec2 p, vec2 size) {
    vec2 c = floor((p + size * 0.5) / size);
    p = mod(p + size * 0.5, size) - size * 0.5;
    return c;
}

vec2 pModMirror2(inout vec2 p, vec2 size) {
    vec2 halfsize = size * 0.5;
    vec2 c = floor((p + halfsize) / size);
    p = mod(p + halfsize, size) - halfsize;
    p *= mod(c, vec2(2.0)) * 2.0 - vec2(1.0);
    return c;
}

float fOpUnionStairs(float a, float b, float r, float n) {
    float s = r / n;
    float u = b - r;
    return min(min(a, b), 0.5 * (u + a + abs((mod(u - a + s, 2.0 * s)) - s)));
}

// Boolean. Each function returns at its end only. With an early return, the software renderer of Chrome 160 takes
// minutes to compile a scene that joins a few shapes.
SDF opUnion(SDF a, SDF b) {
#ifdef KEEPS_PIECES
    if (a.piece == 0) a.piece = ++pieceCount;
    if (b.piece == 0) b.piece = ++pieceCount;
    // Where both overlap, b takes the place of a. So inside a, the distance is to where a ends or b starts. Shapes that
    // are one piece have no such border, but leaveGlass() sees to that, since comparing material IDs here is slow.
    if (inGlass && a.dist < 0.0) a.dist = max(a.dist, -abs(b.dist));
#endif
    if (a.dist < b.dist) b = a;
    return b;
}

SDF opUnionSmooth(SDF a, SDF b, float k) {
    float h = clamp(0.5 + 0.5 * (b.dist - a.dist) / k, 0.0, 1.0);
    float dist = mix(b.dist, a.dist, h) - k * h * (1.0 - h);
    vec3 mat = mix(b.matID, a.matID, h);
    return SDF(dist, mat);
}

SDF opUnionStairs(SDF a, SDF b, float r, float n, float k) {
    float h = clamp(0.5 + 0.5 * (b.dist - a.dist) / k, 0.0, 1.0);
    float dist = fOpUnionStairs(a.dist, b.dist, r, n);
    vec3 mat = mix(b.matID, a.matID, h);
    return SDF(dist, mat);
}

SDF opIntersection(SDF a, SDF b) {
#ifdef KEEPS_PIECES
    // Cutting a shape leaves it the same piece.
    a.piece = b.piece = a.piece != 0 ? a.piece : b.piece;
#endif
    if (a.dist > b.dist) b = a;
    return b;
}

SDF opIntersectionSmooth(SDF a, SDF b, float k) {
    float h = clamp(0.5 - 0.5 * (b.dist - a.dist) / k, 0.0, 1.0);
    float dist = mix(b.dist, a.dist, h) + k * h * (1.0 - h);
    vec3 mat = mix(b.matID, a.matID, h);
    return SDF(dist, mat);
}

SDF opSubtract(SDF a, SDF b) {
    b.dist = -b.dist;
    return opIntersection(a, b);
}

SDF opSubtractSmooth(SDF a, SDF b, float k) {
    b.dist = -b.dist;
    return opIntersectionSmooth(a, b, k);
}

#endif
