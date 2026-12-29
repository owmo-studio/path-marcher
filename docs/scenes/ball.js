// The shader ball. One shape with a bit of everything: broad and tight curves, flat faces, sharp and
// soft edges, a corner that catches bounced light, and thick and thin parts.
import {FRESH, SOFTEN, SPREAD} from './tools.js';

export const ballShape = `
float hexPrism(vec3 p, float radius, float halfHeight) {
    const vec3 k = vec3(-0.8660254, 0.5, 0.57735027);
    p = abs(p);
    p.xz -= 2.0 * min(dot(k.xy, p.xz), 0.0) * k.xy;
    vec2 d = vec2(length(p.xz - vec2(clamp(p.x, -k.z * radius, k.z * radius), radius)) * sign(p.z - radius), p.y - halfHeight);
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

float smoothUnion(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}

float shaderBall(vec3 p) {
    vec3 q = p - vec3(0.0, 1.45, 0.0);

    // A ball with a wedge cut out of it, and a small core inside.
    vec2 cut = vec2(dot(q.xz, vec2(0.906, 0.423)), dot(q.xz, vec2(-0.423, 0.906)));
    float wedge = max(max(-cut.x, -cut.y), 0.0 - q.y);
    float outer = length(q) - 1.0;
    float soft = 0.03;
    float ball = min(max(outer, -wedge) + soft, 0.0) + length(max(vec2(outer, -wedge) + soft, 0.0)) - soft;
    ball = smoothUnion(ball, length(q - vec3(0.05, 0.36, 0.13)) - 0.36, 0.05);

    // A thin cup holds it, on a six-sided foot.
    float cup = max(abs(length(q) - 1.085) - 0.02, q.y + 0.42);
    float neck = max(length(p.xz) - 0.3, abs(p.y - 0.38) - 0.2);
    float foot = hexPrism(p - vec3(0.0, 0.14, 0.0), 0.72, 0.13);
    return min(smoothUnion(min(ball, cup), neck, 0.05), foot);
}`;

// A floor that curves up into the backdrop.
export const backdrop = `
float backdrop(vec3 p) {
    vec2 q = vec2(p.y, p.z + 4.5);
    return q.x < 2.5 && q.y < 2.5 ? 2.5 - length(2.5 - q) : min(q.x, q.y);
}`;

const map = `${ballShape}${backdrop}
SDF map(vec3 p) {
    return opUnion(SDF(backdrop(p), vec3(0.0)), SDF(shaderBall(p), vec3(1.0)));
}`;

/** The same ball with its surface shaped by `SDF painted(vec3 p)`, which gets the plain ball as `shape`. */
export const relief = painted => `${ballShape}${backdrop}
float shape(vec3 p) {
    return shaderBall(p);
}
${painted}
SDF map(vec3 p) {
    return opUnion(SDF(backdrop(p), vec3(0.0)), painted(p));
}`;

export const softboxes = [
    {type: 'rect', position: [-4.2, 4.6, 3.4], lookAt: [0, 1.2, 0], width: 3.2, height: 3.2, rounded: 0.15, feather: 0.15, emission: [11, 10.6, 10]},
    {type: 'rect', position: [4.6, 2.6, -0.6], lookAt: [0, 1.4, 0], width: 0.9, height: 3.6, rounded: 0.3, feather: 0.2, emission: [13, 13.5, 14.5]},
    {type: 'rect', position: [0.6, 6.2, -1.0], lookAt: [0, 0.5, -0.6], width: 4, height: 1.6, rounded: 0.3, feather: 0.3, emission: [5, 5.1, 5.4]},
];

/**
 * The shader ball with a material. `code` is a whole GLSL function, such as `Material gold(Hit hit) {...}`,
 * with any functions it needs above it. `floor` is the color of the floor and backdrop.
 */
export function ball(code, scene = {}, floor = '0.5, 0.49, 0.475') {
    const name = code.match(/Material (\w+)\(Hit hit\)/)[1];
    return {
        map,
        getMaterial: `${code}

${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    if (hit.matID.x > 0.5) {
        Material mat = ${name === 'getMaterial' ? 'ballMaterial' : name}(hit);
        ${SOFTEN}
        if (mat.metallic < 0.5 && mat.transmission < 0.5) spread = true;
        return mat;
    }
    spread = true;
    Material mat = newMaterial();
    mat.albedo = vec3(${floor});
    mat.ior = 1.0;
    mat.roughness = 0.9;
    return mat;
}`.replace(name === 'getMaterial' ? 'Material getMaterial(Hit hit)' : '\0', 'Material ballMaterial(Hit hit)'),
        environment: `vec3 environment(vec3 direction) {
    return vec3(0.42, 0.44, 0.47) * (0.55 + 0.6 * max(direction.y, 0.0));
}`,
        lights: softboxes,
        camera: {position: [0, 2.35, 7.6], lookAt: [0, 1.22, 0], focalLength: 60, sensorHeight: 24, fStop: 0},
        ...scene,
    };
}
