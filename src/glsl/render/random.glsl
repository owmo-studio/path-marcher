// Fast Owen scrambling adapted from pbrt-v4. See THIRD_PARTY_NOTICES.md.
uniform highp usampler2D uSobolDirections;
// How many samples this draw has finished. It can take several.
int laterSamples = 0;
// How many samples the running averages have with the current one.
#define CURRENT_SAMPLE (uSample + laterSamples)
// The current one among all samples of the pixel, counted from 1. An average can start in the middle.
#ifdef DRAWS_BLOCKS
#define SAMPLE_NUMBER (blockSamples + CURRENT_SAMPLE)
#else
#define SAMPLE_NUMBER CURRENT_SAMPLE
#endif

uint sobolIndex, sobolGray, sobolPixelKey, sobolBounce;

uint sobolHash(uint x) {
    x ^= x >> 16u;
    x *= 0x7feb352du;
    x ^= x >> 15u;
    x *= 0x846ca68bu;
    return x ^ (x >> 16u);
}

uint sobolReverse(uint x) {
    x = ((x >> 1u) & 0x55555555u) | ((x & 0x55555555u) << 1u);
    x = ((x >> 2u) & 0x33333333u) | ((x & 0x33333333u) << 2u);
    x = ((x >> 4u) & 0x0f0f0f0fu) | ((x & 0x0f0f0f0fu) << 4u);
    x = ((x >> 8u) & 0x00ff00ffu) | ((x & 0x00ff00ffu) << 8u);
    return (x >> 16u) | (x << 16u);
}

void startSobol(uvec2 pixel, uint index) {
    sobolIndex = index;
    sobolGray = index ^ (index >> 1u);
    sobolPixelKey = sobolHash(sobolHash(pixel.x) ^ pixel.y);
    sobolBounce = 0u;
}

// Rows 0–385 reproduce the camera, surface and decision coordinates of the
// full-Sobol OrthoMaps benchmark. Rows 386–388 are free. Extra GGX draws get separate pairs per hit.
// Interior walks reserve four coordinates per step, regardless of which event fires.
const uint CAMERA_X = 0u, CAMERA_Y = 1u;
const uint BASE_FACET = 2u, DIFFUSE_DIRECTION = 4u;
const uint LOBE_SELECTION = 258u, PATH_ROULETTE = 259u;
const uint SHEEN_WEIGHT = 389u, COAT_FACET = 391u, SHEEN_DIRECTION = 393u;
const uint FLIGHT_DISTANCE = 773u, FLIGHT_CHANNEL = 774u, PHASE_DIRECTION = 775u;

// The direction table has _SOBOL_ROWS_ rows. The highest coordinates belong to the 64th hit:
// its last surface pair, and the fourth step of an interior walk. A negative array size
// stops compilation if a new coordinate would read past the table.
const uint SOBOL_LAST_ROW = max(SHEEN_DIRECTION + 1u + 6u * 63u, PHASE_DIRECTION + 1u + 4u * 63u + 256u * 3u);
bool sobolCoordinatesExceedTable[SOBOL_LAST_ROW < _SOBOL_ROWS_u ? 1 : -1];

// Shuffle every level of the binary intervals a number falls in, keeping samples evenly spread.
uint sobolScramble(uint value, uint key) {
    value = sobolReverse(value);
    value ^= value * 0x3d20adeau;
    value += key;
    value *= (key >> 16u) | 1u;
    value ^= value * 0x05526c56u;
    value ^= value * 0x53a22864u;
    return sobolReverse(value);
}

// For unusually deep paths, generate fresh odd initial numerators for
// each column (the index fits in 31 bits). This avoids recycling a
// previous bounce's matrix or bounding the length of an interior walk.
float sobolSample(uint row, uint block) {
    uint dimensionKey = sobolHash(row);
    if (block != 0u) dimensionKey = sobolHash(row ^ sobolHash(block));
    uint value = 0u;
    for (uint bit = 0u, gray = sobolGray; gray != 0u; bit++, gray >>= 1u) {
        if ((gray & 1u) == 0u) continue;
        uint column = block == 0u
            ? texelFetch(uSobolDirections, ivec2(int(bit), int(row)), 0).r
            : (sobolHash(dimensionKey + bit) | 1u) << (31u - bit);
        value ^= column;
    }
    return float(sobolScramble(value, sobolHash(sobolPixelKey ^ dimensionKey)) >> 8u) * (1.0 / 16777216.0);
}

// More pairs without more table rows: the first two Sobol dimensions, with the order of the samples
// shuffled differently for each hit and purpose (Burley 2020, "Practical Hash-based Owen Scrambling").
const uint LIGHT_POINT = 1u, SCATTER_DISTANCE = 2u, WAVELENGTH = 3u, BUMPS = 4u, WALK_LIGHT = 5u, THROUGH_LIGHT = 6u, LENS_POINT = 7u;
// The path that starts in mist uses the numbers of later hits, so it differs from the surface path.
const uint MIST_PATH = 24u;

vec2 shuffledPair(uint purpose) {
    uint key = sobolHash(sobolPixelKey ^ sobolHash(0x51633e2du + 16u * sobolBounce + purpose));
    uint index = sobolScramble(sobolIndex, key);
    uvec2 value = uvec2(sobolReverse(index), 0u);
    for (uint column = 1u << 31u; index != 0u; index >>= 1u, column ^= column >> 1u)
        if ((index & 1u) != 0u) value.y ^= column;
    value = uvec2(sobolScramble(value.x, sobolHash(key ^ 1u)), sobolScramble(value.y, sobolHash(key ^ 2u)));
    return vec2(value >> 8u) * (1.0 / 16777216.0);
}

// Draws for randomPair in cloudy glass. Bumps use the numbers below 200.
const uint DEEP_DISTANCE = 200u, DEEP_DIRECTION = 201u;

// Plain random numbers, for events with many draws. They are faster, and evenly spread ones gain little that deep.
vec2 randomPair(uint draw) {
    uint key = sobolHash(sobolPixelKey ^ sobolHash(sobolIndex ^ sobolHash(256u * sobolBounce + draw)));
    return vec2(key >> 8u, sobolHash(key + 1u) >> 8u) * (1.0 / 16777216.0);
}

float surfaceSample(uint first, uint stride) {
    return sobolSample(first + stride * (sobolBounce % 64u), sobolBounce / 64u);
}

vec2 surfacePair(uint first, uint stride) {
    return vec2(surfaceSample(first, stride), surfaceSample(first + 1u, stride));
}

float interiorSample(uint first, uint stepIndex) {
    uint row = first + 4u * (sobolBounce % 64u) + 256u * (stepIndex % 4u);
    uint block = sobolBounce / 64u;
    if (stepIndex >= 4u) block = 0x80000000u | (sobolHash(stepIndex / 4u) ^ block);
    return sobolSample(row, block);
}

// Uniform point in a regular hexagon with unit circumradius, like six straight aperture blades.
// One number picks one of six equal triangles around the centre and a place along its outer edge, the other
// how far out. The pair fills the lens evenly, so blurred lamps come out smooth.
vec2 sampleHexagonalLens() {
    vec2 u = shuffledPair(LENS_POINT);
    float around = u.x * 6.0, sector = min(floor(around), 5.0);
    float a0 = sector * (TAU / 6.0);
    vec2 v0 = vec2(cos(a0), sin(a0));
    vec2 v1 = vec2(cos(a0 + TAU / 6.0), sin(a0 + TAU / 6.0));
    return sqrt(u.y) * mix(v0, v1, around - sector);
}
