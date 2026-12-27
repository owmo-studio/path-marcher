#ifdef CHECKS_SUBSURFACE
// Lights are checked from one of the points where a walk scatters. Which one is up to chance, in
// proportion to `weight`: the most light that could still get out from there. `total` adds up all of them.
struct KeptPoint {
    vec3 point, throughput, sigma;
    float clearance, weight, total;
    vec3 last; // where the walk scattered last, if it did
};
#endif

// Random walk through a scattering medium below the surface, one mean free path per channel.
// Radius scaling: Chiang, Kutz and Burley 2016, "Practical and Controllable Subsurface Scattering for Production
// Path Tracing". Their fit for the albedo returns too little light for colors above 0.8, so solve van de Hulst's
// reflectance of a thick body instead: color = (1 - s) (1 - 0.139 s) / (1 + 1.17 s), where s² = 1 - albedo.
// Returns false when the path is absorbed. Otherwise point and direction leave the body.
bool subsurfaceWalk(vec3 color, vec3 radius, inout vec3 point, inout vec3 direction, float clearance, out vec3 throughput
#ifdef CHECKS_SUBSURFACE
    , out KeptPoint kept
#endif
) {
    vec3 linear = 1.139 + 1.17 * color;
    vec3 s = 2.0 * (1.0 - color) / (linear + sqrt(linear * linear - 0.556 * (1.0 - color)));
    vec3 albedo = 1.0 - s * s;
    vec3 fit = 1.9 - color + 3.5 * (color - 0.8) * (color - 0.8);
    // A flight much shorter than the surface offset cannot be resolved.
    vec3 sigma = 1.0 / (max(radius, vec3(10.0 * EPSILON)) * fit);

#ifdef CHECKS_SUBSURFACE
    kept = KeptPoint(point, vec3(0.0), sigma, 0.0, 0.0, 0.0, point);
#endif
    throughput = vec3(1.0);
    int queries = SSS_MAX_QUERIES;
    for (uint walkStep = 0u; walkStep < SSS_MAX_STEPS; walkStep++) {
        // Draw the flight from one channel, then weight all three by the mixture of their densities.
        vec3 channel = throughput / (throughput.r + throughput.g + throughput.b);
        float pick = interiorSample(FLIGHT_CHANNEL, walkStep);
        float sigmaPicked, unused;
        if (pick < channel.r) {
            sigmaPicked = sigma.r;
            unused = pick / channel.r;
        } else if (pick < channel.r + channel.g || channel.b <= 0.0) {
            sigmaPicked = sigma.g;
            unused = (pick - channel.r) / max(channel.g, 1e-30);
        } else {
            sigmaPicked = sigma.b;
            unused = (pick - channel.r - channel.g) / channel.b;
        }
        float flight = -log(max(1.0 - interiorSample(FLIGHT_DISTANCE, walkStep), 1e-30)) / sigmaPicked;

        bool exits;
        flight = interiorMarch(point, direction, flight, clearance, queries, exits);
        point += direction * flight;
        vec3 transmittance = exp(-sigma * flight);
        if (exits) {
            throughput *= transmittance / dot(channel, transmittance);
            return true;
        }
        if (queries <= 0) return false;
        throughput *= albedo * sigma * transmittance / dot(channel, sigma * transmittance);

        float peak = max(throughput.r, max(throughput.g, throughput.b));
        if (!(peak > 0.0)) return false;
#ifndef DISABLE_RUSSIAN_ROULETTE
        // End paths in proportion to the energy they have lost. Survivors carry the energy of
        // those that end, so the mean is unchanged. The position of the channel draw within its
        // own interval is still uniform, so it can make this decision.
        float survival = min(1.0, peak);
        if (unused >= survival) return false;
        throughput /= survival;
        unused /= survival;
#endif

#ifdef CHECKS_SUBSURFACE
        // What is left of the channel draw is uniform once more, so it can choose the point too.
        float weight = dot(throughput, exp(-sigma * clearance));
        kept.total += weight;
        if (unused * kept.total < weight) {
            kept.point = point;
            kept.throughput = throughput;
            kept.clearance = clearance;
            kept.weight = weight;
        }
        kept.last = point;
#endif

        direction = uniformSphere(vec2(interiorSample(PHASE_DIRECTION, walkStep), interiorSample(PHASE_DIRECTION + 1u, walkStep)));
    }
    return false;
}
