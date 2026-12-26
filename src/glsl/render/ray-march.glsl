struct Ray {
    float dist;
    vec3 matID;
    vec3 point;
    vec3 normal;
    float side;
    int steps;
    bool hit;
};

Ray newRay() {
    Ray ray;
    ray.dist = float(MAX_DIST);
    ray.matID = vec3(-1.0);
    ray.point = vec3(0.0);
    ray.steps = 0;
    ray.hit = false;
    return ray;
}

#include <sdf>

#include <map>
#include <cutFace>
#include <sceneBounds>

// 32-bit floats get coarser with distance: beyond 1,024 units, neighbors are more than EPSILON
// apart. Scenes that raise maxDistance past 200 pay for the wider tolerances below. The
// constant folds away for everyone else.
const bool LONG_RANGE = float(MAX_DIST) > 200.0;

// Smallest offset that floats resolve cleanly around a point.
float surfaceEpsilon(vec3 p) { return LONG_RANGE ? max(EPSILON, 5e-7 * vmax(abs(p))) : EPSILON; }

#ifdef SCENE_HAS_SURFACE_NORMAL
// The direction out of the surface, measured `width` to each side. Zero where the readings show no slope.
vec3 measureNormal(vec3 p, float width) {
    vec2 e = vec2(width, 0.0);
    vec3 plus = vec3(map(p + e.xyy).dist, map(p + e.yxy).dist, map(p + e.yyx).dist);
    vec3 minus = vec3(map(p - e.xyy).dist, map(p - e.yxy).dist, map(p - e.yyx).dist);
    vec3 gradient = plus - minus;
    return dot(gradient, gradient) > 0.0 ? normalize(gradient) : vec3(0.0);
}

#include <surfaceNormal>

// Read the scene's own normal. Returns false if it can't be used.
bool suppliedNormal(vec3 p, vec3 rayDirection, float startSide, out vec3 normal) {
    normal = surfaceNormal(p);
    // Test the exponent bits, since compilers may assume that numbers are always valid.
    bool finite = all(lessThan(floatBitsToUint(normal) & 0x7f800000u, uvec3(0x7f800000u)));
    float size = vmax(abs(normal));
    if (!finite || size == 0.0) return false;
    normal = normalize(normal / size);
    // The way out points against a ray that comes from outside, and along one that comes from inside.
    return (startSide < 0.0 ? 1.0 : -1.0) * dot(normal, rayDirection) > 0.0;
}
#endif

vec3 calcNormal(vec3 p, vec3 rayDirection, float startSide) {
#ifdef SCENE_HAS_SURFACE_NORMAL
    vec3 supplied;
    if (suppliedNormal(p, rayDirection, startSide, supplied)) return supplied;
#endif
    vec2 e = vec2(surfaceEpsilon(p), 0.0);
    vec3 plus = vec3(map(p + e.xyy).dist, map(p + e.yxy).dist, map(p + e.yyx).dist);
    vec3 minus = vec3(map(p - e.xyy).dist, map(p - e.yxy).dist, map(p - e.yyx).dist);
    vec3 gradient = plus - minus;
    if (dot(gradient, gradient) == 0.0) {
        // At touching faces the opposite readings coincide. Take the one-sided
        // differences from the side the ray approached on each axis.
        gradient = sign(rayDirection) * (map(p).dist - minus);
        // If the incident direction also gives no slope, use the outward-facing ray axis.
        if (dot(gradient, gradient) == 0.0) return startSide < 0.0 ? rayDirection : -rayDirection;
    }
    return normalize(gradient);
}

#ifdef SCENE_HAS_BOUNDS
// Where a ray enters and leaves the box that holds every shape. It misses the box when the first is larger.
vec2 crossBounds(vec3 rayOrigin, vec3 rayDirection) {
    vec3 along = mix(rayDirection, vec3(1e-9), lessThan(abs(rayDirection), vec3(1e-9)));
    vec3 toLow = (BOUNDS_LOW - rayOrigin) / along, toHigh = (BOUNDS_HIGH - rayOrigin) / along;
    return vec2(max(0.0, vmax(min(toLow, toHigh))), vmin(max(toLow, toHigh)));
}
#endif

// Rays cross a cell plane in one step if it lies within this share of the distance to the nearest shape.
#define WALL_TRUST 0.5

// March to the first surface, or up to `limit`. Without `shade`, only find out whether one is in the way.
Ray rayMarch(vec3 rayOrigin, vec3 rayDirection, float limit, bool shade) {
    float dist = 0.0, end = limit;
#ifdef SCENE_HAS_BOUNDS
    // There is nothing to find outside the box, so start where the ray enters it and stop where it leaves.
    vec2 inside = crossBounds(rayOrigin, rayDirection);
    if (inside.x >= min(inside.y, limit)) return Ray(limit, vec3(-1.0), rayOrigin + rayDirection * limit, vec3(0.0), 1.0, 0, false);
    dist = inside.x;
    end = min(inside.y, limit);
#endif
    vec3 point = rayOrigin + rayDirection * dist;
    // Marching needs only the distance. Read the material ID once, at the hit, so the
    // compiler can drop that work from every step.
    float field = map(point).dist;
    float startSide = sign(field);
    float lower = 0.0, upper = -1.0;
    float lowerClearance = 0.0, upperClearance = 0.0;
#ifdef SCENE_HAS_CUT_FACES
    // The next cell plane on this ray, and the point just before the plane that the last step crossed.
    float nextFaceDist = -1.0, beforeFace = -1.0;
#endif
    bool hit = false;

    int s = 0;
    for (; s < MAX_STEPS; ++s) {
        if (field == 0.0) {
            hit = true;
            break;
        }

        // A small positive clearance can persist along a ray that misses the surface.
        // Keep probing forward until the field reaches zero or changes sign.
        float clearance = startSide * field;
        if (clearance < 0.0) {
            upper = dist;
            upperClearance = clearance;
        } else {
            lower = dist;
            lowerClearance = clearance;
        }

        float nextDist;
        if (upper >= 0.0) {
            if (!shade) {
                hit = true;
                break;
            }
            // At long range the bracket is as tight as it can get once no value lies between its ends.
            nextDist = 0.5 * (lower + upper);
            if (upper - lower <= EPSILON || (LONG_RANGE && (nextDist <= lower || nextDist >= upper))) {
#ifdef SCENE_HAS_CUT_FACES
                // Both sides stay far from zero at a discontinuity. Only use a cut
                // normal when a known cell plane is inside this crossing bracket.
                if (min(lowerClearance, -upperClearance) > 10.0 * EPSILON) {
                    vec4 face = nextCutFace(rayOrigin + rayDirection * lower, rayDirection);
                    float incidence = dot(face.xyz, rayDirection);
                    if (face.w <= upper - lower + 0.04 * EPSILON && abs(incidence) > 1e-6) {
                        dist = clamp(lower + face.w, lower, upper);
                        point = rayOrigin + rayDirection * dist;
                        SDF beyond = map(rayOrigin + rayDirection * (startSide > 0.0 ? upper : lower));
                        vec3 outward = -sign(incidence) * startSide * normalize(face.xyz);
                        return Ray(dist, beyond.matID, point, outward, sign(beyond.dist), s, true);
                    }
                }
#endif
                // Interpolate between the two sides of this crossing in ray-distance space.
                dist = mix(lower, upper, lowerClearance / (lowerClearance - upperClearance));
                point = rayOrigin + rayDirection * dist;
                hit = true;
                break;
            }
#ifdef SCENE_HAS_CUT_FACES
            if (beforeFace > lower && beforeFace < upper) nextDist = beforeFace;
            beforeFace = -1.0;
#endif
        } else {
            // At long range the shortest step is at least one float step, so the ray always advances.
            float shortest = LONG_RANGE ? max(EPSILON, 1.2e-7 * dist) : EPSILON;
            nextDist = min(dist + max(clearance * STEP_SCALE, shortest), end);
#ifdef SCENE_HAS_CUT_FACES
            if (clearance <= CUT_FACE_REACH) {
                // Along this ray the next cell plane stays fixed until we cross it.
                if (nextFaceDist < dist) {
                    nextFaceDist = dist + nextCutFace(point, rayDirection).w;
                }
                if (nextFaceDist <= nextDist && nextFaceDist < end) {
                    float before = nextFaceDist - 0.5 * EPSILON;
                    if (before - dist > WALL_TRUST * clearance) {
                        // Scenes often report too much room near a plane, so look just before a far one first.
                        nextDist = before;
                    } else {
                        // Step just past the plane, so that a discontinuity cannot be skipped. If the far side is
                        // inside a shape, the next probe is just before the plane, which gives a tight bracket.
                        beforeFace = before;
                        nextDist = min(nextFaceDist + 0.5 * EPSILON, end);
                        nextFaceDist = -1.0;
                    }
                }
            } else {
                nextFaceDist = -1.0;
            }
#endif
        }
        if (nextDist == dist) break;
        dist = nextDist;
        point = rayOrigin + rayDirection * dist;
        field = map(point).dist;
    }

#ifdef SCENE_HAS_BOUNDS
    // The rest of the way is empty.
    if (!hit && dist >= end) {
        dist = limit;
        point = rayOrigin + rayDirection * dist;
    }
#endif
    if (!hit || !shade) return Ray(dist, vec3(-1.0), point, vec3(0.0), sign(field), s, hit);
    SDF sdf = map(point);
    return Ray(dist, sdf.matID, point, calcNormal(point, rayDirection, startSide), sign(sdf.dist), s, true);
}

Ray rayMarch(vec3 rayOrigin, vec3 rayDirection) { return rayMarch(rayOrigin, rayDirection, float(MAX_DIST), true); }

// Travel up to `flight` inside a body, stopping where the ray leaves it. Returns the distance.
// `clearance` is the depth below the surface at the origin, then at the end of the flight.
float interiorMarch(vec3 rayOrigin, vec3 rayDirection, float flight, inout float clearance, inout int queries, out bool exits) {
    float lower = 0.0, upper = -1.0;
    float upperClearance = 0.0;
    exits = false;
    while (queries > 0) {
        float dist;
        if (upper >= 0.0) {
            if (upper - lower <= EPSILON) {
                exits = true;
                return mix(lower, upper, clearance / (clearance - upperClearance));
            }
            // Fields that overestimate depth can step past the surface. Bisect back to it.
            dist = 0.5 * (lower + upper);
        } else {
            if (lower >= flight) return flight;
            dist = min(lower + max(clearance * STEP_SCALE, EPSILON), flight);
        }
        float depth = -map(rayOrigin + rayDirection * dist).dist;
        queries--;
        if (depth > 0.0) {
            lower = dist;
            clearance = depth;
        } else {
            upper = dist;
            upperClearance = depth;
        }
    }
    return lower;
}
