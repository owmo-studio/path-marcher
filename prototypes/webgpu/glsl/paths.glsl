// Everything the staged renderer keeps between stages. A path has one slot per pixel of the tile.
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
const uint DIRECTION = 1u;  // xyz, and which side of the surface the ray started on, or 2 before its first reading
const uint BRACKET = 2u;    // lower, upper, and the clearance at each
const uint MARCHED = 3u;    // distance, field, next cell wall, weight of facing
const uint THROUGHPUT = 4u; // rgb, and the facing ratio for the alpha channel
const uint LIGHT = 5u;      // rgb, and the plain facing ratio
const uint MEDIUM = 6u;     // absorption, and the last index of refraction
#ifdef LIGHT_COUNT
const uint LAMP_SHARE = 7u; // rgb, and the share of the sky
// A light check marches before the path's next ray, which waits here.
const uint CHECK_LIGHT = 8u;    // what the check adds if nothing is in the way
const uint NEXT_ORIGIN = 9u;
const uint NEXT_DIRECTION = 10u;
#endif

// pathInts holds the steps of this ray, the steps of the whole path, bounce and flags, and the sample.
const uint REFRACTED = 0x10000u, EXACT = 0x20000u, ESCAPED = 0x40000u, EXHAUSTED = 0x80000u, BLANK = 0x100000u;
// This ray is a light check, and this path ends after it.
const uint CHECKING = 0x200000u, LAST = 0x400000u;

uint pathCount() { return uint(uTileSize * uTileSize); }
vec4 readPath(uint path, uint field) { return pathFloats[field * pathCount() + path]; }
void writePath(uint path, uint field, vec4 value) { pathFloats[field * pathCount() + path] = value; }
uint readQueue(uint queue, uint slot) { return queues[queue * pathCount() + slot]; }
void push(uint queue, uint path) { queues[queue * pathCount() + atomicAdd(counts[queue], 1u)] = path; }
uvec2 pathPixel(uint path) { return uvec2(uTileOrigin) + uvec2(path % uint(uTileSize), path / uint(uTileSize)); }

// Give a path its next ray.
void sendRay(uint path, vec3 origin, vec3 direction) {
    writePath(path, ORIGIN, vec4(origin, float(MAX_DIST)));
    writePath(path, DIRECTION, vec4(direction, 2.0));
}
