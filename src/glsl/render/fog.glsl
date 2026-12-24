#ifdef FOG
// Two questions describe the fog: how much of it lies along a ray, and where a ray meets it.
// Both have exact answers for even fog and for fog that thins with height.

// Fog density at a height above FOG_GROUND, kept within what floats can hold.
float fogDensity(float height) { return FOG_DENSITY * exp(clamp(-FOG_FALLOFF * height, -60.0, 40.0)); }

// Share of light that crosses a distance without meeting mist.
float fogTransmittance(vec3 origin, vec3 direction, float dist) {
    // Measure from the lower end, where the fog is thicker. It is the same in both directions.
    float rise = direction.y * dist;
    float thinning = FOG_FALLOFF * abs(rise);
    // The average of exp(-thinning * t) for t from 0 to 1.
    float average = thinning < 1e-3 ? 1.0 - 0.5 * thinning : (1.0 - exp(-thinning)) / thinning;
    return exp(-fogDensity(origin.y - FOG_GROUND + min(rise, 0.0)) * dist * average);
}

// Distance at which a ray meets mist, for a uniform random number. Rising rays can miss it all.
float fogDistance(vec3 origin, vec3 direction, float random) {
    // From high above the fog, start where there is enough to meet: a billionth of the full density.
    float skipped = 0.0, height = origin.y - FOG_GROUND;
    if (direction.y < 0.0 && FOG_FALLOFF * height > 20.0)
        skipped = (FOG_FALLOFF * height - 20.0) / (-FOG_FALLOFF * direction.y);
    float level = -log(max(1.0 - random, 1e-30)) / fogDensity(height + direction.y * skipped); // at even density
    float climb = FOG_FALLOFF * direction.y * level;
    if (climb >= 1.0) return 1e30;
    return skipped + (abs(climb) < 1e-3 ? level * (1.0 + 0.5 * climb) : -log(1.0 - climb) * level / climb);
}

// Share of light that mist scatters into one direction, per unit of solid angle. `turn` is the cosine of the
// angle it turns by, so 1 goes straight on. With FOG_FORWARD at 0 it is the same everywhere. From Henyey and
// Greenstein 1941, "Diffuse radiation in the Galaxy", where FOG_FORWARD is the average of `turn`.
float mistShare(float turn) {
    float side = 1.0 + FOG_FORWARD * FOG_FORWARD - 2.0 * FOG_FORWARD * turn;
    return 0.25 / PI * (1.0 - FOG_FORWARD * FOG_FORWARD) / (side * sqrt(side));
}
#endif
