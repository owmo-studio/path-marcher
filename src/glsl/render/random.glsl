uint pcgBits(inout uint rngState) {
    rngState = rngState * 747796405u + 2891336453u;
    uint result = ((rngState >> ((rngState >> 28) + 4u)) ^ rngState) * 277803737u;
    result = (result >> 22) ^ result;
    return result;
}

float rand(inout uint rngState) { return float(pcgBits(rngState)) / 4294967296.0; }

vec2 randDiskDistribution(inout uint rngState) {
    float r = sqrt(rand(rngState));
    float phi = 2.0 * PI * rand(rngState);
    float x = r * cos(phi);
    float y = r * sin(phi);
    return vec2(x, y);
}

vec2 randUniformDisk(inout uint rngState) {
    float angle = rand(rngState) * TAU;
    vec2 radius = vec2(cos(angle), sin(angle));
    return sqrt(rand(rngState)) * radius;
}

vec2 randGaussianDisk(inout uint rngState) {
    float r = sqrt(-2.0 * log(rand(rngState)));
    float angle = rand(rngState) * TAU;
    return vec2(cos(angle), sin(angle)) * r;
}

vec2 randAnisotropicDisk(inout uint rngState, float xAspect, float yAspect) {
    float angle = rand(rngState) * TAU;
    float radius = sqrt(rand(rngState));
    return vec2(cos(angle) * xAspect, sin(angle) * yAspect) * radius;
}

vec2 randHexagonalDisk(inout uint rngState) {
    float angle = rand(rngState) * TAU;
    float radius = sqrt(rand(rngState));

    vec2 point = vec2(cos(angle), sin(angle)) * radius;

    const vec2 hexOffsets[6] = vec2[](vec2(1.0, 0.0),               // Right
                                      vec2(0.5, sqrt(3.0) / 2.0),   // Upper right
                                      vec2(-0.5, sqrt(3.0) / 2.0),  // Upper left
                                      vec2(-1.0, 0.0),              // Left
                                      vec2(-0.5, -sqrt(3.0) / 2.0), // Lower left
                                      vec2(0.5, -sqrt(3.0) / 2.0)   // Lower right
    );

    int hexIndex = int(rand(rngState) * 6.0);
    vec2 hexOffset = hexOffsets[hexIndex];

    return point + hexOffset * (radius / 2.0);
}
