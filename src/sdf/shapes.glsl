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

// Squared distance to a quad edge. Keep this private to the quad implementation.
float pmQuadEdge(vec3 edge, vec3 p) {
    vec3 v = edge * clamp(dot(edge, p) / dot(edge, edge), 0.0, 1.0) - p;
    return dot(v, v);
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

    float sides = sign(dot(cross(v21, nor), p1)) + sign(dot(cross(v32, nor), p2))
                + sign(dot(cross(v43, nor), p3)) + sign(dot(cross(v14, nor), p4));
    return sqrt(sides < 3.0
        ? min(min(pmQuadEdge(v21, p1), pmQuadEdge(v32, p2)), min(pmQuadEdge(v43, p3), pmQuadEdge(v14, p4)))
        : dot(nor, p1) * dot(nor, p1) / dot(nor, nor));
}

// A quad with rounded edges, extending `thickness` to each side of its plane.
float udQuad(vec3 v1, vec3 v2, vec3 v3, vec3 v4, vec3 p, float thickness) {
    return udQuad(v1, v2, v3, v4, p) - thickness;
}
