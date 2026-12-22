// Orthonormal Basis
void orthonormalBasis(in vec3 n, out vec3 tangent, out vec3 bitTangent) {
    if (n.z < 0.) {
        float a = 1.0 / (1.0 - n.z);
        float b = n.x * n.y * a;
        tangent = vec3(1.0 - n.x * n.x * a, -b, n.x);
        bitTangent = vec3(b, n.y * n.y * a - 1.0, -n.y);
    } else {
        float a = 1.0 / (1.0 + n.z);
        float b = -n.x * n.y * a;
        tangent = vec3(1.0 - n.x * n.x * a, b, -n.x);
        bitTangent = vec3(b, 1.0 - n.y * n.y * a, -n.y);
    }
}

// Local & World Coordinates
vec3 toWorld(vec3 x, vec3 y, vec3 z, vec3 v) { return v.x * x + v.y * y + v.z * z; }
vec3 toLocal(vec3 x, vec3 y, vec3 z, vec3 v) { return vec3(dot(v, x), dot(v, y), dot(v, z)); }

// Cosine Sample Hemisphere
vec3 cosineSampleHemisphere(vec3 n, vec2 sampleUV) {
    float u = sampleUV.x;
    float v = sampleUV.y;

    float r = sqrt(u);
    float angle = TAU * v;

    vec3 sdir, tdir;
    if (abs(n.x) < 0.5) {
        sdir = normalize(cross(n, vec3(1.0, 0.0, 0.0)));
    } else {
        sdir = normalize(cross(n, vec3(0.0, 1.0, 0.0)));
    }

    tdir = normalize(cross(n, sdir));

    vec3 direction = r * cos(angle) * sdir + r * sin(angle) * tdir + sqrt(1.0 - u) * n;

    float threshold = 1e-4;
    if (abs(dot(direction, n)) < threshold)
        direction = normalize(mix(direction, n, threshold));

    if (dot(direction, n) < 0.0)
        direction = -direction;

    return normalize(direction);
}

// Uniform direction over the whole sphere
vec3 uniformSphere(vec2 sampleUV) {
    float z = 1.0 - 2.0 * sampleUV.x;
    float r = sqrt(max(0.0, 1.0 - z * z));
    float angle = TAU * sampleUV.y;
    return vec3(r * cos(angle), r * sin(angle), z);
}
