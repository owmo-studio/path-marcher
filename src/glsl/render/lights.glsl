const int SUN_LOBE = 0; // a sun that environment() draws, as a rounded lobe of directions
const int SUN_DISC = 1; // a sun that the renderer draws
const int BALL = 2;     // a sphere or a spot
const int PANEL = 3;    // a rectangle that shines toward cross(u, v)

struct Light {
    int kind;
    vec3 center;    // position, or the unit direction toward a sun
    vec3 u, v;      // half-edges of a panel. u is the direction of a spot's beam.
    float size;     // radius of a ball, 1 - cos(angle) of a sun's disc, or how tight a sun's lobe is
    vec2 beam;      // cosines where a spot's beam ends and where it reaches full brightness
    vec3 radiance;
    bool visible;   // whether the camera sees it directly. Reflections and glass always show it.
    bool drawn;     // whether the renderer draws it, or the scene's own shapes and sky do
};

#include <lightConstants>

#ifdef LIGHT_COUNT
const float NO_LAMP = 1e30;

// 1 - cos of the angle that a ball fills, kept as a difference so small, distant balls stay precise.
float ballDrop(Light light, float distance2) {
    float sin2 = light.size * light.size / distance2;
    return sin2 >= 1.0 ? 2.0 : sin2 / (1.0 + sqrt(1.0 - sin2));
}

float beamBrightness(Light light, vec3 outward) {
    return smoothstep(light.beam.x, light.beam.y, dot(light.u, outward));
}

// Where a line meets a panel: its distance, or -1 when it misses or arrives from behind.
float panelDistance(Light light, vec3 origin, vec3 direction) {
    vec3 normal = cross(light.u, light.v);
    float approach = dot(normal, direction);
    if (approach >= 0.0) return -1.0;
    vec3 toCenter = light.center - origin;
    float dist = dot(normal, toCenter) / approach;
    vec3 offset = direction * dist - toCenter;
    float area2 = dot(normal, normal);
    vec2 place = abs(vec2(dot(offset, cross(light.v, normal)), dot(offset, cross(normal, light.u)))) / area2;
    return dist > 0.0 && max(place.x, place.y) <= 1.0001 ? dist : -1.0;
}

// The nearest lamp that the renderer draws along a ray, and its brightness from there. Rays from the
// camera pass through hidden lamps.
float nearestLamp(vec3 origin, vec3 direction, bool fromCamera, out vec3 radiance) {
    float nearest = NO_LAMP;
    radiance = vec3(0.0);
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        if (!light.drawn || light.kind < BALL || (fromCamera && !light.visible)) continue;
        float dist = -1.0;
        vec3 glow = light.radiance;
        if (light.kind == PANEL) {
            dist = panelDistance(light, origin, direction);
        } else {
            vec3 toCenter = light.center - origin;
            float middle = dot(toCenter, direction);
            vec3 miss = toCenter - middle * direction;
            float half2 = light.size * light.size - dot(miss, miss);
            if (half2 >= 0.0) {
                float reach = sqrt(half2);
                dist = middle > reach ? middle - reach : middle + reach;
                glow *= beamBrightness(light, -direction);
            }
        }
        if (dist > 0.0 && dist < nearest && glow != vec3(0.0)) {
            nearest = dist;
            radiance = glow;
        }
    }
    return nearest;
}

// Suns that the renderer draws behind everything.
vec3 sunDiscs(vec3 direction, bool fromCamera) {
    vec3 radiance = vec3(0.0);
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        if (light.kind != SUN_DISC || (fromCamera && !light.visible)) continue;
        vec3 offset = direction - light.center;
        if (0.5 * dot(offset, offset) <= light.size) radiance += light.radiance;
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
    if (light.kind == PANEL) {
        vec2 place = 2.0 * sampleUV - 1.0;
        return normalize(light.center + place.x * light.u + place.y * light.v - point);
    }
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
    if (light.kind == PANEL) {
        float dist = panelDistance(light, point, direction);
        return dist > 0.0 ? dist * dist / (4.0 * -dot(cross(light.u, light.v), direction)) : 0.0;
    }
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

// How a light looks from a point: the direction to its middle, the solid angle it fills, the part
// of it above the surface from 0 to 1, and roughly how much light arrives. Mist has no surface, so
// it passes a zero normal.
struct LightView {
    vec3 toward;
    float solidAngle, above, arriving;
};

LightView viewLight(Light light, vec3 point, vec3 normal) {
    LightView view;
    float spread; // sine of the angle it fills, from its middle to its edge
    float glow = luma(light.radiance);
    if (light.kind < BALL) {
        view.toward = light.center;
        view.solidAngle = light.kind == SUN_LOBE ? TAU / light.size : TAU * light.size;
        spread = light.kind == SUN_LOBE ? min(1.0, 2.0 / sqrt(light.size)) : sqrt(light.size * (2.0 - light.size));
    } else {
        vec3 toCenter = light.center - point;
        float distance2 = max(dot(toCenter, toCenter), 1e-20);
        view.toward = toCenter / sqrt(distance2);
        if (light.kind == BALL) {
            view.solidAngle = TAU * ballDrop(light, distance2);
            spread = min(1.0, light.size / sqrt(distance2));
            // Judge a spot by the part of the ball nearest the middle of its beam.
            float off = max(0.0, acos(clamp(-dot(light.u, view.toward), -1.0, 1.0)) - asin(spread));
            glow *= smoothstep(light.beam.x, light.beam.y, cos(off));
        } else {
            vec3 facing = cross(light.u, light.v);
            float height = -dot(facing, toCenter);
            view.solidAngle = 4.0 * max(height, 0.0) / (sqrt(distance2) * (distance2 + length(facing)));
            spread = (abs(dot(normal, light.u)) + abs(dot(normal, light.v))) / sqrt(distance2);
            if (height <= 0.0) glow = view.solidAngle = 0.0;
        }
    }
    if (normal == vec3(0.0)) {
        view.above = 1.0;
        view.arriving = glow * view.solidAngle;
        return view;
    }
    float rise = dot(normal, view.toward);
    view.above = view.solidAngle > 0.0 ? clamp((rise + spread) / max(2.0 * spread, 1e-6), 0.0, 1.0) : 0.0;
    view.arriving = glow * view.solidAngle * clamp(rise + spread, 0.0, 1.0);
    return view;
}
#endif
