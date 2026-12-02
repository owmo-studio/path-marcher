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
vec3 cosineSampleHemisphere(vec3 n, inout uint rngState) {
    float u = rand(rngState);
    float v = rand(rngState);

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

// Random Normalized Vector
vec3 randomVector(inout uint rngState) { return normalize(vec3(rand(rngState), rand(rngState), rand(rngState))); }

// Unifrom Sphereical Sample
vec3 uniformSampleSphere(inout uint rngState) {
    float u = rand(rngState); // Random value in [0, 1)
    float v = rand(rngState); // Random value in [0, 1)
    float z = 1.0 - 2.0 * u;  // z ∈ [-1, 1]
    float phi = 2.0 * PI * v; // φ ∈ [0, 2π)
    float r = sqrt(max(0.0, 1.0 - z * z));
    float x = r * cos(phi);
    float y = r * sin(phi);
    return vec3(x, y, z);
}

// Henyey-Greenstein
vec3 sampleHenyeyGreenstein(float anisotropy, inout uint rngState) {
    float g = clamp(anisotropy, -0.9999, 0.9999);
    float u1 = rand(rngState);
    float u2 = rand(rngState);

    // Calculate the cosine of the scattering angle
    float cosTheta;
    if (abs(g) < 1e-5) {
        // Isotropic scattering (g ≈ 0)
        cosTheta = 1.0 - 2.0 * u1;
    } else {
        // Anisotropic scattering
        float squareTerm = (1.0 - g * g) / max(1e-5, (1.0 - g + 2.0 * g * u1));
        cosTheta = (1.0 + g * g - squareTerm * squareTerm) / (2.0 * g);
    }

    // Calculate the azimuthal angle uniformly
    float phi = 2.0 * PI * u2;

    // Convert to Cartesian coordinates
    float sinTheta = sqrt(max(0.0, 1.0 - cosTheta * cosTheta));
    float x = sinTheta * cos(phi);
    float y = sinTheta * sin(phi);
    float z = cosTheta;

    return vec3(x, y, z);
}

bool sameHemiSphere(const in vec3 wo, const in vec3 wi, const in vec3 n) { return dot(wo, n) * dot(wi, n) > 0.0; }

// Matrix Rotations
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

// Average
float average(vec3 color) { return (color.r + color.g + color.b) / 3.0; }