struct Ray {
    float dist;
    vec3 matID;
    vec3 point;
    vec3 normal;
    float side;
    int steps;
    bool hit;
#ifdef KEEPS_PIECES
    bool touches; // the ray came through glass, and another shape touches the glass here
    bool goesOn;  // that shape has the same material ID, so it's one piece with the glass
#endif
};

Ray newRay() {
    Ray ray;
    ray.dist = float(MAX_DISTANCE);
    ray.matID = vec3(-1.0);
    ray.point = vec3(0.0);
    ray.steps = 0;
    ray.hit = false;
#ifdef KEEPS_PIECES
    ray.touches = ray.goesOn = false;
#endif
    return ray;
}

#include <sdf>

#include <map>
#include <nextCellWall>
#include <sceneBounds>

// 32-bit floats get coarser with distance: beyond 1,024 units, neighbors are more than EPSILON
// apart. Scenes that raise maxDistance past 200 pay for the wider tolerances below. The
// constant folds away for everyone else.
const bool LONG_RANGE = float(MAX_DISTANCE) > 200.0;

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

#ifdef KEEPS_PIECES
// Read the map with the same numbers for the same shapes every time.
SDF pieceAt(vec3 p, bool insideGlass) {
    pieceCount = 0;
    inGlass = insideGlass;
    SDF here = map(p);
    inGlass = false;
    return here;
}

SDF pieceAt(vec3 p) { return pieceAt(p, true); }

// The direction out of a piece of glass, from what the map says at a point `p` just inside. Readings inside another
// shape say nothing about this one, so an axis with one of them goes by its other side.
vec3 glassNormal(vec3 p, SDF here, vec3 rayDirection) {
    float e = 2.0 * surfaceEpsilon(p);
    vec3 gradient = vec3(0.0), readings = vec3(0.0);
    for (int i = 0; i < 6; i++) {
        vec3 axis = vec3(i % 3 == 0, i % 3 == 1, i % 3 == 2) * (i < 3 ? 1.0 : -1.0);
        SDF near = pieceAt(p + e * axis);
        if (near.dist > 0.0 || near.piece == here.piece) {
            gradient += (near.dist - here.dist) * axis;
            readings += abs(axis);
        }
    }
    gradient /= max(readings, vec3(1.0));
    return dot(gradient, rayDirection) > 0.0 ? normalize(gradient) : rayDirection;
}
#endif

// Rays cross a cell plane in one step if it lies within this share of the distance to the nearest shape.
#define WALL_TRUST 0.5

// A ray on its way. It can stop after some steps and go on later.
struct March {
    float dist;      // how far it has come
    float end;       // where it stops looking
    bool over;       // whether it has found a surface, reached the end or run out of steps
    bool hit;
    int steps;
    float startSide; // the sign of the distance where it began, or 0 before the first step
    float lower, upper; // a surface lies between these, once upper isn't negative
    float lowerClearance, upperClearance;
#ifdef KEEPS_PIECES
    bool inside;     // whether it goes through glass
    int piece;       // which shape that is
#endif
#ifdef LONGER_STEPS
    float slope;     // how fast the clearance has been changing along the ray, from -1 to 1
#endif
#ifdef SCENE_HAS_CELL_WALLS
    // The next cell plane on this ray, and the point just before the plane that the last step crossed.
    float nextFaceDist, beforeFace;
    vec4 cut;        // for a surface that a plane cuts off, the way it faces and a point beyond it
#endif
};

// `inside` says that the ray goes through glass.
March startMarch(vec3 rayOrigin, vec3 rayDirection, float limit, bool inside) {
    March march;
    march.dist = march.startSide = march.lower = march.lowerClearance = march.upperClearance = 0.0;
    march.upper = -1.0;
    march.end = limit;
    march.over = march.hit = false;
    march.steps = 0;
#ifdef KEEPS_PIECES
    march.inside = inside;
    march.piece = 0;
#endif
#ifdef LONGER_STEPS
    march.slope = -1.0;
#endif
#ifdef SCENE_HAS_CELL_WALLS
    march.nextFaceDist = march.beforeFace = -1.0;
    march.cut = vec4(0.0);
#endif
#ifdef SCENE_HAS_BOUNDS
    // There is nothing to find outside the box, so start where the ray enters it and stop where it leaves.
    vec2 box = crossBounds(rayOrigin, rayDirection);
    march.end = min(box.y, limit);
    march.over = box.x >= march.end;
    march.dist = march.lower = march.over ? march.end : box.x;
#endif
    return march;
}

// Read the distance once, then move on or stop. Returns whether the march goes on. Marching needs only the
// distance. finishMarch() reads the material ID once, at the hit, so the compiler can drop that work from every step.
bool marchStep(inout March march, vec3 rayOrigin, vec3 rayDirection, bool shade) {
    if (march.steps >= MAX_STEPS) return false;
    float dist = march.dist;
    vec3 point = rayOrigin + rayDirection * dist;
#ifdef KEEPS_PIECES
    SDF here = pieceAt(point, march.inside);
    float field = here.dist;
    if (march.startSide == 0.0) {
        march.inside = march.inside && field < 0.0;
        march.piece = here.piece;
    }
#else
    float field = map(point).dist;
#endif
    if (march.startSide == 0.0) march.startSide = sign(field);
    if (field == 0.0) {
        march.hit = true;
        return false;
    }

    // A small positive clearance can persist along a ray that misses the surface.
    // Keep probing forward until the field reaches zero or changes sign.
    float clearance = march.startSide * field;
#ifdef KEEPS_PIECES
    if (march.inside && clearance > 0.0) {
        // Another shape starts here, so this is as far beyond the glass as inside that. finishMarch() finds out what it is.
        bool ends = here.piece != march.piece;
#ifdef SCENE_HAS_CELL_WALLS
        // The next cell can hold another shape under the same number. Only compare points on both sides of the cell plane
        // that are close together, since an ID can also change gradually within a shape.
        if (!ends && (march.upper < 0.0 ? march.beforeFace >= 0.0 : dist - march.lower < 4.0 * surfaceEpsilon(point))) {
            float before = march.upper < 0.0 ? march.beforeFace : march.lower;
            ends = !sameID(here.matID, pieceAt(rayOrigin + rayDirection * before).matID);
            if (!ends && march.upper < 0.0) march.beforeFace = -1.0;
        }
#endif
        if (ends) clearance = -clearance;
    }
#endif
#ifdef LONGER_STEPS
    if (march.upper < 0.0) {
        // Steps can be longer than the clearance. That is safe if the clear space around both ends covers the
        // whole step. Otherwise go back and take a plain step.
        float walked = dist - march.lower, plain = max(march.lowerClearance * STEP_SCALE, EPSILON);
        if (march.lower + plain < dist && walked > 1.0001 * STEP_SCALE * (march.lowerClearance + abs(clearance))) {
            march.slope = -1.0;
            march.dist = march.lower + plain;
#ifdef SCENE_HAS_CELL_WALLS
            march.nextFaceDist = march.beforeFace = -1.0;
#endif
            march.steps++;
            return true;
        }
        if (walked > 0.0) march.slope = mix(march.slope, clamp(STEP_SCALE * (clearance - march.lowerClearance) / walked, -1.0, 1.0), 0.3);
    }
#endif
    if (clearance < 0.0) {
        march.upper = dist;
        march.upperClearance = clearance;
    } else {
        march.lower = dist;
        march.lowerClearance = clearance;
    }

    float nextDist;
    if (march.upper >= 0.0) {
        float lower = march.lower, upper = march.upper;
        if (!shade) {
            march.hit = true;
            return false;
        }
        // At long range the bracket is as tight as it can get once no value lies between its ends.
        nextDist = 0.5 * (lower + upper);
        if (upper - lower <= EPSILON || (LONG_RANGE && (nextDist <= lower || nextDist >= upper))) {
            march.hit = true;
#ifdef SCENE_HAS_CELL_WALLS
            // Both sides stay far from zero at a discontinuity. Only use a cut
            // normal when a known cell plane is inside this crossing bracket.
            if (min(march.lowerClearance, -march.upperClearance) > 10.0 * EPSILON) {
                vec4 face = nextCellWall(rayOrigin + rayDirection * lower, rayDirection);
                float incidence = dot(face.xyz, rayDirection);
                if (face.w <= upper - lower + 0.04 * EPSILON && abs(incidence) > 1e-6) {
                    march.dist = clamp(lower + face.w, lower, upper);
                    march.cut = vec4(-sign(incidence) * march.startSide * normalize(face.xyz), march.startSide > 0.0 ? upper : lower);
                    return false;
                }
            }
#endif
            // Interpolate between the two sides of this crossing in ray-distance space.
            march.dist = mix(lower, upper, march.lowerClearance / (march.lowerClearance - march.upperClearance));
            return false;
        }
#ifdef SCENE_HAS_CELL_WALLS
        if (march.beforeFace > lower && march.beforeFace < upper) nextDist = march.beforeFace;
        march.beforeFace = -1.0;
#endif
    } else {
        // At long range the shortest step is at least one float step, so the ray always advances.
        float shortest = LONG_RANGE ? max(EPSILON, 1.2e-7 * dist) : EPSILON;
        float stride = clearance * STEP_SCALE;
#ifdef LONGER_STEPS
        // If the slope stays the same, the clear space around the next point just touches this one's. The method is
        // from "Automatic Step Size Relaxation in Sphere Tracing" by Bán and Valasek, 2023.
#ifdef SCENE_HAS_CELL_WALLS
        if (clearance <= CELL_WALL_REACH)
#endif
        stride *= 2.0 / (1.0 - min(march.slope, 0.9));
#endif
        nextDist = min(dist + max(stride, shortest), march.end);
#ifdef SCENE_HAS_CELL_WALLS
        if (clearance <= CELL_WALL_REACH) {
            // Along this ray the next cell plane stays fixed until we cross it.
            if (march.nextFaceDist < dist) {
                march.nextFaceDist = dist + nextCellWall(point, rayDirection).w;
            }
            if (march.nextFaceDist <= nextDist && march.nextFaceDist < march.end) {
                float before = march.nextFaceDist - 0.5 * EPSILON;
                if (before - dist > WALL_TRUST * clearance) {
                    // Scenes often report too much room near a plane, so look just before a far one first.
                    nextDist = before;
                } else {
                    // Step just past the plane, so that a discontinuity cannot be skipped. If the far side is
                    // inside a shape, the next probe is just before the plane, which gives a tight bracket.
                    march.beforeFace = before;
#ifdef LONGER_STEPS
                    march.slope = -1.0;
#endif
                    nextDist = min(march.nextFaceDist + 0.5 * EPSILON, march.end);
                    march.nextFaceDist = -1.0;
                }
            }
        } else {
            march.nextFaceDist = -1.0;
        }
#endif
    }
    if (nextDist == dist) return false;
    march.dist = nextDist;
    march.steps++;
    return true;
}

#ifdef KEEPS_PIECES
// Find out what comes after the glass that a ray got to the end of.
void leaveGlass(inout Ray ray, March march, vec3 rayOrigin, vec3 rayDirection) {
    float e = 2.0 * surfaceEpsilon(ray.point);
    vec3 within = rayOrigin + rayDirection * march.lower;
    SDF here = pieceAt(within);
    ray.hit = true;
    ray.side = -1.0;
    ray.matID = here.matID;

    // A shape with the same material ID is part of this one. The path goes on along the ray, since there is no surface
    // between them that has a normal.
    vec3 ahead = rayOrigin + rayDirection * (march.upper < 0.0 ? march.dist + e : march.upper);
    SDF next = pieceAt(ahead);
    ray.touches = ray.goesOn = next.dist < 0.0 && sameID(here.matID, next.matID);
    if (ray.goesOn) {
        ray.point = ahead;
        ray.normal = rayDirection;
        return;
    }

#ifdef SCENE_HAS_CELL_WALLS
    ray.normal = march.cut.xyz;
#endif
    if (ray.normal == vec3(0.0)) ray.normal = glassNormal(within, here, rayDirection);
    // Look where the path would go on. Shapes that touch can have a sliver of air between them from rounding. In a gap
    // that thin, a path would start inside the next shape without having entered it.
    next = pieceAt(ray.point + e * ray.normal);
    ray.touches = next.dist < 0.0;
    if (ray.touches) ray.matID = next.matID;
#ifdef SCENE_HAS_SURFACE_NORMAL
    // The scene's own normal can't tell which of two shapes is meant.
    vec3 supplied;
    if (!ray.touches && suppliedNormal(ray.point, rayDirection, -1.0, supplied)) ray.normal = supplied;
#endif
}
#endif

// What a march came to. Without `shade`, only whether a surface is in the way.
Ray finishMarch(March march, vec3 rayOrigin, vec3 rayDirection, float limit, bool shade) {
#ifdef SCENE_HAS_BOUNDS
    // The way beyond the box is empty.
    if (!march.hit && march.dist >= march.end) march.dist = limit;
#endif
    vec3 point = rayOrigin + rayDirection * march.dist;
    // A ray almost along a surface can run out of steps just short of it. Land it there if the gap is less than a
    // thousandth of the way, which is about a pixel. A far floor would otherwise end in a black line.
    bool lands = shade && !march.hit && march.steps >= MAX_STEPS && march.dist < march.end && march.lowerClearance < 1e-3 * march.dist;
    Ray ray = newRay();
    ray.dist = march.dist;
    ray.point = point;
    ray.normal = vec3(0.0);
    ray.side = march.startSide;
    ray.steps = march.steps;
    ray.hit = march.hit;
    if ((!march.hit && !lands) || !shade) return ray;
#ifdef KEEPS_PIECES
    if (march.inside) {
        leaveGlass(ray, march, rayOrigin, rayDirection);
        return ray;
    }
#endif
#ifdef SCENE_HAS_CELL_WALLS
    if (march.cut.xyz != vec3(0.0)) {
        SDF beyond = map(rayOrigin + rayDirection * march.cut.w);
        ray.matID = beyond.matID;
        ray.normal = march.cut.xyz;
        ray.side = sign(beyond.dist);
    } else
#endif
    {
        SDF sdf = map(point);
        ray.matID = sdf.matID;
        ray.normal = calcNormal(point, rayDirection, march.startSide);
        ray.side = sign(sdf.dist);
        if (lands) {
            // One that is on its way out isn't about to land.
            ray.hit = march.startSide * dot(ray.normal, rayDirection) < 0.0;
            ray.point -= sdf.dist * ray.normal;
        }
    }
    return ray;
}

// March to the first surface, or up to `limit`. Without `shade`, only find out whether one is in the way.
Ray rayMarch(vec3 rayOrigin, vec3 rayDirection, float limit, bool shade, bool inside) {
    March march = startMarch(rayOrigin, rayDirection, limit, inside);
    // The fixed count shows graphics drivers that the loop ends. Some slow down loops they aren't sure about.
    if (!march.over) for (int i = 0; i < MAX_STEPS; ++i) {
        if (!marchStep(march, rayOrigin, rayDirection, shade)) break;
    }
    return finishMarch(march, rayOrigin, rayDirection, limit, shade);
}

Ray rayMarch(vec3 rayOrigin, vec3 rayDirection, float limit, bool shade) {
    return rayMarch(rayOrigin, rayDirection, limit, shade, false);
}

Ray rayMarch(vec3 rayOrigin, vec3 rayDirection) { return rayMarch(rayOrigin, rayDirection, float(MAX_DISTANCE), true); }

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
