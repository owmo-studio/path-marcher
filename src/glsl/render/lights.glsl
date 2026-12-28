const int WHOLE_SKY = -1; // all that environment() draws, by a table of how bright each part is
const int SUN_LOBE = 0; // a sun that environment() draws, as a rounded lobe of directions
const int SUN_DISC = 1; // a sun that the renderer draws
const int BALL = 2;     // a sphere or a spot
const int PANEL = 3;    // a rectangle that shines toward cross(u, v)
const int TUBE = 4;

struct Light {
    int kind;
    vec3 center;    // position, or the unit direction toward a sun
    vec3 u, v;      // half-edges of a panel. u is a spot's direction, or half of a tube. v.x is how far a tube's ends curve.
    float size;     // radius of a ball or a tube, how round a panel is, 1 - cos(angle) of a sun's disc, or how tight its lobe is
    vec2 beam;      // angles from the middle of a spot's beam where it starts to fade and where it ends
    float feather;  // how much of the way from its edge to its middle the glow fades
    float focus;    // how fast a panel or a tube dims away from straight ahead. 0 shines evenly.
    vec3 radiance;
    bool visible;   // whether the camera sees it directly. Reflections and glass always show it.
    bool drawn;     // whether the renderer draws it, or the scene's own shapes and sky do
};

#include <lightConstants>
#include <skyLight>

#ifdef LIGHT_COUNT
const float NO_LAMP = 1e30;

// 1 - cos of the angle that a ball fills, kept as a difference so small, distant balls stay precise.
float ballDrop(Light light, float distance2) {
    float sin2 = light.size * light.size / distance2;
    return sin2 >= 1.0 ? 2.0 : sin2 / (1.0 + sqrt(1.0 - sin2));
}

float beamBrightness(Light light, float angle) {
    return 1.0 - smoothstep(light.beam.x, light.beam.y, angle);
}

float beamAngle(Light light, vec3 outward) { return acos(clamp(dot(light.u, outward), -1.0, 1.0)); }

// How bright a light looks at a place on it, from 0 in its middle to 1 at its edge.
float featherBrightness(Light light, float place) {
    return light.feather > 0.0 ? 1.0 - smoothstep(1.0 - light.feather, 1.0, place) : float(place < 1.5);
}

// The same over the whole of a round light, on average.
float featherAverage(Light light) { return 1.0 - light.feather + 0.3 * light.feather * light.feather; }

#ifdef SPREAD_LIGHTS
// How bright a panel or a tube looks from the side, for a view that is this steep: the tangent of the
// angle from straight ahead. A grid in front of a softbox hides its light in the same way.
float spreadBrightness(Light light, float slope) { return max(0.0, 1.0 - light.focus * slope); }

float panelSlope(Light light, vec3 direction) {
    vec3 normal = cross(light.u, light.v);
    return length(cross(normal, direction)) / max(abs(dot(normal, direction)), 1e-20);
}
#endif

// Where a line meets a panel, before rounding its corners: its distance, or -1 when it misses or
// arrives from behind. The place runs from -1 to 1 along u and v.
float panelDistance(Light light, vec3 origin, vec3 direction, out vec2 place) {
    place = vec2(0.0);
    vec3 normal = cross(light.u, light.v);
    float approach = dot(normal, direction);
    if (approach >= 0.0) return -1.0;
    vec3 toCenter = light.center - origin;
    float dist = dot(normal, toCenter) / approach;
    vec3 offset = direction * dist - toCenter;
    float area2 = dot(normal, normal);
    place = vec2(dot(offset, cross(light.v, normal)), dot(offset, cross(normal, light.u))) / area2;
    return dist > 0.0 && max(abs(place.x), abs(place.y)) <= 1.0001 ? dist : -1.0;
}

#ifdef SPREAD_LIGHTS
// The lowest and highest places on a panel that can shine on a point. Nothing does when they are equal.
// Whole is the share of the spread that lands on the panel, roughly.
vec4 panelWindow(Light light, vec3 point, out float whole) {
    vec3 normal = cross(light.u, light.v), offset = point - light.center;
    float area2 = dot(normal, normal);
    vec2 below = vec2(dot(offset, cross(light.v, normal)), dot(offset, cross(normal, light.u))) / area2;
    vec2 reach = max(0.0, dot(offset, normal)) / (area2 * light.focus) * vec2(length(light.v), length(light.u));
    vec4 window = clamp(vec4(below - reach, below + reach), -1.0, 1.0);
    vec2 share = (window.zw - window.xy) / max(2.0 * reach, 1e-20);
    whole = share.x * share.y;
    return window;
}

// Directions as bright as a panel looks from them, straight ahead most often. This suits points where
// most of the spread lands on the panel. Elsewhere, an even pick from the window wastes fewer.
const float MOSTLY_WHOLE = 0.5;

vec3 sampleSpread(Light light, vec2 sampleUV) {
    vec3 normal = normalize(cross(light.u, light.v)), tangent, bitTangent;
    orthonormalBasis(normal, tangent, bitTangent);
    // Solves 3r² - 2r³ = u, the share of the light within a radius r.
    float slope = (0.5 - sin(asin(clamp(1.0 - 2.0 * sampleUV.x, -1.0, 1.0)) / 3.0)) / light.focus;
    float turn = TAU * sampleUV.y;
    return normalize(slope * (cos(turn) * tangent + sin(turn) * bitTangent) - normal);
}

float spreadPdf(Light light, vec3 direction) {
    vec3 normal = normalize(cross(light.u, light.v));
    float cosine = -dot(normal, direction);
    if (cosine <= 0.0) return 0.0;
    return 3.0 * light.focus * light.focus * spreadBrightness(light, panelSlope(light, direction)) / (PI * cosine * cosine * cosine);
}
#endif

// Combine how far a place is from the middle along a light and across it, both squared, into one
// distance. It is 1 on every edge and round near the middle.
float placeFrom(float along2, float across2) { return sqrt(max(0.0, along2 + across2 * (1.0 - along2))); }

// How far a place on a panel is from its middle, from 0 to 1 at its edge, or 2 past a rounded corner.
float panelPlace(Light light, vec2 place) {
    place = abs(place);
    vec2 halves = vec2(length(light.u), length(light.v));
    if (halves.x < halves.y) {
        halves = halves.yx;
        place = place.yx;
    }
    // Corners round equally both ways, so they narrow only the ends of a long panel. Between sharp and
    // fully round, each is part of a squircle.
    float corner = max(0.0, 1.0 - (1.0 - place.x) * halves.x / halves.y);
    corner = min(corner * corner, 0.99999);
    float width2 = (1.0 - corner) / (1.0 - (1.0 - light.size * light.size) * corner);
    float across2 = place.y * place.y / width2;
    return across2 > 1.0003 ? 2.0 : placeFrom(place.x * place.x, across2);
}

#ifdef TUBE_LIGHTS
// Where a line enters and leaves a tube, and whether through its ends (1) or its side (0).
struct TubeHits { vec2 dist, end; };

// A point or direction split into its part across a tube, in xyz, and its part along it, in w.
vec4 alongTube(Light light, vec3 vector) {
    vec3 axis = normalize(light.u);
    float along = dot(vector, axis);
    return vec4(vector - along * axis, along);
}

// Where a line crosses a unit ball or circle, measured from the closest point so that small, distant
// tubes stay precise. It misses when the first distance is the larger one.
vec2 crossUnit(vec4 origin, vec4 direction) {
    float length2 = dot(direction, direction);
    if (length2 < 1e-20) return dot(origin, origin) < 1.0 ? vec2(-1e30, 1e30) : vec2(1e30, -1e30);
    float middle = -dot(origin, direction) / length2;
    vec4 miss = origin + middle * direction;
    float half2 = (1.0 - dot(miss, miss)) / length2;
    return half2 > 0.0 ? middle + vec2(-1.0, 1.0) * sqrt(half2) : vec2(1e30, -1e30);
}

// The line starts at `origin` from the middle of the tube. It leaves before it enters when it misses.
TubeHits crossTube(Light light, vec4 origin, vec4 direction) {
    float curve = light.v.x, straight = length(light.u) - curve;
    vec4 across = vec4(vec3(1.0 / light.size), 0.0);
    vec2 side = crossUnit(origin * across, direction * across);
    vec2 slab = abs(direction.w) > 1e-12
        ? (vec2(-straight, straight) * sign(direction.w) - origin.w) / direction.w
        : (abs(origin.w) <= straight ? vec2(-1e30, 1e30) : vec2(1e30, -1e30));
    TubeHits hits = TubeHits(vec2(max(side.x, slab.x), min(side.y, slab.y)), vec2(slab.x > side.x, slab.y < side.y));
    if (hits.dist.x > hits.dist.y) hits.dist = vec2(1e30, -1e30);
    if (curve > 0.0) {
        // Each round end is half of an ellipsoid. The other half is inside the tube.
        vec4 shape = vec4(vec3(1.0 / light.size), 1.0 / curve);
        for (float which = -1.0; which < 2.0; which += 2.0) {
            vec2 end = crossUnit((origin - vec4(0.0, 0.0, 0.0, which * straight)) * shape, direction * shape);
            if (end.x > end.y) continue;
            if (end.x < hits.dist.x) { hits.dist.x = end.x; hits.end.x = 1.0; }
            if (end.y > hits.dist.y) { hits.dist.y = end.y; hits.end.y = 1.0; }
        }
    }
    return hits;
}

// How far the place where a line meets a tube is from its middle, from 0 to 1 at its outline and ends.
float tubePlace(Light light, vec4 origin, vec4 direction, float dist) {
    vec4 hit = origin + dist * direction;
    float along = min(1.0, abs(hit.w) / length(light.u));
    // How close the line gets to the middle of the tube, out of how wide the tube is where it lands.
    vec3 beside = cross(direction.xyz, origin.xyz);
    float miss2 = dot(beside, beside) / max(dot(direction.xyz, direction.xyz), 1e-12);
    return placeFrom(along * along, min(1.0, miss2 / max(dot(hit.xyz, hit.xyz), 1e-12)));
}

// How far along a tube its light can come from to reach a point, from its middle. The point starts
// from there too.
vec2 tubeWindow(Light light, vec4 origin) {
#ifdef SPREAD_LIGHTS
    if (light.focus > 0.0) return origin.w + vec2(-1.0, 1.0) * (length(origin.xyz) + light.size) / light.focus;
#endif
    return vec2(-1e30, 1e30);
}

// The area of a tube's side, and rough areas of its two ends, inside a window. They set how often each
// gets a sample.
vec3 tubeAreas(Light light, vec2 window) {
    float whole = length(light.u), straight = whole - light.v.x;
    vec2 side = clamp(window, -straight, straight);
    bvec2 ends = bvec2(window.x < -straight && window.y > -whole, window.y > straight && window.x < whole);
    return TAU * light.size * vec3(side.y - side.x, 0.5 * (light.size + light.v.x) * vec2(ends));
}

// A direction toward a random place on a tube, on either side of it.
vec3 sampleTube(Light light, vec3 point, vec2 sampleUV) {
    vec2 window = tubeWindow(light, alongTube(light, point - light.center));
    vec3 areas = tubeAreas(light, window);
    float straight = length(light.u) - light.v.x, share = areas.x / max(areas.x + areas.y + areas.z, 1e-30);
    vec3 axis = normalize(light.u), tangent, bitTangent;
    orthonormalBasis(axis, tangent, bitTangent);
    float along, wide = 1.0;
    if (sampleUV.x < share) {
        vec2 side = clamp(window, -straight, straight);
        along = mix(side.x, side.y, sampleUV.x / share);
    } else {
        // Even over a half ball, stretched to the shape of the end.
        float height = (sampleUV.x - share) / (1.0 - share);
        height = areas.y <= 0.0 ? height : areas.z <= 0.0 ? height - 1.0 : 2.0 * height - 1.0;
        along = sign(height) * straight + height * light.v.x;
        wide = sqrt(max(0.0, 1.0 - height * height));
    }
    float turn = TAU * sampleUV.y;
    vec3 place = axis * along + light.size * wide * (cos(turn) * tangent + sin(turn) * bitTangent);
    return normalize(light.center + place - point);
}

// The density of sampleTube() at a direction, from both places where the line crosses the tube.
float tubePdf(Light light, vec3 point, vec3 toward) {
    vec4 origin = alongTube(light, point - light.center), direction = alongTube(light, toward);
    TubeHits hits = crossTube(light, origin, direction);
    if (hits.dist.x > hits.dist.y) return 0.0;
    vec2 window = tubeWindow(light, origin);
    vec3 areas = tubeAreas(light, window);
    float total = areas.x + areas.y + areas.z, density = 0.0;
    if (total <= 0.0) return 0.0;
    for (int i = 0; i < 2; i++) {
        float dist = i == 0 ? hits.dist.x : hits.dist.y;
        if (dist <= 0.0) continue;
        vec4 hit = origin + dist * direction;
        vec3 wide = hit.xyz / light.size;
        // Surface area over solid angle. Both end terms share a factor that cancels.
        float facing = dot(wide, direction.xyz);
        if ((i == 0 ? hits.end.x : hits.end.y) > 0.5) {
            float area = hit.w < 0.0 ? areas.y : areas.z;
            if (area <= 0.0) continue;
            float height = sqrt(max(0.0, 1.0 - dot(wide, wide)));
            facing = TAU * light.size * (light.v.x * facing + light.size * height * sign(hit.w) * direction.w) / area;
        } else if (hit.w < window.x || hit.w > window.y) continue;
        density += dist * dist / max(abs(facing), 1e-12);
    }
    return density / total;
}
#endif

// Where a ray meets a lamp, or -1 when it misses. Cover is how much of the lamp's brightness it finds
// there, and how much of what is behind the lamp is hidden.
float lampDistance(Light light, vec3 origin, vec3 direction, out float cover) {
    float dist = -1.0;
    cover = 0.0;
    if (light.kind == PANEL) {
        vec2 place;
        dist = panelDistance(light, origin, direction, place);
        if (dist > 0.0) cover = featherBrightness(light, panelPlace(light, place));
#ifdef SPREAD_LIGHTS
        if (light.focus > 0.0) cover *= spreadBrightness(light, panelSlope(light, direction));
#endif
#ifdef TUBE_LIGHTS
    } else if (light.kind == TUBE) {
        vec4 start = alongTube(light, origin - light.center), along = alongTube(light, direction);
        vec2 hits = crossTube(light, start, along).dist;
        if (hits.x <= hits.y) dist = hits.x > 0.0 ? hits.x : hits.y;
        if (dist > 0.0) cover = light.feather > 0.0 ? featherBrightness(light, tubePlace(light, start, along, dist)) : 1.0;
#ifdef SPREAD_LIGHTS
        if (light.focus > 0.0) cover *= spreadBrightness(light, abs(along.w) / max(length(along.xyz), 1e-20));
#endif
#endif
    } else {
        vec3 toCenter = light.center - origin;
        float middle = dot(toCenter, direction);
        vec3 miss = toCenter - middle * direction;
        float half2 = light.size * light.size - dot(miss, miss);
        if (half2 >= 0.0) {
            float reach = sqrt(half2);
            dist = middle > reach ? middle - reach : middle + reach;
            cover = beamBrightness(light, beamAngle(light, -direction)) * featherBrightness(light, length(miss) / light.size);
        }
    }
    return cover > 0.0 ? dist : -1.0;
}

bool isLampFor(Light light, bool fromCamera) { return light.drawn && light.kind >= BALL && (light.visible || !fromCamera); }

// The nearest solid lamp that the renderer draws along a ray, and its brightness from there. Rays from
// the camera pass through hidden lamps.
float nearestLamp(vec3 origin, vec3 direction, bool fromCamera, out vec3 radiance) {
    float nearest = NO_LAMP;
    radiance = vec3(0.0);
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        if (!isLampFor(light, fromCamera)) continue;
        float cover, dist = lampDistance(light, origin, direction, cover);
        if (dist > 0.0 && dist < nearest && cover >= 1.0) {
            nearest = dist;
            radiance = light.radiance;
        }
    }
    return nearest;
}

#ifdef FEATHERED_LIGHTS
// Feathered edges are partly see-through, so a ray goes on behind them.
struct FeatheredLamps {
    vec3 radiance;  // light from every feathered edge along the ray
    float through;  // share of what is behind them that still shows
    float farthest; // distance to the last one, or 0
};

// Everything up to a limit. Light fades on its way through glass that absorbs it, and through fog.
FeatheredLamps featheredLamps(vec3 origin, vec3 direction, float limit, bool fromCamera, vec3 absorption, bool inFog) {
    FeatheredLamps lamps = FeatheredLamps(vec3(0.0), 1.0, 0.0);
    float dists[LIGHT_COUNT], covers[LIGHT_COUNT];
    for (int i = 0; i < LIGHT_COUNT; i++) {
        dists[i] = -1.0;
        covers[i] = 0.0;
        if (!isLampFor(LIGHTS[i], fromCamera)) continue;
        dists[i] = lampDistance(LIGHTS[i], origin, direction, covers[i]);
        if (covers[i] >= 1.0 || dists[i] >= limit) dists[i] = -1.0;
    }
    for (int i = 0; i < LIGHT_COUNT; i++) {
        if (dists[i] <= 0.0) continue;
        float shows = covers[i];
        for (int j = 0; j < LIGHT_COUNT; j++)
            if (dists[j] > 0.0 && (dists[j] < dists[i] || (dists[j] == dists[i] && j < i))) shows *= 1.0 - covers[j];
        vec3 glow = LIGHTS[i].radiance * shows * exp(-dists[i] * absorption);
#ifdef FOG
        if (inFog) glow *= fogTransmittance(origin, direction, dists[i]);
#endif
        lamps.radiance += glow;
        lamps.through *= 1.0 - covers[i];
        lamps.farthest = max(lamps.farthest, dists[i]);
    }
    return lamps;
}
#endif

// Suns that the renderer draws behind everything.
vec3 sunDiscs(vec3 direction, bool fromCamera) {
    vec3 radiance = vec3(0.0);
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        if (light.kind != SUN_DISC || (fromCamera && !light.visible)) continue;
        vec3 offset = direction - light.center;
        float fall = 0.5 * dot(offset, offset);
        if (fall <= light.size) radiance += light.radiance * featherBrightness(light, sqrt(fall / light.size));
    }
    return radiance;
}

vec3 directionAround(vec3 axis, float drop, float turn) {
    float radius = sqrt(max(0.0, drop * (2.0 - drop)));
    vec3 tangent, bitTangent;
    orthonormalBasis(axis, tangent, bitTangent);
    float angle = TAU * turn;
    return normalize(tangent * (radius * cos(angle)) + bitTangent * (radius * sin(angle)) + axis * (1.0 - drop));
}

// A direction from a point toward a random part of a light.
vec3 sampleLight(Light light, vec3 point, vec2 sampleUV) {
#ifdef SKY_LIGHT
    if (light.kind == WHOLE_SKY) return sampleSky(sampleUV);
#endif
    if (light.kind == PANEL) {
        vec2 place = 2.0 * sampleUV - 1.0;
#ifdef SPREAD_LIGHTS
        if (light.focus > 0.0) {
            float whole;
            vec4 window = panelWindow(light, point, whole);
            if (whole >= MOSTLY_WHOLE) return sampleSpread(light, sampleUV);
            place = mix(window.xy, window.zw, sampleUV);
        }
#endif
        return normalize(light.center + place.x * light.u + place.y * light.v - point);
    }
#ifdef TUBE_LIGHTS
    if (light.kind == TUBE) return sampleTube(light, point, sampleUV);
#endif
    if (light.kind == BALL) {
        vec3 toCenter = light.center - point;
        float distance2 = max(dot(toCenter, toCenter), 1e-20);
        return directionAround(toCenter / sqrt(distance2), sampleUV.x * ballDrop(light, distance2), sampleUV.y);
    }
    float drop = sampleUV.x * light.size;
    // A von Mises–Fisher distribution, whose density has a closed form.
    if (light.kind == SUN_LOBE)
        drop = min(2.0, -log(max(1.0 - sampleUV.x * (1.0 - exp(-2.0 * light.size)), 1e-30)) / light.size);
    return directionAround(light.center, drop, sampleUV.y);
}

// The density of sampleLight() at a direction.
float lightPdf(Light light, vec3 point, vec3 direction) {
#ifdef SKY_LIGHT
    if (light.kind == WHOLE_SKY) return skyPdf(direction);
#endif
    if (light.kind == PANEL) {
        vec2 place;
        float dist = panelDistance(light, point, direction, place), area = 4.0;
#ifdef SPREAD_LIGHTS
        if (light.focus > 0.0) {
            float whole;
            vec4 window = panelWindow(light, point, whole);
            if (whole >= MOSTLY_WHOLE) return spreadPdf(light, direction);
            vec2 sides = window.zw - window.xy;
            area = sides.x * sides.y;
            if (area <= 0.0 || any(greaterThan(vec4(window.xy - place, place - window.zw), vec4(1e-4)))) return 0.0;
        }
#endif
        return dist > 0.0 ? dist * dist / (area * -dot(cross(light.u, light.v), direction)) : 0.0;
    }
#ifdef TUBE_LIGHTS
    if (light.kind == TUBE) return tubePdf(light, point, direction);
#endif
    vec3 axis = light.center;
    float drop = light.size;
    if (light.kind == BALL) {
        vec3 toCenter = light.center - point;
        float distance2 = max(dot(toCenter, toCenter), 1e-20);
        axis = toCenter / sqrt(distance2);
        drop = ballDrop(light, distance2);
    }
    vec3 offset = direction - axis;
    float fall = 0.5 * dot(offset, offset); // 1 - cos of the angle from the axis
    if (light.kind == SUN_LOBE) return drop / (TAU * (1.0 - exp(-2.0 * drop))) * exp(-drop * fall);
    // Rounding can push a sampled direction just past the edge.
    return fall <= drop * 1.001 ? 1.0 / (TAU * drop) : 0.0;
}

// How a light looks from a point: the direction to the middle of the part above the surface, the solid
// angle of the whole light, how much of it is above the surface from 0 to 1, and roughly how much light
// arrives. Mist has no surface, so it passes a zero normal.
struct LightView {
    vec3 toward;
    float solidAngle, above, arriving;
};

#ifdef SPREAD_LIGHTS
// Shrink a panel or a tube to the part that can shine on a point, about as bright as it looks from
// there. Returns whether any part can.
bool narrowTo(inout Light light, vec3 point) {
    float slope;
    if (light.kind == PANEL) {
        float whole;
        vec4 window = panelWindow(light, point, whole);
        vec2 halves = 0.5 * (window.zw - window.xy), middle = 0.5 * (window.xy + window.zw);
        if (min(halves.x, halves.y) <= 0.0) return false;
        light.center += middle.x * light.u + middle.y * light.v;
        slope = panelSlope(light, light.center - point);
        light.u *= halves.x;
        light.v *= halves.y;
#ifdef TUBE_LIGHTS
    } else {
        vec4 origin = alongTube(light, point - light.center);
        float whole = length(light.u);
        vec2 window = clamp(tubeWindow(light, origin), -whole, whole);
        if (window.x >= window.y) return false;
        slope = abs(0.5 * (window.x + window.y) - origin.w) / max(length(origin.xyz), 1e-20);
        light.center += 0.5 * (window.x + window.y) / whole * light.u;
        light.u *= 0.5 * (window.y - window.x) / whole;
#endif
    }
    // The middle can be dark while a corner still shines.
    light.radiance *= max(0.1, spreadBrightness(light, slope));
    return true;
}
#endif

LightView viewLight(Light light, vec3 point, vec3 normal) {
    LightView view;
#ifdef SKY_LIGHT
    // The sky is all around, so judge it by its average. Its size is that of its bright parts together.
    if (light.kind == WHOLE_SKY) return LightView(normal == vec3(0.0) ? vec3(0.0, 1.0, 0.0) : normal, light.size, 1.0, luma(light.radiance) * PI);
#endif
    float wide; // sine of the angle it fills, from its middle to its edge
    float glow;
    if (light.kind < BALL) {
        glow = luma(light.radiance) * featherAverage(light);
        view.toward = light.center;
        view.solidAngle = light.kind == SUN_LOBE ? TAU / light.size : TAU * light.size;
        wide = light.kind == SUN_LOBE ? min(1.0, 2.0 / sqrt(light.size)) : sqrt(light.size * (2.0 - light.size));
    } else {
#ifdef SPREAD_LIGHTS
        // Judge a panel or a tube by the part of it that can shine here.
        if (light.focus > 0.0 && !narrowTo(light, point)) return LightView(vec3(0.0, 1.0, 0.0), 0.0, 0.0, 0.0);
#endif
        glow = luma(light.radiance) * featherAverage(light);
        vec3 toCenter = light.center - point;
        float distance2 = max(dot(toCenter, toCenter), 1e-20);
        view.toward = toCenter / sqrt(distance2);
        if (light.kind == BALL) {
            view.solidAngle = TAU * ballDrop(light, distance2);
            wide = min(1.0, light.size / sqrt(distance2));
            // Judge a spot by the part of the ball nearest the middle of its beam.
            glow *= beamBrightness(light, max(0.0, beamAngle(light, -view.toward) - asin(wide)));
#ifdef TUBE_LIGHTS
        } else if (light.kind == TUBE) {
            float halfLength = length(light.u), dist = sqrt(distance2);
            float end = abs(dot(light.u, view.toward)) / halfLength;
            view.solidAngle = light.size / dist * (4.0 * halfLength * sqrt(max(0.0, 1.0 - end * end)) / sqrt(distance2 + halfLength * halfLength)
                + PI * light.size * end / dist);
            wide = (abs(dot(normal, light.u)) + light.size) / dist;
#endif
        } else {
            vec3 facing = cross(light.u, light.v);
            float height = -dot(facing, toCenter);
            view.solidAngle = 4.0 * max(height, 0.0) / (sqrt(distance2) * (distance2 + length(facing)));
            wide = (abs(dot(normal, light.u)) + abs(dot(normal, light.v))) / sqrt(distance2);
            if (height <= 0.0) glow = view.solidAngle = 0.0;
        }
    }
    if (normal == vec3(0.0)) {
        view.above = 1.0;
        view.arriving = glow * view.solidAngle;
        return view;
    }
    float rise = dot(normal, view.toward);
    view.above = view.solidAngle > 0.0 ? clamp((rise + wide) / max(2.0 * wide, 1e-6), 0.0, 1.0) : 0.0;
    view.arriving = glow * view.solidAngle * clamp(rise + wide, 0.0, 1.0);
    // An edge can shine while the middle is below the surface. Judge the light by the middle of what shows.
    if (abs(rise) < wide) view.toward = normalize(view.toward + normal * (0.5 * (wide - rise)));
    return view;
}
#endif
