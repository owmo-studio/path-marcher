#version 300 es
// Turn queue lengths into dispatch sizes. PREPARES_MARCH also begins a round, and PREPARES_WALK is for wax.
layout(std430, set = 0, binding = 5) buffer Counts { uint counts[]; };
layout(std430, set = 0, binding = 6) buffer Arguments { uint arguments[]; };
const uint MARCHING = 0u, HITS = 2u, ENDING = 3u, WALKING = 5u, ROUND = 6u;

void prepare(uint stage, uint count) {
    arguments[3u * stage] = (count + 63u) / 64u;
    arguments[3u * stage + 1u] = 1u;
    arguments[3u * stage + 2u] = 1u;
}

void main() {
#ifdef PREPARES_MARCH
    uint now = (++counts[ROUND]) & 1u;
    counts[MARCHING + 1u - now] = 0u;
    counts[HITS] = 0u;
    counts[WALKING] = 0u;
    counts[ENDING + 1u - now] = 0u;
    prepare(0u, counts[MARCHING + now]);
#elif defined(PREPARES_WALK)
    prepare(3u, counts[WALKING]);
#else
    uint now = counts[ROUND] & 1u;
    prepare(1u, counts[HITS]);
    prepare(2u, counts[ENDING + now]);
#endif
}
