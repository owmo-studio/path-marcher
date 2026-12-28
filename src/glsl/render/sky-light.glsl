#ifdef SKY_LIGHT
const bool CHECKS_SKY = true;

// How bright each part of the sky is, for picking directions. Rows go from straight down to straight up, and columns
// all the way around, as in readPanorama(). Red is the share of its row up to and including a cell, and green how likely
// a direction in the cell is, per unit of solid angle. One more row holds the share of all rows up to each one.
uniform highp sampler2D uSkyTable;

// The cell of a row that a random number falls in, and where in the cell from 0 to 1.
int pickSkyCell(int row, int count, float random, out float within) {
    int low = 0, high = count - 1;
    while (low < high) {
        int middle = (low + high) / 2;
        if (texelFetch(uSkyTable, ivec2(middle, row), 0).r > random) high = middle;
        else low = middle + 1;
    }
    float before = low > 0 ? texelFetch(uSkyTable, ivec2(low - 1, row), 0).r : 0.0;
    within = clamp((random - before) / max(texelFetch(uSkyTable, ivec2(low, row), 0).r - before, 1e-20), 0.0, 1.0);
    return low;
}

vec3 sampleSky(vec2 sampleUV) {
    ivec2 cells = textureSize(uSkyTable, 0) - ivec2(0, 1);
    vec2 within;
    int row = pickSkyCell(cells.y, cells.y, sampleUV.y, within.y);
    int column = pickSkyCell(row, cells.x, sampleUV.x, within.x);
    float around = ((float(column) + within.x) / float(cells.x) - 0.5) * TAU;
    // Every part of a cell is as likely, so its height is even and not its angle.
    vec2 edges = sin((vec2(row, row + 1) / float(cells.y) - 0.5) * PI);
    float height = mix(edges.x, edges.y, within.y), radius = sqrt(max(0.0, 1.0 - height * height));
    return vec3(radius * sin(around), height, -radius * cos(around));
}

// The density of sampleSky() at a direction.
float skyPdf(vec3 direction) {
    ivec2 cells = textureSize(uSkyTable, 0) - ivec2(0, 1);
    return texelFetch(uSkyTable, clamp(ivec2(panoramaPlace(direction) * vec2(cells)), ivec2(0), cells - 1), 0).g;
}
#else
const bool CHECKS_SKY = false;
#endif
