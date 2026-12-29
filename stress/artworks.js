// Scenes like the ones an artwork would have, to be rendered until they are clean. Each one combines features that the
// documentation's pictures show on their own.
import {FRESH, SOFTEN, SPREAD} from '../docs/scenes/tools.js';

const LARGE = {width: 1200, height: 800};
const HASH = 'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }';
const SPREADS = 'if (mat.metallic < 0.5 && mat.transmission < 0.5) spread = true;';

// 1. A grid of towers seen from above without perspective, in every kind of material, under a low sun.
const towers = {
    map: `${HASH}
float tall(vec2 cell) { float h = hash(cell); return 0.12 + 1.5 * h * h + 0.35 * step(0.9, h); }
SDF map(vec3 p) {
    vec2 cell = floor(p.xz);
    vec3 q = vec3(p.x - cell.x - 0.5, p.y, p.z - cell.y - 0.5);
    float h = tall(cell), kind = floor(hash(cell + 17.0) * 8.0), turn = hash(cell + 5.0), shape;
    if (turn < 0.55) shape = sdBox(q - vec3(0.0, h * 0.5, 0.0), vec3(0.41, h * 0.5, 0.41)) - 0.03;
    else if (turn < 0.75) shape = sdCappedCylinder(q - vec3(0.0, h * 0.5, 0.0), h * 0.5, 0.38) - 0.03;
    else if (turn < 0.9) { q.y -= 0.42; shape = length(q) - 0.42; }
    else { q.y -= 0.36; q.xy = rotate(q.xy, 0.35); shape = length(vec2(length(q.xy) - 0.28, q.z)) - 0.11; }
    return opUnion(SDF(p.y, vec3(0.0)), SDF(shape, vec3(1.0, kind, hash(cell + 31.0))));
}`,
    nextCellWall: `
vec4 nextCellWall(vec3 point, vec3 direction) {
    vec2 side = mix(floor(point.xz), ceil(point.xz), step(0.0, direction.xz));
    vec2 far = vec2(abs(direction.x) < 1e-6 ? 1e9 : (side.x - point.x) / direction.x, abs(direction.z) < 1e-6 ? 1e9 : (side.y - point.z) / direction.z);
    far = max(far, vec2(0.0));
    return far.x < far.y ? vec4(-sign(direction.x), 0.0, 0.0, far.x) : vec4(0.0, 0.0, -sign(direction.z), far.y);
}`,
    bounds: {max: [Infinity, 2.1, Infinity]},
    getMaterial: `
${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    Material mat = newMaterial();
    mat.ior = 1.0;
    mat.roughness = 0.9;
    mat.albedo = vec3(0.55, 0.53, 0.5);
    if (hit.matID.x > 0.5) {
        int kind = int(hit.matID.y + 0.5);
        float shade = hit.matID.z;
        if (kind == 0) mat.albedo = vec3(0.7, 0.67, 0.62) * (0.85 + 0.15 * snoise(hit.point * 7.0));
        if (kind == 1) { mat.albedo = mix(vec3(0.55, 0.05, 0.04), vec3(0.75, 0.2, 0.05), shade); mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.05; mat.roughness = 0.5; }
        if (kind == 2) { mat.metallic = 1.0; mat.albedo = vec3(0.92, 0.72, 0.38); mat.roughness = 0.3; }
        if (kind == 3) { mat.metallic = 1.0; mat.albedo = vec3(0.75, 0.76, 0.78); mat.roughness = 0.3; mat.anisotropy = 0.6; }
        if (kind == 4) { mat.transmission = 1.0; mat.ior = 1.5; mat.roughness = 0.35; mat.transmissionColor = vec3(0.549, 0.779, 0.861); mat.absorption = 0.8; }
        if (kind == 5) { mat.albedo = vec3(0.05, 0.12, 0.3); mat.sheen = 1.0; mat.sheenColor = vec3(0.4, 0.55, 0.9); mat.sheenRoughness = 0.4; }
        if (kind == 6) { mat.subsurface = 1.0; mat.subsurfaceColor = vec3(0.93, 0.8, 0.6); mat.subsurfaceRadius = vec3(0.09, 0.05, 0.03); mat.ior = 1.45; mat.roughness = 0.4; }
        if (kind == 7) { mat.albedo = mix(vec3(0.03, 0.2, 0.16), vec3(0.1, 0.12, 0.4), shade); mat.ior = 1.5; mat.roughness = 0.2; }
    }
    ${SOFTEN}
    ${SPREADS}
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return mix(vec3(0.75, 0.62, 0.52), vec3(0.24, 0.36, 0.6), pow(max(direction.y, 0.0), 0.6)); }',
    lights: [{type: 'sun', direction: [-0.7, 0.62, 0.35], angle: 3, emission: [2300, 1950, 1450]}],
    camera: {position: [9, 11, 12], lookAt: [0, 0.3, 0], orthoScale: 8.5, focalLength: 50, sensorHeight: 24, fStop: 0},
};

// 2. A hall with sun and haze coming through its windows, and polished stone on the floor.
const hall = {
    map: `
SDF map(vec3 p) {
    float bay = clamp(round(p.z / 2.6), -5.0, 1.0), z = p.z - 2.6 * bay;
    // Tall windows in the left wall, between the columns.
    vec2 w = vec2(z, p.y - 2.2);
    float opening = max(abs(w.x) - 0.6, w.y > 1.0 ? length(vec2(w.x, w.y - 1.0)) - 0.6 : max(abs(w.x) - 0.6, abs(w.y) - 1.0));
    if (w.y < 1.0) opening = max(abs(w.x) - 0.6, -w.y - 1.0);
    float left = max(sdBox(p - vec3(-3.3, 2.5, -5.0), vec3(0.3, 2.6, 9.0)), -opening);
    // The roof ends at the wall, so that the sun gets to the windows.
    float shell = min(min(3.0 - p.x, max(5.0 - p.y, -3.6 - p.x)), p.z + 14.5);
    SDF scene = SDF(p.y, vec3(0.0));
    scene = opUnion(scene, SDF(min(left, shell), vec3(1.0)));
    // Columns between the bays, on both sides.
    float k = clamp(round((p.z - 1.3) / 2.6), -6.0, 0.0);
    vec3 q = vec3(abs(p.x) - 2.1, p.y, p.z - 1.3 - 2.6 * k);
    float column = min(length(q.xz) - 0.2, min(sdBox(q - vec3(0.0, 0.12, 0.0), vec3(0.3, 0.12, 0.3)), sdBox(q - vec3(0.0, 4.3, 0.0), vec3(0.32, 0.14, 0.32))));
    // A ray must not jump past the column in the next bay.
    scene = opUnion(scene, SDF(min(column, max(1.3 - abs(q.z), 0.0) + 0.9), vec3(2.0)));
    // Things on show: a copper ball, a block of wax and a glazed vase shape.
    scene = opUnion(scene, SDF(sdSphere(p - vec3(-0.55, 0.62, -2.6), 0.6), vec3(3.0)));
    q = p - vec3(0.95, 0.5, -1.3);
    q.xz = rotate(q.xz, 0.5);
    scene = opUnion(scene, SDF(sdBox(q, vec3(0.32, 0.44, 0.32)) - 0.05, vec3(4.0)));
    q = p - vec3(0.35, 0.0, -5.2);
    float vase = length(q.xz) - 0.36 - 0.16 * sin(q.y * 3.2);
    return opUnion(scene, SDF(max(vase, abs(q.y - 0.75) - 0.74) * 0.75, vec3(5.0)));
}`,
    getMaterial: `
${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    Material mat = newMaterial();
    mat.ior = 1.0;
    float id = hit.matID.x;
    mat.roughness = 0.9;
    mat.albedo = vec3(0.72, 0.66, 0.58);
    if (id < 0.5) {
        vec2 tile = floor(hit.point.xz / 0.65);
        mat.albedo = mod(tile.x + tile.y, 2.0) < 0.5 ? vec3(0.5, 0.45, 0.38) : vec3(0.1, 0.09, 0.09);
        mat.ior = 1.5; mat.roughness = 0.25;
    }
    if (abs(id - 2.0) < 0.5) mat.albedo = vec3(0.8, 0.76, 0.7);
    if (abs(id - 3.0) < 0.5) { mat.metallic = 1.0; mat.albedo = vec3(0.93, 0.6, 0.45); mat.roughness = 0.25; }
    if (abs(id - 4.0) < 0.5) { mat.subsurface = 1.0; mat.subsurfaceColor = vec3(0.94, 0.84, 0.66); mat.subsurfaceRadius = vec3(0.12, 0.07, 0.04); mat.ior = 1.44; mat.roughness = 0.4; }
    if (abs(id - 5.0) < 0.5) { mat.albedo = vec3(0.05, 0.22, 0.24); mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.08; }
    ${SOFTEN}
    ${SPREADS}
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.9, 1.05, 1.3) * 2.2; }',
    lights: [{type: 'sun', direction: [-0.8, 0.62, 0.12], angle: 3, emission: [9000, 7600, 5400]}],
    fog: {density: 0.045, falloff: 0.12, forward: 0.5, maxScatters: 4, color: [0.97, 0.97, 1]},
    camera: {position: [0.5, 1.6, 5.2], lookAt: [-0.35, 1.75, -4], focalLength: 27, sensorHeight: 24, fStop: 0},
};

// 3. A still life by a window, with a shallow depth of field.
const table = {
    map: `
SDF map(vec3 p) {
    float cloth = p.y - 0.03 * sin(p.x * 3.0 + sin(p.z * 2.0)) * smoothstep(0.6, 2.4, abs(p.x));
    SDF scene = SDF(min(cloth * 0.9, p.z + 3.2), vec3(p.z < -3.1 ? 1.0 : 0.0));
    vec3 q = p - vec3(-1.25, 0.72, -0.2);
    // Candle, bowl, tumbler with tea in it, brushed tin, plums and a lemon.
    scene = opUnion(scene, SDF(max(sdCappedCylinder(q, 0.68, 0.26) - 0.03, -sdSphere(q - vec3(0.0, 0.86, 0.0), 0.26)), vec3(2.0)));
    q = p - vec3(0.15, 0.6, -0.55);
    scene = opUnion(scene, SDF(max(abs(length(q) - 0.56) - 0.025, q.y - 0.02), vec3(3.0)));
    scene = opUnion(scene, SDF(sdSphere(q - vec3(-0.17, -0.12, 0.08), 0.24), vec3(4.0)));
    scene = opUnion(scene, SDF(sdSphere(q - vec3(0.24, -0.1, -0.04), 0.25), vec3(4.0)));
    q = p - vec3(1.05, 0.52, 0.35);
    float r = length(q.xz);
    scene = opUnion(scene, SDF(max(max(r - 0.33, abs(q.y) - 0.5), -max(r - 0.285, -(q.y + 0.4))) - 0.006, vec3(5.0)));
    scene = opUnion(scene, SDF(max(r - 0.268, max(q.y - 0.12, -(q.y + 0.385))), vec3(6.0)));
    q = p - vec3(1.75, 0.5, -0.75);
    scene = opUnion(scene, SDF(sdCappedCylinder(q, 0.46, 0.4) - 0.03, vec3(7.0)));
    q = p - vec3(-0.42, 0.23, 0.75);
    q.xz = rotate(q.xz, 0.6);
    scene = opUnion(scene, SDF((length(q * vec3(0.78, 1.0, 1.0)) - 0.21) * 0.85, vec3(8.0)));
    q = p - vec3(0.38, 0.16, 1.05);
    q.xz = rotate(q.xz, -0.4);
    return opUnion(scene, SDF(sdBox(q, vec3(0.24, 0.11, 0.17)) - 0.03, vec3(9.0)));
}`,
    getMaterial: `
${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    Material mat = newMaterial();
    mat.ior = 1.0;
    int id = int(hit.matID.x + 0.5);
    mat.roughness = 0.9;
    if (id == 0) { mat.albedo = vec3(0.32, 0.36, 0.4); mat.sheen = 0.6; mat.sheenColor = vec3(0.6, 0.65, 0.7); mat.sheenRoughness = 0.5; }
    if (id == 1) mat.albedo = vec3(0.34, 0.3, 0.26);
    if (id == 2) { mat.subsurface = 1.0; mat.subsurfaceColor = vec3(0.95, 0.88, 0.74); mat.subsurfaceRadius = vec3(0.12, 0.08, 0.05); mat.ior = 1.44; mat.roughness = 0.35; }
    if (id == 3) { mat.albedo = vec3(0.78, 0.8, 0.78); mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.06; }
    if (id == 4) { mat.albedo = vec3(0.13, 0.03, 0.09); mat.ior = 1.45; mat.roughness = 0.38; mat.sheen = 0.4; mat.sheenColor = vec3(0.5, 0.45, 0.6); mat.sheenRoughness = 0.1; }
    if (id == 5 || id == 6) { mat.transmission = 1.0; mat.ior = id == 5 ? 1.5 : 1.33; mat.roughness = 0.0; }
    if (id == 6) { mat.transmissionColor = vec3(0.861, 0.56, 0.407); mat.absorption = 2.2; }
    if (id == 7) { mat.metallic = 1.0; mat.albedo = vec3(0.8, 0.79, 0.77); mat.roughness = 0.35; mat.anisotropy = 0.7; mat.tangent = vec3(0.0, 1.0, 0.0); }
    if (id == 8) { mat.subsurface = 0.6; mat.albedo = vec3(0.86, 0.62, 0.06); mat.subsurfaceRadius = vec3(0.05, 0.03, 0.01); mat.ior = 1.45; mat.roughness = 0.4; }
    if (id == 9) { mat.albedo = vec3(0.5, 0.06, 0.05); mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.0; mat.roughness = 0.6; }
    ${SOFTEN}
    ${SPREADS}
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.12, 0.13, 0.15); }',
    lights: [
        {type: 'rect', position: [-5, 3, 1.5], lookAt: [0, 0.6, 0], width: 3.2, height: 3.6, emission: [13, 13.6, 14.5]},
        {type: 'rect', position: [4.5, 4, 3], lookAt: [0, 0.4, 0], width: 2.4, height: 2.4, feather: 0.4, emission: [3.4, 2.8, 2.1]},
    ],
    camera: {position: [0.3, 1.9, 6.4], lookAt: [0.2, 0.55, 0.35], focalLength: 58, sensorHeight: 24, fStop: 2, sceneUnit: 0.12},
};

// 4. A knot of glass that splits light into colors, a milky block and a carved shape, outside under a hazy sun.
const glass = {
    map: `
float knot(vec3 p) {
    float turn = atan(p.z, p.x), d = 1e9;
    vec2 around = vec2(length(p.xz) - 0.62, p.y);
    for (int i = 0; i < 2; i++) d = min(d, length(rotate(around, 1.5 * turn + PI * float(i)) - vec2(0.28, 0.0)) - 0.14);
    return d * 0.7;
}
SDF map(vec3 p) {
    SDF scene = SDF(p.y, vec3(0.0));
    vec3 q = p - vec3(-1.35, 0.25, 0.0);
    scene = opUnion(scene, SDF(sdBox(q, vec3(0.62, 0.22, 0.62)) - 0.02, vec3(1.0)));
    q.y -= 1.24;
    q.xy = rotate(q.xy, 1.35);
    float bound = length(q) - 1.05;
    scene = opUnion(scene, SDF(bound > 0.2 ? bound : knot(q), vec3(2.0)));
    q = p - vec3(0.55, 0.62, -0.45);
    q.xz = rotate(q.xz, 0.45);
    scene = opUnion(scene, SDF(sdBox(q, vec3(0.42, 0.56, 0.42)) - 0.05, vec3(3.0)));
    q = p - vec3(1.95, 0.72, 0.25);
    q.xz = rotate(q.xz, 0.3);
    // A box with waves through it.
    float box = sdBox(q, vec3(0.5, 0.66, 0.5)) - 0.03, waves = abs(dot(sin(q * 6.0), cos(q.zxy * 6.0))) / 6.0 - 0.055;
    return opUnion(scene, SDF(box > 0.15 ? box : max(box, waves * 0.55), vec3(4.0)));
}`,
    getMaterial: `
${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    Material mat = newMaterial();
    mat.ior = 1.0;
    float id = hit.matID.x;
    mat.albedo = vec3(0.62, 0.6, 0.57);
    mat.roughness = 0.95;
    if (abs(id - 1.0) < 0.5) mat.albedo = vec3(0.4, 0.4, 0.41) * (0.9 + 0.1 * snoise(hit.point * 9.0));
    if (abs(id - 2.0) < 0.5) { mat.transmission = 1.0; mat.ior = 1.52; mat.roughness = 0.0; mat.dispersion = 0.5; mat.transmissionColor = vec3(0.779, 0.905, 0.951); mat.absorption = 0.35; }
    if (abs(id - 3.0) < 0.5) { mat.transmission = 1.0; mat.ior = 1.45; mat.transmissionColor = vec3(1.0, 0.852, 0.787); mat.absorption = 0.4; mat.cloudiness = 5.0; mat.roughness = hit.inside ? 0.6 : 0.1; }
    if (abs(id - 4.0) < 0.5) { mat.albedo = vec3(0.72, 0.3, 0.16); mat.ior = 1.5; mat.roughness = 0.55; }
    ${SOFTEN}
    ${SPREADS}
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return mix(vec3(0.95, 0.9, 0.85), vec3(0.3, 0.48, 0.8), pow(max(direction.y, 0.0), 0.5)); }',
    lights: [{type: 'sun', direction: [0.55, 0.75, -0.42], angle: 10, emission: [260, 235, 190]}],
    camera: {position: [0.4, 2.3, 7.6], lookAt: [0.3, 0.78, 0], focalLength: 50, sensorHeight: 24, fStop: 0},
};

// 5. A wet street at night: neon, glowing windows, reflections, and lamps out of focus.
const street = {
    map: `${HASH}
SDF map(vec3 p) {
    float puddles = 0.006 * snoise(vec3(p.xz * 0.9, 1.0));
    SDF scene = SDF(p.y - puddles, vec3(0.0));
    // Two rows of houses with windows, some of them lit.
    vec3 q = vec3(abs(p.x) - 4.6, p.y, p.z);
    float house = sdBox(q - vec3(1.6, 3.2, -9.0), vec3(1.6, 3.2, 13.0));
    vec2 pane = vec2(p.y - 1.5 - 1.7 * clamp(round((p.y - 1.5) / 1.7), 0.0, 2.0), p.z - 1.8 * clamp(round(p.z / 1.8), -11.0, 1.0));
    float window = sdBox(vec3(q.x, pane), vec3(0.09, 0.5, 0.42));
    scene = opUnion(scene, SDF(max(house, -window), vec3(1.0)));
    vec2 which = vec2(clamp(round((p.y - 1.5) / 1.7), 0.0, 2.0) + 7.0 * sign(p.x), clamp(round(p.z / 1.8), -11.0, 1.0));
    scene = opUnion(scene, SDF(sdBox(vec3(q.x - 0.1, pane), vec3(0.02, 0.49, 0.41)), vec3(2.0, hash(which), 0.0)));
    // In front: a chrome ball and a lacquered crate.
    scene = opUnion(scene, SDF(sdSphere(p - vec3(-0.75, 0.62, 1.4), 0.6), vec3(3.0)));
    q = p - vec3(0.95, 0.46, 1.9);
    q.xz = rotate(q.xz, 0.55);
    return opUnion(scene, SDF(sdBox(q, vec3(0.4)) - 0.05, vec3(4.0)));
}`,
    getMaterial: `
${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    Material mat = newMaterial();
    mat.ior = 1.0;
    float id = hit.matID.x;
    mat.roughness = 0.9;
    mat.albedo = vec3(0.2, 0.17, 0.16);
    if (id < 0.5) { float wet = smoothstep(-0.1, 0.35, snoise(vec3(hit.point.xz * 0.9, 1.0))); mat.albedo = vec3(0.07); mat.ior = 1.45; mat.roughness = mix(0.12, 0.55, wet); }
    if (abs(id - 2.0) < 0.5) { mat.albedo = vec3(0.05); if (hit.matID.y > 0.45) mat.emission = mix(vec3(1.5, 0.85, 0.35), vec3(0.6, 0.85, 1.3), step(0.85, hit.matID.y)); }
    if (abs(id - 3.0) < 0.5) { mat.metallic = 1.0; mat.albedo = vec3(0.9); mat.roughness = 0.12; }
    if (abs(id - 4.0) < 0.5) { mat.albedo = vec3(0.75, 0.07, 0.09); mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.04; mat.roughness = 0.6; }
    ${SOFTEN}
    ${SPREADS}
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.015, 0.02, 0.045) * (1.0 + 2.0 * max(direction.y, 0.0)); }',
    lights: [
        {type: 'tube', from: [-4.3, 1.2, -1.2], to: [-4.3, 3.9, -1.2], radius: 0.07, rounded: 1, visible: true, emission: [16, 1.6, 6]},
        {type: 'tube', from: [4.3, 2.4, -4.6], to: [4.3, 2.4, -2.0], radius: 0.07, rounded: 1, visible: true, emission: [1.5, 9, 16]},
        ...[[-2.6, 3.4, -9], [2.4, 3.6, -12], [-1.6, 3.3, -15], [1.2, 3.5, -18]].map((position, i) => ({type: 'sphere', position, radius: 0.22, visible: true, feather: 0.3, emission: i % 2 ? [26, 17, 8] : [22, 18, 12]})),
        {type: 'rect', position: [0, 6, 5], lookAt: [0, 0.5, 1], width: 5, height: 2, feather: 0.6, emission: [8, 7, 5.5]},
    ],
    camera: {position: [0.1, 1.35, 7.2], lookAt: [0.05, 1.05, 1.5], focalLength: 45, sensorHeight: 24, fStop: 1.4, sceneUnit: 0.18},
};

// 6. Hills with mist in the valleys and stone gates that march off to the horizon, at sunrise.
const valley = {
    map: `
float height(vec2 p) { return 2.6 * snoise(vec3(p * 0.035, 2.0)) + 0.8 * snoise(vec3(p * 0.11, 7.0)) + 0.05 * snoise(vec3(p * 0.9, 3.0)); }
SDF map(vec3 p) {
    float ground = p.y - 4.0;
    if (ground < 1.5) ground = (p.y - height(p.xz)) * 0.7;
    float n = clamp(round(p.z / -9.0), 0.0, 14.0);
    vec3 q = p - vec3(2.4 * sin(n * 0.8), 0.0, -9.0 * n);
    q.xz = rotate(q.xz, 0.25 * sin(n * 1.7));
    float gate = max(sdBox(q - vec3(0.0, 1.0, 0.0), vec3(1.9, 4.4, 0.45)), -sdBox(q - vec3(0.0, 0.0, 0.0), vec3(1.25, 4.6, 1.0))) - 0.05;
    return opUnion(SDF(ground, vec3(0.0)), SDF(gate * 0.95, vec3(1.0, n, 0.0)));
}`,
    getMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial();
    mat.ior = 1.0;
    mat.roughness = 1.0;
    float blotch = 0.5 + 0.5 * snoise(hit.point * 0.7);
    mat.albedo = hit.matID.x > 0.5 ? mix(vec3(0.5, 0.36, 0.28), vec3(0.62, 0.5, 0.42), blotch) : mix(vec3(0.1, 0.13, 0.05), vec3(0.24, 0.2, 0.09), blotch);
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return mix(vec3(0.85, 0.6, 0.45), vec3(0.2, 0.32, 0.56), pow(max(direction.y, 0.0), 0.5)); }',
    lights: [{type: 'sun', direction: [0.75, 0.32, -0.4], angle: 3, emission: [2600, 1750, 1000]}],
    fog: {density: 0.03, falloff: 0.45, ground: -1.5, forward: 0.5, maxScatters: 8, color: [0.98, 0.98, 1]},
    camera: {position: [-3.4, 4.1, 12], lookAt: [0.6, 1.9, -12], focalLength: 38, sensorHeight: 24, fStop: 0},
};

// 7. A drink in a tumbler with thick walls and a heavy base. The drink touches the glass, and the glass stands on the table.
const tumbler = {
    map: `
float smoothMax(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return max(a, b) + h * h * k * 0.25; }
SDF map(vec3 p) {
    SDF scene = SDF(min(p.y, p.z + 5.0), vec3(p.z < -4.9 ? 1.0 : 0.0));
    // Half of the outline, turned around the middle. The hollow is a little narrower at the bottom.
    vec2 q = vec2(length(p.xz), p.y);
    vec2 outer = abs(q - vec2(0.0, 0.95)) - vec2(0.72, 0.87);
    float outside = length(max(outer, 0.0)) + min(max(outer.x, outer.y), 0.0) - 0.08;
    vec2 inner = abs(q - vec2(0.0, 1.62)) - vec2(0.31 + 0.05 * (q.y - 0.42) / 1.5, 1.05);
    float hollow = length(max(inner, 0.0)) + min(max(inner.x, inner.y), 0.0) - 0.15;
    // The drink climbs a little at the wall. It reaches into the glass, which comes later and wins there.
    float level = 1.26 + 0.035 * exp(min((q.x - 0.49) / 0.045, 0.0));
    scene = opUnion(scene, SDF(max(hollow - 0.02, (q.y - level) * 0.75), vec3(2.0)));
    return opUnion(scene, SDF(smoothMax(outside, -hollow, 0.09) * 0.95, vec3(3.0)));
}`,
    getMaterial: `
${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    Material mat = newMaterial();
    mat.ior = 1.0;
    int id = int(hit.matID.x + 0.5);
    mat.roughness = 0.9;
    if (id == 0) mat.albedo = vec3(0.5, 0.46, 0.41);
    if (id == 1) mat.albedo = vec3(0.42, 0.43, 0.42);
    if (id > 1) { mat.transmission = 1.0; mat.roughness = 0.0; mat.ior = id == 2 ? 1.36 : 1.52; mat.transmissionColor = id == 2 ? vec3(0.905, 0.56, 0.399) : vec3(0.819, 0.951, 0.905); mat.absorption = id == 2 ? 2.4 : 0.12; }
    ${SOFTEN}
    ${SPREADS}
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.32, 0.34, 0.37); }',
    lights: [
        {type: 'rect', position: [-3.4, 3.2, -2.6], lookAt: [0, 0.7, 0], width: 2.4, height: 2.8, feather: 0.2, emission: [19, 17.6, 15.5]},
        {type: 'rect', position: [4.2, 3.6, 3.2], lookAt: [0, 0.8, 0], width: 2.2, height: 2.8, feather: 0.3, emission: [4, 4.3, 4.8]},
    ],
    camera: {position: [0.3, 2.7, 6.8], lookAt: [0.05, 0.92, 0], focalLength: 62, sensorHeight: 24, fStop: 0},
};

export const artworks = {
    towers: {scene: towers, ...LARGE},
    hall: {scene: hall, ...LARGE},
    table: {scene: table, ...LARGE},
    glass: {scene: glass, ...LARGE},
    street: {scene: street, ...LARGE},
    tumbler: {scene: tumbler, ...LARGE},
    valley: {scene: valley, ...LARGE, options: {rayMarching: {maxDistance: 400}}},
};
