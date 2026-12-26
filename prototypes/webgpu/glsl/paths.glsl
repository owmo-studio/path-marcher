// Everything the staged renderer keeps between stages. A path has one slot per pixel of the tile. The stages use
// the renderer's own Path and March, and its functions for each part of the work.
uniform int uTileSize;
uniform vec2 uTileOrigin;
uniform vec2 uTileExtent;
uniform int uFirstSample;
uniform int uLastSample;
uniform int uMarchBudget;

layout(std430, set = 0, binding = 2) buffer PathFloats { vec4 pathFloats[]; };
layout(std430, set = 0, binding = 3) buffer PathInts { uvec4 pathInts[]; };
layout(std430, set = 0, binding = 4) buffer Queues { uint queues[]; };
layout(std430, set = 0, binding = 5) buffer Counts { uint counts[]; };

// Queues of path numbers. The marching and ending queues come in pairs that swap roles every round.
const uint MARCHING = 0u, HITS = 2u, ENDING = 3u;
const uint WALKING = 5u; // hits that go on inside wax
const uint ROUND = 6u;

// Fields of pathFloats.
const uint ORIGIN = 0u;     // xyz, and how far this ray may go
const uint DIRECTION = 1u;  // xyz, and where the march can stop looking
const uint MARCHED = 2u;    // distance, side it started on, next cell wall or the point before the last one, slope
const uint BRACKET = 3u;    // lower, upper, and the clearance at each
const uint THROUGHPUT = 4u; // rgb, and the facing ratio for the alpha channel
const uint LIGHT = 5u;      // rgb, and the plain facing ratio
const uint MEDIUM = 6u;     // absorption, and the last index of refraction
const uint EXTRA = 7u;      // weight of facing, cloudiness, events in cloudy glass, wavelength
const uint LAMP_SHARE = 8u; // rgb, and the share of the sky
const uint CUT = 9u;        // for a surface that a cell wall cuts off
// A light check marches before the path's next ray.
const uint CHECK_FROM = 10u;   // xyz, and how far it may go
const uint CHECK_TOWARD = 11u;
const uint CHECK_LIGHT = 12u;  // what the check adds if nothing is in the way
const uint CHECK_WEIGHT = 13u; // how much lamps in front of an obstacle count

// pathInts holds the steps of this march, the steps of the whole path, bounce and flags, and the sample.
const uint REFRACTED = 0x10000u;
const uint BLANK = 0x20000u;    // no sample yet
const uint CHECKING = 0x40000u; // this march is a light check
const uint DONE = 0x80000u;     // the path has ended, after a check if there is one
const uint IS_CUT = 0x100000u;

uint pathCount() { return uint(uTileSize * uTileSize); }
vec4 readPath(uint at, uint field) { return pathFloats[field * pathCount() + at]; }
void writePath(uint at, uint field, vec4 value) { pathFloats[field * pathCount() + at] = value; }
uint readQueue(uint queue, uint slot) { return queues[queue * pathCount() + slot]; }
void push(uint queue, uint at) { queues[queue * pathCount() + atomicAdd(counts[queue], 1u)] = at; }
uvec2 pathPixel(uint at) { return uvec2(uTileOrigin) + uvec2(at % uint(uTileSize), at / uint(uTileSize)); }

March loadMarch(uint at, uvec4 state, float end) {
    vec4 marched = readPath(at, MARCHED), bracket = readPath(at, BRACKET);
    March march;
    march.dist = marched.x;
    march.end = end;
    march.over = march.hit = false;
    march.steps = int(state.x);
    march.startSide = marched.y;
    march.lower = bracket.x;
    march.upper = bracket.y;
    march.lowerClearance = bracket.z;
    march.upperClearance = bracket.w;
#ifdef LONGER_STEPS
    march.slope = marched.w;
#endif
#ifdef SCENE_HAS_CUT_FACES
    // Only one of these is ever set, so they share a number.
    march.nextFaceDist = marched.z > 0.0 ? marched.z : -1.0;
    march.beforeFace = marched.z < 0.0 ? -marched.z : -1.0;
    march.cut = vec4(0.0);
#endif
    return march;
}

void saveMarch(uint at, March march) {
    vec4 marched = vec4(march.dist, march.startSide, 0.0, 0.0);
#ifdef LONGER_STEPS
    marched.w = march.slope;
#endif
#ifdef SCENE_HAS_CUT_FACES
    marched.z = march.nextFaceDist > 0.0 ? march.nextFaceDist : march.beforeFace > 0.0 ? -march.beforeFace : 0.0;
#endif
    writePath(at, MARCHED, marched);
    writePath(at, BRACKET, vec4(march.lower, march.upper, march.lowerClearance, march.upperClearance));
}

Path loadPath(uint at, uvec4 state) {
    vec4 origin = readPath(at, ORIGIN), direction = readPath(at, DIRECTION);
    vec4 light = readPath(at, LIGHT), throughput = readPath(at, THROUGHPUT), medium = readPath(at, MEDIUM), extra = readPath(at, EXTRA);
    Path path = startPath(origin.xyz, direction.xyz);
    path.light = light.rgb;
    path.facingRatio = light.a;
    path.throughput = throughput.rgb;
    path.facingAlpha = throughput.a;
    path.mediumAbsorption = medium.rgb;
    path.trace.lastIOR = medium.a;
    path.trace.isRefracted = (state.z & REFRACTED) != 0u;
    path.trace.facingWeight = extra.x;
    path.bounce = int(state.z & 0xffffu);
    path.steps = int(state.y);
#ifdef CLOUDY_GLASS
    path.mediumCloudiness = extra.y;
    path.glassEvents = int(extra.z);
#endif
#ifdef DISPERSIVE_GLASS
    path.trace.wavelength = extra.w;
#endif
#ifdef LIGHT_COUNT
    vec4 share = readPath(at, LAMP_SHARE);
    path.trace.lampShare = share.rgb;
#ifdef SHARES_SKY
    path.trace.skyShare = share.a;
#endif
#endif
    startSobol(pathPixel(at), state.w - 1u);
    return path;
}

// Give a path its next ray, and send it off. `flags` can hold a light check that goes first.
void sendPath(uint at, inout Path path, uint flags, uint chosen) {
    uint now = counts[ROUND] & 1u;
    aimPath(path);
    March march = startMarch(path.origin, path.direction, path.limit);
    writePath(at, ORIGIN, vec4(path.origin, path.limit));
    writePath(at, DIRECTION, vec4(path.direction, march.end));
    writePath(at, THROUGHPUT, vec4(path.throughput, path.facingAlpha));
    writePath(at, LIGHT, vec4(path.light, path.facingRatio));
    writePath(at, MEDIUM, vec4(path.mediumAbsorption, path.trace.lastIOR));
    vec4 extra = vec4(path.trace.facingWeight, 0.0, 0.0, 0.0);
#ifdef CLOUDY_GLASS
    extra.yz = vec2(path.mediumCloudiness, path.glassEvents);
#endif
#ifdef DISPERSIVE_GLASS
    extra.w = path.trace.wavelength;
#endif
    writePath(at, EXTRA, extra);
#ifdef LIGHT_COUNT
#ifdef SHARES_SKY
    writePath(at, LAMP_SHARE, vec4(path.trace.lampShare, path.trace.skyShare));
#else
    writePath(at, LAMP_SHARE, vec4(path.trace.lampShare, 1.0));
#endif
    if ((flags & CHECKING) != 0u) march = startMarch(readPath(at, CHECK_FROM).xyz, readPath(at, CHECK_TOWARD).xyz, readPath(at, CHECK_FROM).w);
#endif
    saveMarch(at, march);
    pathInts[at] = uvec4(0u, uint(path.steps), uint(path.bounce) | (path.trace.isRefracted ? REFRACTED : 0u) | flags, chosen);
    push(MARCHING + 1u - now, at);
}
