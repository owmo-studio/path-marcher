// The wide picture at the top of each page.
import {backdrop, ballShape, softboxes} from './ball.js';
import {studies} from './studies.js';
import {tricks} from './tricks.js';
import {FRESH, row, SOFTEN, SPREAD, WIDE} from './tools.js';

const study = title => studies.flatMap(({list}) => list).find(item => item.title === title).code;
const nameOf = code => code.match(/Material (\w+)\(Hit hit\)/)[1];
const once = codes => {
    // Several materials share the same helper function. GLSL allows only one copy.
    const helper = /float layers\(vec3 p\) \{[\s\S]*?\n\}\n/;
    const shared = codes.map(code => code.match(helper)?.[0]).find(Boolean) ?? '';
    return shared + codes.map(code => code.replace(helper, '')).join('\n');
};

// Home: a courtyard with the sun behind its arches.
export const courtyard = {
    map: `
float arches(vec3 p) {
    float wall = sdBox(p - vec3(0.0, 2.3, -3.7), vec3(12.0, 2.3, 0.35));
    vec2 q = vec2(p.x - 2.1 * clamp(round(p.x / 2.1), -4.0, 4.0), p.y);
    float opening = q.y < 2.1 ? abs(q.x) - 0.68 : length(q - vec2(0.0, 2.1)) - 0.68;
    return max(wall, -opening);
}
float stairs(vec3 p) {
    float d = 1e9;
    for (int i = 0; i < 9; i++) {
        float k = float(i);
        d = min(d, sdBox(p - vec3(-5.0 - 0.36 * k, 0.12 * (k + 1.0), -1.6), vec3(0.18 + 0.36 * (9.0 - k), 0.12 * (k + 1.0), 1.0)));
    }
    return d;
}
SDF map(vec3 p) {
    SDF scene = SDF(p.y, vec3(0.0));
    scene = opUnion(scene, SDF(arches(p), vec3(1.0)));
    scene = opUnion(scene, SDF(stairs(p), vec3(2.0)));
    vec3 q = p - vec3(3.7, 1.25, -1.5);
    scene = opUnion(scene, SDF(sdCappedCylinder(q, 1.22, 0.34) - 0.03, vec3(3.0)));
    scene = opUnion(scene, SDF(sdSphere(p - vec3(3.7, 2.96, -1.5), 0.46), vec3(4.0)));
    scene = opUnion(scene, SDF(sdSphere(p - vec3(0.55, 0.86, 0.3), 0.85), vec3(5.0)));
    scene = opUnion(scene, SDF(sdSphere(p - vec3(-1.75, 0.42, 1.0), 0.42), vec3(6.0)));
    q = p - vec3(2.35, 0.39, 1.0);
    q.xz = rotate(q.xz, 0.5);
    return opUnion(scene, SDF(sdBox(q, vec3(0.34)) - 0.05, vec3(7.0)));
}`,
    getMaterial: `
${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    Material mat = newMaterial();
    float id = hit.matID.x;
    mat.ior = 1.0;
    mat.roughness = 0.95;
    if (id < 0.5) mat.albedo = vec3(0.72, 0.6, 0.48);
    else if (id < 1.5) mat.albedo = vec3(0.8, 0.38, 0.26);
    else if (id < 2.5) mat.albedo = vec3(0.86, 0.5, 0.36);
    else if (id < 3.5) mat.albedo = vec3(0.12, 0.36, 0.36);
    else if (id < 4.5) { mat.metallic = 1.0; mat.albedo = vec3(0.96, 0.79, 0.34); mat.roughness = 0.2; }
    else if (id < 5.5) { mat.transmission = 1.0; mat.ior = 1.5; mat.roughness = 0.0; }
    else if (id < 6.5) { mat.albedo = vec3(0.85, 0.55, 0.12); mat.ior = 1.5; mat.roughness = 0.25; }
    else { mat.albedo = vec3(0.1, 0.24, 0.4); mat.ior = 1.5; mat.roughness = 0.35; }
    ${SOFTEN}
    if (mat.metallic < 0.5 && mat.transmission < 0.5) spread = true;
    return mat;
}`,
    environment: `
vec3 environment(vec3 direction) {
    return mix(vec3(0.95, 0.85, 0.75), vec3(0.22, 0.42, 0.72), pow(max(direction.y, 0.0), 0.6)) * 1.1;
}`,
    lights: [{type: 'sun', direction: [0.42, 0.62, -0.72], angle: 2, emission: [7600, 6600, 5000]}],
    camera: {position: [0.3, 2.1, 8.6], lookAt: [0.1, 1.55, -1], focalLength: 38, sensorHeight: 24, fStop: 0},
};

// Shapes: seven ways to build one, on plinths.
const shapes = {
    map: `${backdrop}
float smoothUnion(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}
float object(float n, vec3 p) {
    if (n < 0.5) return sdSphere(p - vec3(0.0, 0.52, 0.0), 0.52);
    if (n < 1.5) { p.xz = rotate(p.xz, 0.5); return sdBox(p - vec3(0.0, 0.46, 0.0), vec3(0.34)) - 0.12; }
    if (n < 2.5) {
        float d = sdSphere(p - vec3(0.0, 0.36, 0.0), 0.36);
        d = smoothUnion(d, sdSphere(p - vec3(0.12, 0.86, 0.05), 0.25), 0.3);
        return smoothUnion(d, sdSphere(p - vec3(-0.08, 1.22, 0.0), 0.15), 0.25);
    }
    if (n < 3.5) {
        p.xz = rotate(p.xz, 0.6);
        vec3 c = p - vec3(0.0, 0.5, 0.0);
        float d = max(sdBox(c, vec3(0.48)), sdSphere(c, 0.64));
        return max(d, 0.3 - min(length(c.xy), min(length(c.yz), length(c.xz))));
    }
    if (n < 4.5) {
        p.xz = rotate(p.xz, p.y * 1.5);
        return (sdBox(p - vec3(0.0, 0.7, 0.0), vec3(0.24, 0.66, 0.24)) - 0.04) * 0.75;
    }
    if (n < 5.5) {
        vec3 c = p - vec3(0.0, 0.52, 0.0);
        c.xz = rotate(c.xz, 0.5);
        return length(vec2(length(c.xy) - 0.37, c.z)) - 0.15;
    }
    vec3 c = p - vec3(0.0, 0.5, 0.0);
    vec3 waves = sin(c * 13.0);
    return (sdSphere(c, 0.44) + 0.045 * waves.x * waves.y * waves.z) * 0.7;
}
SDF map(vec3 p) {${row({count: 7, spacing: 1.45, gap: 0.12})}
    float height = 0.28 + 0.2 * mod(cell * 3.0, 4.0);
    float plinth = sdBox(q - vec3(0.0, height, 0.0), vec3(0.56, height, 0.56) - 0.02) - 0.02;
    SDF scene = SDF(plinth, vec3(1.0));
    scene = opUnion(scene, SDF(object(cell, q - vec3(0.0, 2.0 * height, 0.0)), vec3(2.0, cell, 0.0)));
    scene.dist = min(scene.dist, max(edge, length(p.xz) - 6.0));
    return opUnion(SDF(backdrop(p), vec3(0.0)), scene);
}`,
    getMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial();
    vec3 colors[7] = vec3[](vec3(0.78, 0.26, 0.14), vec3(0.1, 0.32, 0.32), vec3(0.88, 0.62, 0.2), vec3(0.85, 0.8, 0.72),
        vec3(0.55, 0.12, 0.14), vec3(0.14, 0.24, 0.42), vec3(0.86, 0.5, 0.4));
    mat.albedo = hit.matID.x > 1.5 ? colors[int(hit.matID.y + 0.5)] : vec3(0.66, 0.63, 0.58);
    mat.roughness = hit.matID.x > 1.5 ? 0.45 : 0.9;
    mat.ior = hit.matID.x > 1.5 ? 1.45 : 1.0;
    return mat;
}`,
    environment: `vec3 environment(vec3 direction) { return vec3(0.5, 0.52, 0.56) * (0.55 + 0.6 * max(direction.y, 0.0)); }`,
    lights: [
        {type: 'rect', position: [-6, 6, 4.5], lookAt: [0, 0.8, 0], width: 3, height: 3, feather: 0.2, emission: [22, 20.5, 18.5]},
        {type: 'rect', position: [6.5, 3, 0.5], lookAt: [0, 1, 0], width: 1.2, height: 4, feather: 0.3, emission: [7, 7.6, 8.6]},
    ],
    camera: {position: [0, 2.5, 11], lookAt: [0, 1.22, 0], focalLength: 51, sensorHeight: 24, fStop: 0},
};

// Materials and Surfaces share the same studio and use the shaders from their examples.
const studioGrey = 'vec3(0.5, 0.49, 0.475)';
const ballRow = (lineup, camera, backdropColor = studioGrey) => ({
    map: `${ballShape}${backdrop}
SDF map(vec3 p) {${row({count: lineup.length, spacing: 2.5, gap: 0.14})}
    return opUnion(SDF(backdrop(p), vec3(0.0)), SDF(min(shaderBall(q), max(edge, length(p.xz) - 7.0)), vec3(1.0, cell, 0.0)));
}`,
    getMaterial: `${once(lineup)}
${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    int ball = int(hit.matID.y + 0.5);
    Material mat = newMaterial();
    if (hit.matID.x > 0.5) {
${lineup.map((code, i) => `        if (ball == ${i}) mat = ${nameOf(code)}(hit);`).join('\n')}
        ${SOFTEN}
        if (mat.metallic < 0.5 && mat.transmission < 0.5) spread = true;
        return mat;
    }
    spread = true;
    mat.albedo = ${backdropColor};
    mat.ior = 1.0;
    mat.roughness = 0.9;
    return mat;
}`,
    environment: `vec3 environment(vec3 direction) { return vec3(0.42, 0.44, 0.47) * (0.55 + 0.6 * max(direction.y, 0.0)); }`,
    lights: [
        {type: 'rect', position: [-5.5, 5.2, 5], lookAt: [0, 1, 0], width: 4.5, height: 3.4, rounded: 0.15, feather: 0.15, emission: [13, 12.5, 11.8]},
        {type: 'rect', position: [7.4, 2.8, -0.2], lookAt: [0, 1.4, 0], width: 1.1, height: 4, rounded: 0.3, feather: 0.2, emission: [17, 17.6, 19]},
        {type: 'rect', position: [0, 6.4, -1], lookAt: [0, 0.5, -0.6], width: 11, height: 1.6, rounded: 0.3, feather: 0.3, emission: [4.4, 4.5, 4.8]},
    ],
    camera: {...camera, focalLength: 50, sensorHeight: 24, fStop: 0},
});
const balls = ballRow(['Glossy plastic', 'Gold', 'Marble', 'Aged copper', 'Bottle glass'].map(study),
    {position: [0, 2.7, 13], lookAt: [0, 1.4, 0]});
// Warm the visible sweep to match Shapes and Textures, without tinting reflections or bounced light.
const warmSweep = 'mix(vec3(0.52, 0.50, 0.46), vec3(0.49, 0.465, 0.425), smoothstep(0.0, 2.5, hit.point.y))';
const surfaces = ballRow(['trick-wet', 'trick-brush', 'trick-film', 'trick-etched'].map(name => tricks[name].code),
    {position: [0, 2.65, 10.6], lookAt: [0, 1.17, 0]}, `hit.bounce == 0 ? ${warmSweep} : ${studioGrey}`);

// Glass: a tumbler, a bottle, a cut stone, a frosted block and a milky ball, lit from behind.
const glassware = {
    map: `
float fold(vec2 q, float n, float turn) { float w = TAU / n; float a = atan(q.y, q.x) + turn; a -= w * round(a / w); return length(q) * cos(a); }
float gem(vec3 p) {
    float m = fold(p.xz, 8.0, 0.0), h = fold(p.xz, 8.0, PI / 8.0), g = fold(p.xz, 16.0, PI / 16.0);
    float crown = max(max(m * 0.566 + (p.y - 0.04) * 0.824 - 0.557, h * 0.42 + (p.y - 0.04) * 0.907 - 0.395), g * 0.7 + (p.y - 0.04) * 0.714 - 0.697);
    float base = max(m * 0.6528 - p.y * 0.7575 - 0.643, g * 0.69 - p.y * 0.7238 - 0.687);
    return max(max(crown, base), max(p.y - 0.33, length(p.xz) - 0.985));
}
float smoothUnion(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float bottle(vec3 p) {
    float body = sdCappedCylinder(p - vec3(0.0, 0.72, 0.0), 0.62, 0.36) - 0.08;
    float neck = sdCappedCylinder(p - vec3(0.0, 1.75, 0.0), 0.5, 0.09) - 0.03;
    float solid = smoothUnion(body, neck, 0.5);
    float hollow = max(abs(solid + 0.035) - 0.035, p.y - 2.2);
    return hollow;
}
SDF map(vec3 p) {
    SDF scene = SDF(p.y, vec3(0.0));
    // A tumbler with a drink in it. The 0.01 gap keeps them apart.
    vec3 q = p - vec3(-0.62, 0.62, 0.55);
    float r = length(q.xz);
    float cup = max(max(r - 0.48, abs(q.y) - 0.6), -max(r - 0.43, -(q.y + 0.46)));
    scene = opUnion(scene, SDF(cup - 0.008, vec3(1.0)));
    scene = opUnion(scene, SDF(max(r - 0.41, max(q.y - 0.12, -(q.y + 0.44))), vec3(2.0)));
    scene = opUnion(scene, SDF(bottle(p - vec3(-2.0, 0.01, -0.35)), vec3(3.0)));
    q = p - vec3(0.72, 0.43, 0.75);
    q.xz = rotate(q.xz, 0.35);
    q.xy = rotate(q.xy, 0.86);
    scene = opUnion(scene, SDF(gem(q / 0.62) * 0.62, vec3(4.0)));
    q = p - vec3(1.95, 0.56, -0.35);
    q.xz = rotate(q.xz, 0.6);
    scene = opUnion(scene, SDF(sdBox(q, vec3(0.45, 0.48, 0.45)) - 0.06, vec3(5.0)));
    return opUnion(scene, SDF(sdSphere(p - vec3(3.05, 0.47, 0.5), 0.46), vec3(6.0)));
}`,
    getMaterial: `
${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    Material mat = newMaterial();
    float id = hit.matID.x;
    // Black behind the soft light, so its edges don't show where the table ends.
    if (id < 0.5 && hit.point.z < -5.0) { mat.albedo = vec3(0.0); mat.ior = 1.0; return mat; }
    if (id < 0.5) { spread = true; mat.albedo = vec3(0.07, 0.06, 0.055); mat.roughness = 0.3; return mat; }
    mat.transmission = 1.0;
    mat.roughness = 0.0;
    if (abs(id - 2.0) < 0.5) { mat.ior = 1.35; mat.transmissionColor = vec3(0.951, 0.56, 0.383); mat.absorption = 1.6; }
    if (abs(id - 3.0) < 0.5) { mat.transmissionColor = vec3(0.407, 0.684, 0.56); mat.absorption = 7.0; }
    if (abs(id - 4.0) < 0.5) { mat.ior = 2.417; mat.dispersion = 1.0; }
    if (abs(id - 5.0) < 0.5) { mat.roughness = 0.42; mat.transmissionColor = vec3(0.577, 0.726, 0.951); mat.absorption = 0.9; }
    // Light finds the lamps more easily on its way out of a milky ball that is frosted inside.
    if (abs(id - 6.0) < 0.5) { mat.cloudiness = 6.0; mat.transmissionColor = vec3(1.0, 0.835, 0.756); mat.absorption = 0.5; mat.roughness = hit.inside ? 0.6 : 0.0; }
    ${SOFTEN}
    return mat;
}`,
    environment: `
vec3 environment(vec3 direction) {
    // Black at the horizon, where the table ends behind the soft light.
    return vec3(0.03, 0.028, 0.026) * smoothstep(0.0, 0.3, direction.y);
}`,
    lights: [
        // A soft pool of light behind the table.
        {type: 'rect', position: [0.4, 1.5, -5], lookAt: [0.4, 1.5, 0], width: 12, height: 6, rounded: 1, feather: 1, visible: true, emission: [1.25, 0.82, 0.47]},
        {type: 'rect', position: [-3.5, 4.5, -3.0], lookAt: [0, 0.4, 0], width: 3, height: 2, rounded: 0.2, feather: 0.2, emission: [11, 10.4, 9.6]},
        {type: 'rect', position: [4.5, 3.2, 2.5], lookAt: [0.5, 0.4, 0], width: 1.4, height: 2.4, rounded: 0.2, feather: 0.2, emission: [6, 6.4, 7]},
    ],
    camera: {position: [0.5, 1.75, 8.6], lookAt: [0.5, 0.92, 0], focalLength: 62, sensorHeight: 24, fStop: 0},
};

// Light: a steel shader ball between neon tubes in a dark room.
const neon = {
    map: `${ballShape}${backdrop}
SDF map(vec3 p) { return opUnion(SDF(backdrop(p), vec3(0.0)), SDF(shaderBall(p), vec3(1.0))); }`,
    getMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial();
    if (hit.matID.x > 0.5) { mat.metallic = 1.0; mat.albedo = vec3(0.72, 0.73, 0.75); mat.roughness = 0.25; return mat; }
    mat.albedo = vec3(0.16, 0.16, 0.18);
    mat.ior = 1.5;
    mat.roughness = 0.38;
    return mat;
}`,
    environment: `vec3 environment(vec3 direction) { return vec3(0.02, 0.022, 0.035); }`,
    lights: [
        ...[[[-2.9, 0.35, -1.9], [2.9, 0.35, -1.9]], [[2.9, 0.55, -1.9], [0.12, 4.1, -1.9]], [[-0.12, 4.1, -1.9], [-2.9, 0.55, -1.9]]]
            .map(([from, to]) => ({type: 'tube', from, to, radius: 0.06, rounded: 1, visible: true, emission: [13, 1.1, 4.2]})),
        {type: 'tube', from: [-3.7, 0.4, 1.6], to: [-3.7, 3.4, 1.6], radius: 0.06, rounded: 1, visible: true, emission: [0.9, 9, 14]},
        {type: 'tube', from: [3.7, 0.4, 1.6], to: [3.7, 3.4, 1.6], radius: 0.06, rounded: 1, visible: true, emission: [15, 5, 0.7]},
        {type: 'rect', position: [-1.5, 6, 5], lookAt: [0, 1.4, 0], width: 4, height: 2, feather: 0.5, emission: [0.7, 0.75, 1]},
    ],
    camera: {position: [0, 1.9, 10.5], lookAt: [0, 1.7, 0], focalLength: 50, sensorHeight: 24, fStop: 0},
};

// Fog: a ring of standing stones at sunrise.
export const stones = {
    map: `
float stone(vec3 p, float seed) {
    p.xz = rotate(p.xz, 0.25 * sin(seed * 9.0));
    p.x += 0.05 * p.y * sin(seed * 5.0);
    float height = 1.35 + 0.18 * sin(seed * 7.0);
    float d = sdBox(p - vec3(0.0, height, 0.0), vec3(0.42 - 0.05 * p.y, height, 0.26)) - 0.07;
    // Only work out the rough surface once a ray is close to it.
    if (d > 0.3) return d - 0.05;
    return d + 0.035 * snoise(p * 1.9 + seed * 3.0) + 0.008 * snoise(p * 8.0);
}
SDF map(vec3 p) {
    float ground = p.y - 0.12;
    if (ground < 0.3) ground = p.y + 0.1 * snoise(vec3(p.xz * 0.22, 0.0)) + 0.012 * snoise(vec3(p.xz * 2.2, 5.0));
    // Fourteen stones around a circle.
    float turn = TAU / 14.0;
    float number = round(atan(p.x, p.z) / turn);
    vec3 q = p;
    q.xz = rotate(q.xz, -number * turn);
    q.z -= 4.6;
    float ring = max(length(p.xz) - 5.6, max(3.6 - length(p.xz), p.y - 3.4));
    float d = ring > 0.3 ? ring : stone(q, number) * 0.75;
    d = min(d, max(0.2, 1.02 - abs(q.x) + 0.12));
    // Three of them still carry a lintel.
    vec3 l = p;
    l.xz = rotate(l.xz, -6.5 * turn);
    float lintel = sdBox(l - vec3(0.0, 3.25, 4.5), vec3(1.35, 0.17, 0.3)) - 0.06;
    if (lintel < 0.3) lintel += 0.02 * snoise(l * 2.4);
    return opUnion(SDF(ground * 0.85, vec3(0.0)), SDF(min(d, lintel * 0.8), vec3(1.0)));
}`,
    getMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial();
    mat.ior = 1.0;
    mat.roughness = 1.0;
    float blotch = 0.5 + 0.5 * snoise(hit.point * 3.0);
    mat.albedo = hit.matID.x > 0.5 ? mix(vec3(0.26, 0.24, 0.21), vec3(0.42, 0.39, 0.33), blotch) : mix(vec3(0.07, 0.09, 0.035), vec3(0.13, 0.13, 0.05), blotch);
    return mat;
}`,
    environment: `
vec3 environment(vec3 direction) {
    float height = max(direction.y, 0.0);
    return mix(vec3(0.62, 0.42, 0.3), vec3(0.14, 0.22, 0.38), pow(height, 0.45));
}`,
    lights: [{type: 'sun', direction: [-0.42, 0.3, -1], angle: 2.5, emission: [5200, 3300, 1800]}],
    camera: {position: [1.6, 1.5, 11.5], lookAt: [0, 1.65, 0], focalLength: 36, sensorHeight: 24, fStop: 0},
};
const sunrise = {...stones, fog: {density: 0.13, color: [0.96, 0.96, 1], falloff: 0.7, forward: 0.4, maxScatters: 64}};

// Camera: game pieces on a board, with lamps far behind them.
export const pieces = {
    map: `
float smoothUnion(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float pawn(vec3 p) {
    float r = length(p.xz);
    float base = max(length(vec2(max(r - 0.27, 0.0), p.y - 0.07)) - 0.07, -p.y);
    float body = max(r - mix(0.25, 0.09, smoothstep(0.0, 0.62, p.y)), abs(p.y - 0.35) - 0.35) * 0.8;
    float collar = length(vec2(max(r - 0.13, 0.0), p.y - 0.7)) - 0.032;
    float head = length(p - vec3(0.0, 0.9, 0.0)) - 0.18;
    return min(smoothUnion(smoothUnion(base, body, 0.08), collar, 0.05), head);
}
SDF map(vec3 p) {
    vec2 c = vec2(clamp(round(p.x), -4.0, 4.0), clamp(round(p.z), -9.0, 2.0));
    vec3 q = p - vec3(c.x, 0.0, c.y);
    // Every third square on the diagonals has a piece.
    bool taken = mod(c.x + 2.0 * c.y + 60.0, 5.0) < 0.5;
    float edge = 0.5 - max(abs(q.x), abs(q.z)) + 0.14;
    float d = taken ? min(pawn(q), max(edge, 0.12)) : max(edge, 0.12);
    d = min(d, 30.0);
    if (p.y > 1.3) d = max(d, p.y - 1.1);
    vec3 k = vec3(0.0);
    return opUnion(SDF(p.y, vec3(0.0)), SDF(d, vec3(1.0, mod(c.x + c.y + 40.0, 3.0), 0.0)));
}`,
    getMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial();
    mat.ior = 1.5;
    if (hit.matID.x < 0.5) {
        vec2 square = floor(hit.point.xz + 0.5);
        mat.albedo = mod(square.x + square.y, 2.0) < 0.5 ? vec3(0.055, 0.05, 0.05) : vec3(0.52, 0.42, 0.31);
        mat.roughness = 0.35;
        return mat;
    }
    float n = hit.matID.y;
    mat.albedo = n < 0.5 ? vec3(0.62, 0.12, 0.05) : n < 1.5 ? vec3(0.8, 0.72, 0.58) : vec3(0.06, 0.24, 0.24);
    mat.roughness = 0.25;
    return mat;
}`,
    environment: `vec3 environment(vec3 direction) { return mix(vec3(0.05, 0.045, 0.05), vec3(0.16, 0.17, 0.22), max(direction.y, 0.0)); }`,
    lights: [
        {type: 'rect', position: [-4, 5, 3], lookAt: [0, 0.3, -1], width: 2.6, height: 2.6, feather: 0.2, emission: [13, 11.5, 9.5]},
        ...Array.from({length: 13}, (_, i) => ({
            type: 'sphere', position: [-13 + 2.2 * i, 1.2 + 1.6 * ((i * 7) % 5) / 4 * 1.6, -17 - 3 * ((i * 3) % 4)], radius: 0.4, visible: true,
            emission: [[5.9, 3, 1], [5.5, 4, 2.3], [1.5, 3.4, 4.6]][i % 3],
        })),
    ],
    camera: {position: [1.15, 1.15, 4.7], lookAt: [0, 0.6, 0], focalLength: 50, sensorHeight: 24, fStop: 1.4, sceneUnit: 0.05},
};

const hero = (scene, alt, extra) => ({scene, ...WIDE, alt, ...extra});
export const images = {
    'home-hero': hero(courtyard, 'A terracotta courtyard. Sun falls through a row of arches, across a glass sphere, a gold sphere on a column and a blue cube.', {samples: 4096}),
    'shapes-hero': hero(shapes, 'Seven shapes on plinths: a sphere, a soft cube, a blend of three spheres, a carved cube, a twisted bar, a ring and a rippled sphere.'),
    'materials-hero': hero(balls, 'Five shader balls in glossy red plastic, gold, marble, aged copper and green glass.'),
    // Let the etched glass keep sampling after the rest of the studio is clean.
    'surfaces-hero': hero(surfaces, 'Four shader balls side by side: wet clay, brushed brass, an iridescent oil film and etched glass.',
        {samples: 8192, options: {minSamples: 256, noiseThreshold: 1}}),
    'glass-hero': hero(glassware, 'A green bottle, a drink in a tumbler, a cut gem, a frosted blue block and a milky sphere, lit from behind.'),
    'light-hero': hero(neon, 'A steel shader ball in a dark room, between a pink neon triangle, a blue tube and an orange tube.'),
    'fog-hero': hero(sunrise, 'A ring of standing stones at sunrise, with beams of light through low fog.'),
    'camera-hero': hero(pieces, 'Game pieces on a board. One is sharp, and the lamps behind blur into soft discs.'),
};
