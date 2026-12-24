void crossSurface(inout Trace trace, float iorTransmitted) {
    trace.isRefracted = !trace.isRefracted;
    trace.lastIOR = iorTransmitted;
}

#ifdef GLASS
// Rough glass is covered in microscopic bumps, and light often runs into a second one on its way. One
// bounce alone drops that light: up to 70% of it, leaving glass at full roughness. Here it goes on from
// a fresh bump until it gets away. On average that divides the one-bounce result by the share that
// escapes, so all the light comes back at any roughness, index and wavelength, with nothing to fit.
const uint MAX_BUMPS = 32u;

vec2 bumpPair(uint draw) { return draw == 0u ? shuffledPair(BUMPS) : randomPair(draw); }

// Chance that light leaves in this direction without meeting another bump, on the side it reflects or
// refracts to. It is the height-correlated Smith term that the one-bounce lobes already include.
float escapeChance(in Lobes s, vec3 light, bool reflects) {
    vec2 slopeWidth = vec2(s.mat.roughnessX, s.mat.roughnessY);
    vec3 localView = normalize(s.viewLocal);
    vec3 localLight = toLocal(s.t, s.b, s.n, reflects ? light : -light);
    if (localLight.z <= 0.0 || localView.z <= 0.0) return 0.0;
    float viewRoot = length(vec3(localView.xy * slopeWidth, localView.z));
    float lightRoot = length(vec3(localLight.xy * slopeWidth, localLight.z));
    return localLight.z * (viewRoot + localView.z) / (localLight.z * viewRoot + localView.z * lightRoot);
}

// Send light on from one more bump. Returns whether it got away.
bool tryBump(in Lobes s, uint draw, float iorTransmitted, out vec3 facet, out vec3 light, out bool reflects) {
    facet = D_GGX_VNDF(s.viewLocal, s.mat.roughnessX, s.mat.roughnessY, bumpPair(2u * draw));
    facet = normalize(toWorld(s.t, s.b, s.n, facet));
    vec2 choice = bumpPair(2u * draw + 1u);
    reflects = choice.x < F_Dielectric(clamp(dot(s.view, facet), 0.0, 1.0), s.iorIncident, iorTransmitted);
    light = reflects ? reflect(-s.view, facet) : refract(-s.view, facet, s.iorIncident / iorTransmitted);
    return choice.y < escapeChance(s, light, reflects);
}

// Follow light that ran into another bump until it gets away. `carried` is what it is worth by then.
vec4 bounceBetweenBumps(in Lobes s, vec3 carried, float iorTransmitted, out vec3 rayOutgoing, inout Trace trace, out bool reflects) {
    vec3 facet;
    reflects = false;
    rayOutgoing = vec3(0.0);
    if (dot(s.n, s.view) <= 0.0) return vec4(0.0);
    for (uint bump = 1u; bump < MAX_BUMPS; bump++) {
        if (!tryBump(s, bump, iorTransmitted, facet, rayOutgoing, reflects)) continue;
        if (!reflects) {
            crossSurface(trace, iorTransmitted);
            float eta = s.iorIncident / iorTransmitted;
            return vec4(carried * (eta * eta), 1.0);
        }
        // Lights compare this density with their own, so use the one that evaluateLobes knows.
        float NoL, NoV;
        if (!litFromAbove(s, rayOutgoing, NoL, NoV)) return vec4(0.0);
        vec3 F_dielectric, F;
        float reflectance = baseReflectance(s, clamp(dot(s.view, facet), 0.0, 1.0), F_dielectric, F);
        float density = reflectionLobe(s, rayOutgoing, NoL, NoV, facet, F, reflectionChance(s, reflectance, F_dielectric)).a;
        return vec4(carried * s.mat.specularTint * density, density);
    }
    return vec4(0.0);
}

// Rough glass toward one direction on its far side. rgb is the light it lets through, cosine included, and
// a is the density of reaching that direction by refracting off one bump. From Walter et al. 2007,
// "Microfacet Models for Refraction through Rough Surfaces".
vec4 refractionLobe(in Lobes s, vec3 light) {
    float NoV = min(dot(s.n, s.view), 1.0);
    if (NoV <= 0.0 || dot(s.n, light) >= 0.0) return vec4(0.0);
    vec3 facet = normalize(s.iorIncident * s.view + s.iorTransmitted * light);
    if (dot(facet, s.n) < 0.0) facet = -facet;
    float VoH = dot(s.view, facet), LoH = dot(light, facet);
    if (VoH <= 0.0 || LoH >= 0.0) return vec4(0.0);

    float density;
    if (s.mat.anisotropy == 0.0) {
        density = pdfGGXVisibleReflection(NoV, s.mat.roughnessX, D_GGX_Isotropic(s.n, facet, s.mat.roughnessX));
    } else {
        vec2 slopeWidth = vec2(s.mat.roughnessX, s.mat.roughnessY);
        density = pdfGGXVisibleReflection(normalize(s.viewLocal), slopeWidth,
            D_GGX_Anisotropic(toLocal(s.t, s.b, s.n, facet), slopeWidth));
    }
    // From the density of a reflection to that of the bump, and from there to the refracted direction.
    float stretch = s.iorIncident * VoH + s.iorTransmitted * LoH;
    density *= 4.0 * VoH * s.iorTransmitted * s.iorTransmitted * -LoH / (stretch * stretch);

    vec3 F_dielectric, F;
    float reflectance = baseReflectance(s, min(VoH, 1.0), F_dielectric, F);
    float passes = s.transmittingDielectric * (1.0 - F_dielectric.r), eta = s.iorIncident / s.iorTransmitted;
    return vec4(vec3(s.baseShare * passes * eta * eta * escapeChance(s, light, false) * (1.0 + s.glassLoss) * density),
        s.baseShare * passes / max(s.opaqueShare + reflectance + passes, 1e-6) * density);
}

// A light check knows its direction already, so it needs the share that escapes. The number of extra
// bumps until light gets away averages to exactly the light that one bounce leaves out.
float extraBumps(in Lobes s) {
    vec3 facet, light;
    bool reflects;
    for (uint bump = 0u; bump < MAX_BUMPS; bump++)
        if (tryBump(s, MAX_BUMPS + bump, s.iorTransmitted, facet, light, reflects)) return float(bump);
    return float(MAX_BUMPS);
}
#endif
