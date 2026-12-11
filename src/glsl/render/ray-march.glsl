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

vec3 calcNormal(vec3 p, vec3 rayDirection, float startSide) {
    vec2 e = vec2(EPSILON, 0.0);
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

Ray rayMarch(vec3 rayOrigin, vec3 rayDirection) {
    float dist = 0.0;
    vec3 point = rayOrigin;
    SDF sdf = map(point);
    float startSide = sign(sdf.dist);
    float lower = 0.0, upper = -1.0;
    float lowerClearance = 0.0, upperClearance = 0.0;
#ifdef SCENE_HAS_CUT_FACES
    const float CELL_GUARD_CLEARANCE = 15.0;
    float nextFaceDist = -1.0;
#endif
    bool hit = false;

    int s = 0;
    for (; s < MAX_STEPS; ++s) {
        if (sdf.dist == 0.0) {
            hit = true;
            break;
        }

        // A small positive clearance can persist along a ray that misses the surface.
        // Keep probing forward until the field reaches zero or changes sign.
        float clearance = startSide * sdf.dist;
        if (clearance < 0.0) {
            upper = dist;
            upperClearance = clearance;
        } else {
            lower = dist;
            lowerClearance = clearance;
        }

        float nextDist;
        if (upper >= 0.0) {
            if (upper - lower <= EPSILON) {
#ifdef SCENE_HAS_CUT_FACES
                // Both sides stay far from zero at a discontinuity. Only use a cut
                // normal when a known cell plane is inside this crossing bracket.
                if (min(lowerClearance, -upperClearance) > 10.0 * EPSILON) {
                    vec4 face = nextCutFace(rayOrigin + rayDirection * lower, rayDirection);
                    float incidence = dot(face.xyz, rayDirection);
                    if (face.w <= upper - lower + 0.04 * EPSILON && abs(incidence) > 1e-6) {
                        dist = clamp(lower + face.w, lower, upper);
                        point = rayOrigin + rayDirection * dist;
                        sdf = map(rayOrigin + rayDirection * (startSide > 0.0 ? upper : lower));
                        vec3 outward = -sign(incidence) * startSide * normalize(face.xyz);
                        return Ray(dist, sdf.matID, point, outward, sign(sdf.dist), s, true);
                    }
                }
#endif
                // Interpolate between the two sides of this crossing in ray-distance space.
                dist = mix(lower, upper, lowerClearance / (lowerClearance - upperClearance));
                point = rayOrigin + rayDirection * dist;
                sdf = map(point);
                hit = true;
                break;
            }
            nextDist = 0.5 * (lower + upper);
        } else {
            nextDist = min(dist + max(clearance * STEP_SCALE, EPSILON), float(MAX_DIST));
#ifdef SCENE_HAS_CUT_FACES
            if (clearance <= CELL_GUARD_CLEARANCE) {
                // Along this ray the next cell plane stays fixed until we cross it.
                if (nextFaceDist < dist) {
                    nextFaceDist = dist + nextCutFace(point, rayDirection).w;
                }
                if (nextFaceDist <= nextDist && nextFaceDist < float(MAX_DIST)) {
                    // Stop at an ordinary surface before the cut, or probe across the
                    // plane with a tight bracket so a discontinuity cannot be skipped.
                    float before = max(dist, nextFaceDist - 0.5 * EPSILON);
                    float beforeClearance = clearance;
                    if (before > dist) {
                        beforeClearance = startSide * map(rayOrigin + rayDirection * before).dist;
                    }
                    if (beforeClearance <= 0.0) {
                        nextDist = before;
                    } else {
                        lower = before;
                        lowerClearance = beforeClearance;
                        nextDist = min(nextFaceDist + 0.5 * EPSILON, float(MAX_DIST));
                    }
                    nextFaceDist = -1.0;
                }
            } else {
                nextFaceDist = -1.0;
            }
#endif
        }
        if (nextDist == dist) break;
        dist = nextDist;
        point = rayOrigin + rayDirection * dist;
        sdf = map(point);
    }

    if (!hit && s == MAX_STEPS && startSide * sdf.dist <= max(10.0 * EPSILON, 1e-3 * dist)) {
        // The step budget ran out close to a surface. If the ray is still closing in, as
        // on a grazing approach, take the last point as the hit instead of letting the ray
        // escape to the environment. A ray running parallel to or away from it still misses.
        hit = startSide * dot(calcNormal(point, rayDirection, startSide), rayDirection) < 0.0;
    }

    vec3 normal = hit ? calcNormal(point, rayDirection, startSide) : vec3(0.0);
    return Ray(dist, sdf.matID, point, normal, sign(sdf.dist), s, hit);
}

Ray rayMarchStep(vec3 rayOrigin, vec3 rayDirection, float stepSize, inout float fieldDistance) {

    Ray ray;
    ray.dist = stepSize;
    ray.point = rayOrigin + rayDirection * stepSize;
    float start = fieldDistance;
    float end = map(ray.point).dist;
    ray.hit = abs(end) < EPSILON || sign(start) != sign(end);

    // Only distance inside the medium contributes to optical depth.
    if (start * end < 0.0) {
        float lo = 0.0, hi = stepSize;
        while (hi - lo > EPSILON) {
            float mid = 0.5 * (lo + hi);
            float field = map(rayOrigin + rayDirection * mid).dist;
            if (sign(field) == sign(start)) {
                lo = mid;
                start = field;
            } else {
                hi = mid;
                end = field;
            }
        }
        ray.dist = mix(lo, hi, start / (start - end));
        ray.point = rayOrigin + rayDirection * ray.dist;
    }
    if (ray.hit) {
        ray.normal = calcNormal(ray.point, rayDirection, fieldDistance);
    } else {
        // The endpoint is the next origin, even when scattering changes direction.
        fieldDistance = end;
    }
    return ray;
}
