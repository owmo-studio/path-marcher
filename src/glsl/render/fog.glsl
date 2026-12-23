#ifdef FOG
// Two questions describe the fog: how much of it lies along a ray, and where a ray meets it.
// Both have exact answers for even fog and for fog that thins with height.

// Fog density where a ray starts. Far below y = 0 it stops growing, before floats overflow.
float fogDensity(vec3 point) { return FOG_DENSITY * exp(min(-FOG_FALLOFF * point.y, 40.0)); }

// Share of light that crosses a distance without meeting mist.
float fogTransmittance(vec3 origin, vec3 direction, float dist) {
    float climb = FOG_FALLOFF * direction.y * dist;
    // The average of exp(-climb * t) for t from 0 to 1.
    float average = abs(climb) < 1e-3 ? 1.0 - 0.5 * climb : (1.0 - exp(-climb)) / climb;
    return exp(-fogDensity(origin) * dist * average);
}

// Distance at which a ray meets mist, for a uniform random number. Rising rays can miss it all.
float fogDistance(vec3 origin, vec3 direction, float random) {
    float level = -log(max(1.0 - random, 1e-30)) / fogDensity(origin); // distance at the starting density
    float climb = FOG_FALLOFF * direction.y * level;
    if (climb >= 1.0) return 1e30;
    return abs(climb) < 1e-3 ? level * (1.0 + 0.5 * climb) : -log(1.0 - climb) * level / climb;
}
#endif
