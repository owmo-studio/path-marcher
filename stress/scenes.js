// The scenes of the stress test. They put features together that the documentation only shows apart, and leave out its
// trick of roughening polished things after a matte bounce, because that hides the dots this test looks for.
import {panel, run} from '../docs/scenes/tools.js';

const FRAME = {width: 1200, height: 800};
const HASH = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`;
const camera = (position, lookAt, focalLength, more) => ({position, lookAt, focalLength, sensorHeight: 24, fStop: 0, ...more});
const night = 'vec3 environment(vec3 direction) { return vec3(0.012, 0.018, 0.035) * (0.4 + max(direction.y, 0.0)); }';

// 1. Fog with glass, coatings and every kind of lamp.
const lanterns = [[-2.6, 2.55, -1.2], [-0.9, 2.9, 0.2], [0.8, 2.6, -1.6], [2.4, 2.8, 0.1]];
const market = {
    map: `
SDF map(vec3 p) {
    SDF scene = SDF(p.y, vec3(0.0));
    scene = opUnion(scene, SDF(min(p.z + 4.6, 4.4 - abs(p.x)), vec3(1.0)));
    // Two stalls, each with a counter, a roof and two posts.
    vec3 q = vec3(abs(p.x) - 2.7, p.y, p.z + 2.6);
    scene = opUnion(scene, SDF(sdBox(q - vec3(0.0, 0.45, 0.0), vec3(1.1, 0.45, 0.45)) - 0.02, vec3(2.0)));
    scene = opUnion(scene, SDF(sdBox(q - vec3(0.0, 2.25, 0.1), vec3(1.3, 0.04, 0.8)) - 0.01, vec3(3.0)));
    // Lanterns: hollow balls of frosted glass, with a lamp inside.
    float d = 1e9;
    ${lanterns.map(([x, y, z]) => `d = min(d, abs(length(p - vec3(${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})) - 0.3) - 0.02);`).join('\n    ')}
    scene = opUnion(scene, SDF(d, vec3(4.0)));
    // On the counters: clear, milky and tinted glass, a copper pot and a lacquer box.
    scene = opUnion(scene, SDF(sdSphere(p - vec3(-3.3, 1.2, -2.4), 0.28), vec3(5.0)));
    scene = opUnion(scene, SDF(sdSphere(p - vec3(-2.6, 1.17, -2.4), 0.25), vec3(6.0)));
    scene = opUnion(scene, SDF(sdBox(p - vec3(-1.95, 1.14, -2.4), vec3(0.18, 0.2, 0.18)) - 0.02, vec3(7.0)));
    scene = opUnion(scene, SDF(sdSphere(p - vec3(2.0, 1.16, -2.4), 0.24), vec3(8.0)));
    scene = opUnion(scene, SDF(sdBox(p - vec3(2.9, 1.11, -2.4), vec3(0.3, 0.16, 0.2)) - 0.03, vec3(9.0)));
    return scene;
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    float id = hit.matID.x;
    if (id < 0.5) {
        // Wet ground: puddles are smooth, and the stone between them is rough.
        float wet = smoothstep(-0.2, 0.3, snoise(vec3(hit.point.xz * 0.7, 1.0)));
        mat.albedo = vec3(0.05, 0.045, 0.045);
        mat.ior = 1.4; mat.roughness = 0.8;
        mat.clearcoat = wet; mat.clearcoatRoughness = 0.04;
    }
    else if (id < 1.5) { mat.albedo = vec3(0.42, 0.34, 0.3); mat.roughness = 0.95; }
    else if (id < 2.5) { mat.albedo = vec3(0.5, 0.27, 0.13); mat.ior = 1.5; mat.roughness = 0.4; }
    else if (id < 3.5) { mat.albedo = vec3(0.35, 0.03, 0.05); mat.sheen = 1.0; mat.sheenColor = vec3(1.0, 0.6, 0.6); mat.sheenRoughness = 0.4; mat.roughness = 0.9; }
    else if (id < 4.5) { mat.transmission = 1.0; mat.ior = 1.45; mat.roughness = 0.45; mat.albedo = vec3(0.95, 0.85, 0.7); }
    else if (id < 5.5) { mat.transmission = 1.0; mat.ior = 1.5; mat.roughness = 0.0; mat.albedo = vec3(0.98); }
    else if (id < 6.5) { mat.transmission = 1.0; mat.ior = 1.4; mat.roughness = 0.05; mat.cloudiness = 8.0; mat.albedo = vec3(0.95); }
    else if (id < 7.5) { mat.transmission = 1.0; mat.ior = 1.5; mat.roughness = 0.0; mat.albedo = vec3(0.1, 0.6, 0.35); mat.absorptionCoefficient = 6.0; }
    else if (id < 8.5) { mat.metallic = 1.0; mat.albedo = vec3(0.95, 0.54, 0.4); mat.roughness = 0.2; }
    else { mat.albedo = vec3(0.02); mat.ior = 1.5; mat.roughness = 0.5; mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.02; }
    return mat;
}`,
    environment: night,
    fog: {density: 0.07, falloff: 0.15, forward: 0.6},
    lights: [
        ...lanterns.map((position, i) => ({type: 'sphere', position, radius: 0.09, radiance: [[360, 200, 80], [320, 120, 80], [240, 240, 160], [360, 180, 48]][i]})),
        {type: 'tube', from: [-3.6, 3.3, -4.5], to: [-1.8, 3.5, -4.5], radius: 0.035, rounded: 1, visible: true, radiance: [60, 8, 34]},
        {type: 'tube', from: [1.4, 3.5, -4.5], to: [3.4, 3.3, -4.5], radius: 0.035, visible: true, feather: 0.3, radiance: [6, 30, 70]},
        {type: 'spot', position: [2.7, 2.15, -2.4], radius: 0.06, direction: [-0.1, -1, 0.1], angle: 70, feather: 0.4, visible: true, radiance: [2400, 2000, 1400]},
        {type: 'spot', position: [-2.7, 2.15, -2.4], radius: 0.06, direction: [0.1, -1, 0.1], angle: 50, feather: 0.1, visible: true, radiance: [2800, 2350, 1700]},
        panel({center: [0, 1.7, -4.5], toward: [0, 1.4, 0], width: 1.5, height: 0.9, rounded: 0.4, feather: 0.25, visible: true, radiance: [5, 7, 8]}),
        panel({center: [0, 5, 3], toward: [0, 0, -2], width: 2, height: 1, spread: 60, radiance: [16, 20, 30]}),
    ],
    camera: camera([0.25, 1.7, 4.3], [0, 1.6, -2.4], 28),
};

// 2. Depth of field with every material.
const still = {
    map: `${HASH}
SDF map(vec3 p) {
    float folds = 0.035 * sin(p.x * 5.0 + 1.5 * sin(p.z * 2.0)) * smoothstep(0.0, 2.0, p.x + 1.4);
    SDF scene = SDF((p.y - folds) * 0.85, vec3(0.0));
    // A candle with a flame.
    vec3 q = p - vec3(-1.5, 0.75, 0.1);
    float candle = max(sdCappedCylinder(q, 0.75, 0.3) - 0.03, -sdSphere(q - vec3(0.0, 0.95, 0.0), 0.3));
    scene = opUnion(scene, SDF(candle, vec3(1.0)));
    q -= vec3(0.0, 0.93, 0.0);
    scene = opUnion(scene, SDF((length(q * vec3(1.0, 0.42, 1.0)) - 0.06) * 0.42 / 0.6, vec3(2.0)));
    // A lacquer box.
    q = p - vec3(0.25, 0.32, 0.75);
    q.xz = rotate(q.xz, 0.45);
    scene = opUnion(scene, SDF(sdBox(q, vec3(0.42, 0.24, 0.28)) - 0.04, vec3(3.0)));
    // A brushed bowl.
    q = p - vec3(-0.35, 0.62, -0.9);
    scene = opUnion(scene, SDF(max(abs(length(q) - 0.6) - 0.02, q.y - 0.05), vec3(4.0)));
    // A tumbler.
    q = p - vec3(1.35, 0.6, -0.2);
    float glass = max(sdCappedCylinder(q, 0.55, 0.36) - 0.02, -(sdCappedCylinder(q - vec3(0.0, 0.16, 0.0), 0.6, 0.31) - 0.02));
    scene = opUnion(scene, SDF(glass, vec3(5.0)));
    scene = opUnion(scene, SDF(sdSphere(p - vec3(-0.62, 0.24, 1.15), 0.22), vec3(6.0)));
    return opUnion(scene, SDF(sdSphere(p - vec3(1.0, 0.2, 1.35), 0.18), vec3(7.0)));
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    float id = hit.matID.x;
    if (id < 0.5) { mat.albedo = vec3(0.16, 0.03, 0.06); mat.roughness = 0.8; mat.sheen = 1.0; mat.sheenColor = vec3(0.95, 0.5, 0.6); mat.sheenRoughness = 0.35; mat.ior = 1.4; }
    else if (id < 1.5) { mat.subsurface = 1.0; mat.subsurfaceColor = vec3(0.95, 0.82, 0.62); mat.subsurfaceRadius = vec3(0.2, 0.1, 0.05); mat.ior = 1.44; mat.roughness = 0.35; }
    else if (id < 2.5) { mat.albedo = vec3(0.0); mat.emission = vec3(260.0, 135.0, 40.0); }
    else if (id < 3.5) { mat.albedo = vec3(0.35, 0.01, 0.01); mat.ior = 1.5; mat.roughness = 0.6; mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.02; }
    else if (id < 4.5) { mat.metallic = 1.0; mat.albedo = vec3(0.62, 0.6, 0.57); mat.roughness = 0.35; mat.anisotropy = 0.85; mat.tangent = vec3(-hit.point.z - 0.9, 0.0, hit.point.x + 0.35); }
    else if (id < 5.5) { mat.transmission = 1.0; mat.ior = 1.5; mat.roughness = 0.0; mat.albedo = vec3(0.97); }
    else if (id < 6.5) { mat.metallic = 1.0; mat.albedo = vec3(0.96, 0.79, 0.34); mat.roughness = 0.08; }
    else { mat.transmission = 1.0; mat.ior = 1.5; mat.roughness = 0.2; mat.albedo = vec3(0.3, 0.6, 0.9); mat.absorptionCoefficient = 3.0; }
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.05, 0.045, 0.05) * (0.5 + 0.5 * direction.y); }',
    lights: [
        // The flame is part of the scene, so this entry only says where it is.
        {type: 'sphere', position: [-1.5, 1.68, 0.1], radius: 0.09},
        panel({center: [2.6, 3.0, 2.2], toward: [0, 0.4, 0], width: 1.4, height: 1.4, rounded: 0.3, feather: 0.2, radiance: [48, 50, 55]}),
        ...Array.from({length: 9}, (_, i) => ({
            type: 'sphere', position: [-4.4 + 1.12 * i, 1.0 + 0.9 * ((i * 7) % 4) / 2, -7 - (i * 5) % 3], radius: 0.07, visible: true,
            radiance: [[480, 270, 120], [180, 270, 480], [450, 150, 180], [450, 390, 240]][i % 4],
        })),
    ],
    camera: camera([0.35, 1.75, 5.7], [0.0, 0.62, 0.75], 50, {fStop: 1.4, sceneUnit: 0.12}),
};

// 3. Glass that splits colors without being clear, and mist in front of milky glass.
const gems = {
    map: `
float gem(vec3 p, float size) {
    // Eight sides, a flat top and a point below.
    p.xz = abs(p.xz);
    if (p.z > p.x) p.xz = p.zx;
    float crown = dot(vec3(0.6, 0.8, 0.0), p) - 0.62 * size, crown2 = dot(vec3(0.4243, 0.8, 0.4243), p) - 0.62 * size;
    float below = dot(vec3(0.7431, -0.6691, 0.0), p) - 0.66 * size, below2 = dot(vec3(0.5255, -0.6691, 0.5255), p) - 0.66 * size;
    return max(max(max(crown, crown2), max(below, below2)), p.y - 0.36 * size);
}
SDF map(vec3 p) {
    vec3 tray = p - vec3(0.0, 0.02, 0.0);
    float rim = max(sdBox(tray, vec3(3.1, 0.14, 1.7)) - 0.05, -(sdBox(tray - vec3(0.0, 0.2, 0.0), vec3(2.95, 0.2, 1.55)) - 0.03));
    SDF scene = opUnion(SDF(p.y + 0.15, vec3(0.0)), SDF(rim, vec3(1.0)));
    float cell = clamp(round(p.x / 1.15), -2.0, 2.0), line = p.z > 0.05 ? 1.0 : 0.0;
    vec3 q = p - vec3(cell * 1.15, 0.0, line > 0.5 ? 0.72 : -0.65);
    float turn = cell * 0.7 + line;
    q.y -= 0.58;
    q.xz = rotate(q.xz, turn);
    float shape;
    if (mod(cell + line, 2.0) < 0.5) { q.xy = rotate(q.xy, 0.25); shape = gem(q, 0.52); }
    else if (line > 0.5) shape = sdBox(q + vec3(0.0, 0.1, 0.0), vec3(0.29)) - 0.05;
    else shape = sdSphere(q + vec3(0.0, 0.08, 0.0), 0.37);
    // Rays must not jump over the neighbor in the next cell.
    float edge = max(0.575 - abs(p.x - cell * 1.15), 0.0) + 0.05, middle = abs(p.z - 0.05) + 0.05;
    return opUnion(scene, SDF(min(shape, min(max(edge, abs(p.x) - 2.9), middle)), vec3(2.0, cell + 2.0 + 5.0 * line, 0.0)));
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    if (hit.matID.x < 0.5) { mat.albedo = vec3(0.35, 0.3, 0.26); mat.roughness = 0.9; return mat; }
    if (hit.matID.x < 1.5) { mat.albedo = vec3(0.75, 0.73, 0.7); mat.ior = 1.5; mat.roughness = 0.5; return mat; }
    int kind = int(hit.matID.y + 0.5);
    mat.transmission = 1.0; mat.ior = 1.6; mat.roughness = 0.0; mat.albedo = vec3(0.99);
    if (kind == 0) { mat.ior = 2.0; mat.dispersion = 0.6; }                                                          // clear
    if (kind == 1) { mat.albedo = vec3(0.9, 0.95, 1.0); mat.cloudiness = 12.0; mat.ior = 1.4; mat.roughness = 0.1; } // milky
    if (kind == 2) { mat.albedo = vec3(0.8, 0.05, 0.1); mat.absorptionCoefficient = 3.0; mat.dispersion = 0.8; }     // tinted, splits
    if (kind == 3) { mat.roughness = 0.3; mat.dispersion = 1.0; }                                                    // frosted, splits
    if (kind == 4) { mat.ior = 2.0; mat.dispersion = 0.6; mat.roughness = 0.15; mat.albedo = vec3(0.7, 0.85, 0.99); mat.absorptionCoefficient = 1.0; }
    if (kind == 5) { mat.cloudiness = 3.0; mat.dispersion = 0.8; }                                                   // cloudy, splits
    if (kind == 6) { mat.albedo = vec3(0.1, 0.7, 0.4); mat.absorptionCoefficient = 4.0; mat.dispersion = 0.5; }
    if (kind == 7) { mat.cloudiness = 1.0; mat.roughness = 0.3; mat.albedo = vec3(0.95, 0.8, 0.5); mat.absorptionCoefficient = 1.0; mat.dispersion = 0.6; }
    if (kind == 8) { mat.ior = 1.33; mat.dispersion = 0.4; }
    if (kind == 9) { mat.transmission = 0.6; mat.albedo = vec3(0.2, 0.3, 0.8); mat.dispersion = 0.6; }               // half painted
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return mix(vec3(0.5, 0.46, 0.42), vec3(0.2, 0.3, 0.5), smoothstep(-0.1, 0.8, direction.y)); }',
    fog: {density: 0.05, falloff: 0.3, forward: 0.6, maxScatters: 2},
    lights: [{type: 'sun', direction: [-0.7, 0.75, -0.55], angle: 4, radiance: [900, 800, 640]}],
    camera: camera([0.0, 3.3, 5.6], [0, 0.3, 0.1], 42),
};

// 4. Every material across cell cuts. No cell knows what is in the next one.
const wall = {
    map: `${HASH}
const float CELL = 0.8;
SDF map(vec3 p) {
    vec2 cell = floor(p.xy / CELL);
    vec3 q = vec3(p.xy - (cell + 0.5) * CELL, p.z);
    float kind = floor(hash(cell) * 8.0), deep = 0.5 * hash(cell + 7.0);
    // The back of each cell is at its own depth.
    SDF scene = SDF(q.z + deep, vec3(0.0, kind, 0.0));
    q.z += deep - 0.32;
    float turn = 1.5 * hash(cell + 3.0);
    float shape;
    if (kind < 2.0) shape = sdSphere(q, 0.36);
    else if (kind < 4.0) { q.xy = rotate(q.xy, turn); shape = sdBox(q, vec3(0.26)) - 0.03; }
    // Bars and rings run out of their cell, so the wall cuts them.
    else if (kind < 6.0) { q.xy = rotate(q.xy, turn); shape = length(q.yz) - 0.2; }
    else { q.xy += 0.25 * vec2(cos(4.0 * turn), sin(4.0 * turn)); shape = length(vec2(length(q.xy) - 0.32, q.z)) - 0.11; }
    return opUnion(scene, SDF(shape, vec3(1.0, floor(hash(cell + 11.0) * 7.0), 0.0)));
}`,
    nextCutFace: `
vec4 nextCutFace(vec3 point, vec3 direction) {
    vec2 cell = point.xy / CELL, along = direction.xy;
    vec2 side = mix(floor(cell), ceil(cell), step(0.0, along)) * CELL;
    vec2 far = vec2(abs(along.x) > 1e-7 ? max((side.x - point.x) / along.x, 0.0) : 1e9, abs(along.y) > 1e-7 ? max((side.y - point.y) / along.y, 0.0) : 1e9);
    return far.x < far.y ? vec4(-sign(along.x), 0.0, 0.0, far.x) : vec4(0.0, -sign(along.y), 0.0, far.y);
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    if (hit.matID.x < 0.5) {
        mat.albedo = mix(vec3(0.75, 0.7, 0.62), vec3(0.2, 0.32, 0.4), step(4.0, hit.matID.y));
        mat.roughness = 0.9;
        return mat;
    }
    int kind = int(hit.matID.y + 0.5);
    mat.ior = 1.5; mat.roughness = 0.2;
    if (kind == 0) { mat.metallic = 1.0; mat.albedo = vec3(0.96, 0.79, 0.34); }
    if (kind == 1) { mat.transmission = 1.0; mat.roughness = 0.0; mat.albedo = vec3(0.5, 0.85, 0.75); mat.absorptionCoefficient = 1.5; }
    if (kind == 2) { mat.subsurface = 1.0; mat.subsurfaceColor = vec3(0.9, 0.5, 0.35); mat.subsurfaceRadius = vec3(0.12, 0.06, 0.03); mat.roughness = 0.4; }
    if (kind == 3) { mat.albedo = vec3(0.5, 0.03, 0.04); mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.03; mat.roughness = 0.6; }
    if (kind == 4) { mat.transmission = 1.0; mat.roughness = 0.35; mat.albedo = vec3(0.95); }
    if (kind == 5) { mat.albedo = vec3(0.1, 0.3, 0.5); }
    if (kind == 6) { mat.albedo = vec3(0.0); mat.emission = vec3(3.0, 1.6, 0.6); }
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.3, 0.32, 0.36) * (0.6 + 0.4 * direction.y); }',
    lights: [
        panel({center: [-3.4, 3.4, 4], toward: [0, 0, 0], width: 2, height: 2, rounded: 0.2, feather: 0.1, radiance: [16, 15, 13]}),
        {type: 'sphere', position: [1.2, 0.8, 0.75], radius: 0.12, visible: true, radiance: [50, 32, 16]},
        {type: 'tube', from: [-2.4, -1.5, 0.6], to: [0.4, -1.3, 0.6], radius: 0.04, visible: true, radiance: [20, 34, 50]},
    ],
    camera: camera([1.6, 1.0, 8], [0, 0, 0], 44),
};
const straight = {...wall, camera: camera([0, 0, 8], [0, 0, 0], 44, {orthoScale: 4.6})};

// 5. A shape that only exists as stored numbers, in stone, glass and wax, under a sky that is a picture.
const statueCode = `const size = 96, data = new Float32Array(size ** 3);
const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
for (let i = 0; i < data.length; i++) {
    const [x, y, z] = [i % size, Math.floor(i / size) % size, Math.floor(i / size ** 2)].map(cell => ((cell + 0.5) / size * 2 - 1) * 1.1);
    // A bust: shoulders, neck, head and nose, with a chip out of it, and shallow waves for hair.
    let d = Math.hypot(x / 1.25, y + 0.95, z / 0.9) - 0.58;
    d = blend(d, Math.max(Math.hypot(x, z + 0.02) - 0.2, Math.abs(y + 0.25) - 0.4), 0.2);
    const head = Math.hypot(x / 0.82, (y - 0.42) / 1.08, z / 0.95) - 0.44;
    d = blend(d, head + 0.02 * Math.sin(22 * Math.atan2(x, -z)) * Math.max(0, Math.min(1, (y - 0.4 - 0.6 * z) * 4)), 0.1);
    d = blend(d, Math.hypot(x, y - 0.38, z - 0.44) - 0.06, 0.12);
    d = Math.max(d, 0.25 - Math.hypot(x - 0.5, y - 0.85, z - 0.2), -1.02 - y);
    data[i] = d;
}
const statue = {data, width: size, height: size, depth: size, format: 'r16f'};`;
const skyCode = `const width = 256, height = 128, data = new Float32Array(width * height * 4);
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const turn = (x + 0.5) / width * 2 * Math.PI, up = ((y + 0.5) / height - 0.5) * Math.PI;
    const [a, b, c] = [Math.cos(up) * Math.sin(turn), Math.sin(up), Math.cos(up) * Math.cos(turn)];
    const cloud = Math.max(0, Math.sin(3 * turn + 2 * Math.sin(5 * up)) * Math.cos(4 * up) - 0.3), high = Math.max(b, 0) ** 0.5;
    const sun = [-0.55, 0.52, 0.65], toward = (a * sun[0] + b * sun[1] + c * sun[2]) / Math.hypot(...sun), disc = 1800 * Math.exp(-1500 * (1 - toward));
    [0.75 - 0.5 * high + cloud * 0.5, 0.7 - 0.3 * high + cloud * 0.45, 0.68 + 0.05 * high + cloud * 0.4].forEach((value, channel) => {
        data[(y * width + x) * 4 + channel] = (b < 0 ? 0.25 : value) + disc * [1, 0.86, 0.66][channel];
    });
    data[(y * width + x) * 4 + 3] = 1;
}
const sky = {data, width, height, format: 'rgba16f', wrap: 'repeat'};`;
const relic = {
    map: `
float statue(vec3 p) {
    p.y -= 1.32;
    float outside = length(max(abs(p) - 1.05, 0.0));
    if (outside > 0.0) return outside + 0.05;
    return texture(stored, p / 2.2 + 0.5).r * 0.85;
}
SDF map(vec3 p) {
    SDF scene = SDF(p.y, vec3(0.0));
    float cell = clamp(round(p.x / 2.3), -1.0, 1.0);
    vec3 q = p - vec3(cell * 2.3, 0.0, 0.0);
    scene = opUnion(scene, SDF(sdBox(q - vec3(0.0, 0.13, 0.0), vec3(0.85, 0.12, 0.7)) - 0.01, vec3(1.0)));
    q.xz = rotate(q.xz, -0.5 - 0.25 * cell);
    float shape = min(statue(q), max(1.15 - abs(p.x - cell * 2.3), 0.0) + 0.1);
    return opUnion(scene, SDF(shape, vec3(2.0, cell + 1.0, 0.0)));
}`,
    surfaceNormal: 'vec3 surfaceNormal(vec3 point) { return point.y > 0.27 ? measureNormal(point, 0.02) : vec3(0.0); }',
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    if (hit.matID.x < 0.5) { mat.albedo = vec3(0.45, 0.4, 0.34); mat.roughness = 0.9; return mat; }
    if (hit.matID.x < 1.5) { mat.albedo = vec3(0.14); mat.ior = 1.5; mat.roughness = 0.12; return mat; }
    int kind = int(hit.matID.y + 0.5);
    if (kind == 0) { mat.albedo = vec3(0.72, 0.68, 0.6) * (0.85 + 0.15 * snoise(hit.point * 6.0)); mat.ior = 1.5; mat.roughness = 0.5; }
    if (kind == 1) { mat.transmission = 1.0; mat.ior = 1.5; mat.roughness = 0.0; mat.albedo = vec3(0.4, 0.8, 0.7); mat.absorptionCoefficient = 0.7; }
    if (kind == 2) { mat.subsurface = 1.0; mat.subsurfaceColor = vec3(0.95, 0.75, 0.5); mat.subsurfaceRadius = vec3(0.2, 0.1, 0.05); mat.ior = 1.44; mat.roughness = 0.35; }
    return mat;
}`,
    environment: `
vec3 environment(vec3 direction) {
    return texture(sky, vec2(atan(direction.x, direction.z) / TAU, asin(clamp(direction.y, -1.0, 1.0)) / PI + 0.5)).rgb;
}`,
    camera: camera([0.4, 1.9, 7.9], [0, 1.15, 0], 39),
};
const withData = scene => typeof window === 'undefined' ? scene : {...scene, textures: {stored: run(statueCode, 'statue'), sky: run(skyCode, 'sky')}};

// 6. Long distances, step limits and fog that lies in the valleys.
const land = {
    map: `
float height(vec2 p) {
    float far = length(p), h = 0.0, size = 110.0, tall = 38.0;
    for (int i = 0; i < 5; i++) {
        h += tall * snoise(vec3(p / size, float(i) * 7.3));
        p = rotate(p, 0.6);
        size *= 0.42; tall *= 0.36;
    }
    // Low where the camera stands, and higher toward the horizon.
    return h * smoothstep(5.0, 160.0, far) + 0.03 * max(far - 150.0, 0.0) - 1.0;
}
SDF map(vec3 p) {
    // High above the hills there is nothing to measure.
    float above = p.y - 110.0;
    if (above > 20.0) return SDF(above, vec3(0.0));
    SDF scene = SDF((p.y - height(p.xz)) * 0.55, vec3(0.0));
    // A line of pillars that goes on to the horizon.
    float n = clamp(round(p.z / -40.0), 0.0, 40.0);
    vec3 q = p - vec3(6.0 + 3.0 * n, 0.0, -40.0 * n);
    float ground = 0.03 * max(40.0 * n - 150.0, 0.0);
    scene = opUnion(scene, SDF(sdBox(q - vec3(0.0, ground, 0.0), vec3(1.6, 14.0, 1.6)) - 0.1, vec3(1.0)));
    return opUnion(scene, SDF(sdSphere(p - vec3(-9.0, 3.4, -32.0), 4.4), vec3(2.0)));
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    mat.roughness = 0.95;
    if (hit.matID.x < 0.5) mat.albedo = mix(vec3(0.2, 0.17, 0.12), vec3(0.3, 0.33, 0.18), smoothstep(0.75, 0.95, hit.normal.y));
    else if (hit.matID.x < 1.5) mat.albedo = vec3(0.62, 0.57, 0.5);
    else { mat.metallic = 1.0; mat.albedo = vec3(0.9, 0.88, 0.85); mat.roughness = 0.05; }
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return mix(vec3(0.95, 0.72, 0.52), vec3(0.2, 0.34, 0.6), pow(max(direction.y, 0.0), 0.45)); }',
    fog: {density: 0.012, falloff: 0.12, ground: 0, forward: 0.5, maxScatters: 4, color: [0.97, 0.98, 1]},
    lights: [{type: 'sun', direction: [-0.75, 0.24, -0.6], angle: 2, radiance: [2600, 1900, 1150]}],
    camera: camera([-2, 5.5, 24], [3, 6.5, -60], 30),
};
const landOptions = {marchLimits: {maxDistance: 3000, maxSteps: 4096}};

// 7. Many lamps at once, and lamps that touch things.
const lampAt = i => {
    const [column, line] = [i % 6, Math.floor(i / 6)], x = -3.5 + 1.4 * column, y = 2.55 - 1.7 * line;
    const color = [[34, 12, 9], [10, 22, 34], [30, 24, 12], [14, 30, 16], [26, 12, 32], [28, 28, 28]][(column + line) % 6];
    const z = [0.35, 0.0, 0.12, 0.6][line], visible = i % 5 !== 4;
    if (column === 0) return [{type: 'sphere', position: [x, y, z], radius: 0.2, feather: [0, 0.3, 0.7, 1][line], visible, radiance: color}];
    if (column === 1) return [{type: 'tube', from: [x - 0.35, y - 0.2, z], to: [x + 0.35, y + 0.2, z], radius: 0.07, rounded: line / 3, spread: [180, 120, 60, 20][line], feather: line === 2 ? 0.5 : 0, visible, radiance: color}];
    if (column === 2) return [{type: 'rect', center: [x, y, z + 0.02], u: [0.35, 0, 0], v: [0, 0.25, 0], rounded: line / 3, feather: [0, 0.2, 0, 1][line], spread: [180, 180, 90, 30][line], visible, radiance: color.map(value => value / 2)}];
    if (column === 3) return [{type: 'spot', position: [x, y, z + 0.1], radius: 0.1, direction: [0.3 - 0.2 * line, -0.8, -0.4], angle: [30, 60, 120, 300][line], feather: line / 3, visible, radiance: color.map(value => value * 4)}];
    // Pairs that overlap: two soft balls, then a panel through a tube.
    if (column === 4) return [{type: 'sphere', position: [x - 0.1, y, z + 0.1], radius: 0.2, feather: 0.8, visible: true, radiance: color}, {type: 'sphere', position: [x + 0.12, y, z + 0.15], radius: 0.18, feather: 0.5, visible: true, radiance: [color[2], color[0], color[1]]}];
    return [{type: 'tube', from: [x, y - 0.4, z], to: [x, y + 0.4, z], radius: 0.06, visible: true, radiance: color}, {type: 'rect', center: [x, y, z + 0.01], u: [0.3, 0, 0], v: [0, 0.3, 0], feather: line % 2 ? 0.4 : 0, visible: true, radiance: color.map(value => value / 4)}];
};
const lampWall = {
    map: `
SDF map(vec3 p) {
    // Four rows: plaster, satin, brushed steel and glossy paint, with a ledge below each.
    float line = clamp(floor((3.4 - p.y) / 1.7), 0.0, 3.0);
    SDF scene = SDF(p.z, vec3(0.0, line, 0.0));
    vec3 q = vec3(max(abs(p.x) - 4.4, 0.0), p.y - (1.78 - 1.7 * clamp(round((1.78 - p.y) / 1.7), 0.0, 3.0)), p.z - 0.3);
    scene = opUnion(scene, SDF(sdBox(q, vec3(0.05, 0.04, 0.3)) - 0.01, vec3(1.0)));
    q = p - vec3(-2.8 + 1.4 * clamp(round((p.x + 2.8) / 1.4), 0.0, 4.0), 1.99 - 1.7 * clamp(round((1.99 - p.y) / 1.7), 0.0, 3.0), 0.38);
    return opUnion(scene, SDF(sdSphere(q, 0.16), vec3(2.0, line, 0.0)));
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    mat.albedo = vec3(0.7, 0.67, 0.62); mat.roughness = 0.9;
    if (hit.matID.x < 0.5) {
        if (hit.matID.y > 0.5) { mat.albedo = vec3(0.1, 0.06, 0.2); mat.sheen = 1.0; mat.sheenColor = vec3(0.7, 0.6, 1.0); mat.sheenRoughness = 0.4; }
        if (hit.matID.y > 1.5) { mat.sheen = 0.0; mat.metallic = 1.0; mat.albedo = vec3(0.6); mat.roughness = 0.35; mat.anisotropy = 0.8; mat.tangent = vec3(1.0, 0.0, 0.0); }
        if (hit.matID.y > 2.5) { mat.metallic = 0.0; mat.anisotropy = 0.0; mat.albedo = vec3(0.04, 0.12, 0.1); mat.ior = 1.5; mat.roughness = 0.15; }
    }
    if (hit.matID.x > 1.5) {
        int kind = int(hit.matID.y + 0.5);
        mat.ior = 1.5; mat.roughness = 0.1;
        if (kind == 0) { mat.metallic = 1.0; mat.albedo = vec3(0.95); }
        if (kind == 1) { mat.transmission = 1.0; mat.roughness = 0.0; mat.albedo = vec3(0.98); }
        if (kind == 2) { mat.subsurface = 1.0; mat.subsurfaceColor = vec3(0.95, 0.8, 0.6); mat.subsurfaceRadius = vec3(0.08, 0.04, 0.02); }
        if (kind == 3) { mat.transmission = 1.0; mat.roughness = 0.4; mat.albedo = vec3(0.9, 0.95, 1.0); }
    }
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.03); }',
    lights: Array.from({length: 24}, (_, i) => lampAt(i)).flat(),
    camera: camera([0.6, 0.2, 12.5], [0, 0, 0], 40),
};

// 8. Settings at their ends. The whole tray can be built at another size, and must look the same.
const extremes = size => {
    const s = value => (value * size).toExponential(6), at = values => values.map(value => value * size);
    return {
        map: `
SDF map(vec3 world) {
    vec3 p = world / SIZE;
    SDF scene = SDF(p.y, vec3(0.0));
    vec2 cell = vec2(clamp(round(p.x / 1.1), -3.0, 3.0), clamp(round(p.z / 1.1), -1.0, 1.0));
    vec3 q = p - vec3(cell.x * 1.1, 0.42, cell.y * 1.1);
    float kind = cell.x + 3.0 + 7.0 * (cell.y + 1.0), shape;
    if (cell.y < -0.5) shape = sdSphere(q, 0.4);
    // Thin shells and sheets, and boxes with perfectly sharp edges.
    else if (cell.y < 0.5) {
        if (cell.x < -1.5) shape = abs(length(q) - 0.4) - (cell.x < -2.5 ? 0.002 : 0.01);
        else if (cell.x < 0.5) { q.xz = rotate(q.xz, 0.7); shape = sdBox(q, vec3(0.36, 0.4, cell.x < -0.5 ? 0.002 : 0.02)); }
        else { q.xz = rotate(q.xz, 0.7); shape = sdBox(q, vec3(0.3, 0.4, 0.3)); }
    }
    else shape = sdSphere(q, 0.4);
    float edge = max(0.55 - max(abs(q.x), abs(q.z)), 0.0) + 0.14;
    scene = opUnion(scene, SDF(min(shape, edge), vec3(1.0, kind, 0.0)));
    scene.dist *= SIZE;
    return scene;
}`,
        surfaceMaterial: `
const float SIZE = ${s(1)};
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    if (hit.matID.x < 0.5) {
        vec2 tile = floor(hit.point.xz / SIZE * 2.0);
        mat.albedo = vec3(mod(tile.x + tile.y, 2.0) < 0.5 ? 0.6 : 0.25); mat.roughness = 1.0;
        return mat;
    }
    int kind = int(hit.matID.y + 0.5);
    mat.ior = 1.5; mat.roughness = 0.0;
    if (kind == 0) { mat.metallic = 1.0; mat.albedo = vec3(1.0); }                                     // a perfect mirror
    if (kind == 1) { mat.metallic = 1.0; mat.albedo = vec3(1.0); mat.roughness = 1.0; }
    if (kind == 2) { mat.metallic = 1.0; mat.albedo = vec3(0.0); mat.roughness = 0.3; }
    if (kind == 3) { mat.albedo = vec3(1.0); mat.ior = 1.0; mat.roughness = 1.0; }                     // pure white
    if (kind == 4) { mat.albedo = vec3(0.0); mat.ior = 1.0; mat.roughness = 1.0; }                     // pure black
    if (kind == 5) { mat.albedo = vec3(0.5); mat.roughness = 1.0; mat.sheen = 1.0; mat.sheenRoughness = 1.0; mat.clearcoat = 1.0; mat.clearcoatRoughness = 1.0; }
    if (kind == 6) { mat.metallic = 1.0; mat.albedo = vec3(0.9); mat.roughness = 0.4; mat.anisotropy = 1.0; }
    if (kind == 7 || kind == 8) { mat.transmission = 1.0; mat.albedo = vec3(1.0); }                    // bubbles
    if (kind == 9 || kind == 10) { mat.transmission = 1.0; mat.albedo = vec3(0.9, 0.95, 1.0); }        // sheets
    if (kind == 11) { mat.transmission = 1.0; mat.albedo = vec3(1.0); }
    if (kind == 12) { mat.transmission = 1.0; mat.albedo = vec3(1.0); mat.roughness = 1.0; }
    if (kind == 13) { mat.subsurface = 1.0; mat.subsurfaceColor = vec3(0.99); mat.subsurfaceRadius = vec3(0.3) * SIZE; mat.roughness = 0.5; }
    if (kind == 14) { mat.transmission = 1.0; mat.albedo = vec3(1.0); mat.ior = 1.001; }               // almost air
    if (kind == 15) { mat.transmission = 1.0; mat.albedo = vec3(1.0); mat.ior = 4.0; }
    if (kind == 16) { mat.transmission = 1.0; mat.albedo = vec3(1.0); mat.ior = 1.5; mat.dispersion = 2.0; }
    if (kind == 17) { mat.transmission = 1.0; mat.albedo = vec3(1.0); mat.ior = 1.4; mat.cloudiness = 60.0 / SIZE; }
    if (kind == 18) { mat.transmission = 1.0; mat.albedo = vec3(0.0); mat.absorptionCoefficient = 20.0 / SIZE; }
    if (kind == 19) { mat.transmission = 0.5; mat.metallic = 0.5; mat.albedo = vec3(0.9, 0.6, 0.3); mat.roughness = 0.2; mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.0; }
    if (kind == 20) { mat.subsurface = 0.5; mat.subsurfaceColor = vec3(0.9, 0.3, 0.2); mat.subsurfaceRadius = vec3(0.001) * SIZE; mat.roughness = 0.0; }
    return mat;
}`,
        environment: 'vec3 environment(vec3 direction) { return mix(vec3(0.5, 0.48, 0.45), vec3(0.25, 0.35, 0.55), smoothstep(-0.1, 0.8, direction.y)); }',
        lights: [
            panel({center: at([-4, 5, 3.5]), toward: at([0, 0.3, 0]), width: 2.4 * size, height: 2.4 * size, radiance: [16, 15, 13.5]}),
            {type: 'sphere', position: at([3.4, 2.6, 1.6]), radius: 0.12 * size, radiance: [120, 130, 150]},
        ],
        camera: camera(at([0, 4.4, 6.9]), at([0, 0.1, 0.35]), 34),
    };
};

// 9. Everything at once, in the shape of a print. Part 3 renders it at A2.
const PORTRAIT = {width: 1000, height: 1414};
const poster = {
    map: `${HASH}
const float CELL = 0.9;
float shelf(vec3 p) { return sdBox(p - vec3(0.0, -0.06, 0.9), vec3(2.6, 0.05, 0.9)) - 0.01; }
SDF map(vec3 p) {
    // Behind: a wall of cells at different depths, cut where they meet.
    vec2 cell = floor(p.xy / CELL);
    float deep = 0.5 * hash(cell);
    SDF scene = SDF(p.z + 0.3 + deep, vec3(0.0, floor(hash(cell + 5.0) * 4.0), 0.0));
    vec3 q = vec3(p.xy - (cell + 0.5) * CELL, p.z + 0.3 + deep);
    if (hash(cell + 9.0) > 0.6) scene = opUnion(scene, SDF(sdSphere(q, 0.3), vec3(1.0, floor(hash(cell + 5.0) * 4.0), 0.0)));
    // In front: two shelves with things on them.
    float upper = step(1.3, p.y);
    q = p - vec3(0.0, upper * 2.7 - 0.05, 0.0);
    scene = opUnion(scene, SDF(min(shelf(q), abs(p.y - 1.3) + 0.2), vec3(2.0)));
    float n = clamp(round(p.x / 1.15), -1.0, 1.0);
    q -= vec3(n * 1.15, 0.0, 1.0);
    float id = n + 1.0 + 3.0 * upper, shape;
    if (id < 0.5) shape = max(sdCappedCylinder(q - vec3(0.0, 0.55, 0.0), 0.55, 0.28) - 0.03, -sdSphere(q - vec3(0.0, 1.28, 0.0), 0.28));
    else if (id < 1.5) shape = sdSphere(q - vec3(0.0, 0.42, 0.0), 0.42);
    else if (id < 2.5) { q.xz = rotate(q.xz, 0.5); shape = sdBox(q - vec3(0.0, 0.34, 0.0), vec3(0.28, 0.3, 0.28)) - 0.04; }
    else if (id < 3.5) { q.y -= 0.46; float outside = length(max(abs(q) - 0.48, 0.0)); shape = outside > 0.0 ? outside + 0.05 : texture(stored, q / 1.0 + 0.5).r * 0.42; }
    else if (id < 4.5) { q.y -= 0.45; shape = max(abs(length(q) - 0.44) - 0.015, q.y - 0.12); }
    else shape = sdSphere(q - vec3(0.0, 0.38, 0.0), 0.38);
    float edge = max(0.575 - abs(p.x - n * 1.15), 0.0) + 0.1;
    return opUnion(scene, SDF(min(shape, min(edge, abs(p.y - 1.3) + 0.2)), vec3(3.0, id, 0.0)));
}`,
    nextCutFace: wall.nextCutFace,
    surfaceNormal: 'vec3 surfaceNormal(vec3 point) { return point.y > 2.68 && point.x < -0.57 && point.z > 0.4 ? measureNormal(point, 0.01) : vec3(0.0); }',
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    float id = hit.matID.x;
    int kind = int(hit.matID.y + 0.5);
    mat.ior = 1.5; mat.roughness = 0.9;
    if (id < 1.5) {
        vec3 colors[4] = vec3[](vec3(0.72, 0.62, 0.5), vec3(0.55, 0.16, 0.1), vec3(0.1, 0.25, 0.3), vec3(0.75, 0.5, 0.15));
        mat.albedo = colors[kind] * (0.75 + 0.5 * texture(sky, hit.point.xy * 0.4).r);
        if (id > 0.5) { mat.roughness = 0.2; if (kind == 1) mat.metallic = 1.0; if (kind == 2) { mat.transmission = 1.0; mat.roughness = 0.3; } }
        return mat;
    }
    if (id < 2.5) { mat.albedo = vec3(0.03); mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.03; return mat; }
    if (kind == 0) { mat.subsurface = 1.0; mat.subsurfaceColor = vec3(0.95, 0.8, 0.6); mat.subsurfaceRadius = vec3(0.16, 0.08, 0.04); mat.roughness = 0.35; }
    if (kind == 1) { mat.transmission = 1.0; mat.roughness = 0.0; mat.ior = 1.6; mat.dispersion = 0.6; mat.albedo = vec3(0.98); }
    if (kind == 2) { mat.albedo = vec3(0.12, 0.03, 0.1); mat.sheen = 1.0; mat.sheenColor = vec3(0.9, 0.5, 0.8); mat.sheenRoughness = 0.4; }
    if (kind == 3) { mat.albedo = vec3(0.75, 0.7, 0.6); mat.roughness = 0.35; mat.specularTint = vec3(1.0, 0.8, 0.5); }
    if (kind == 4) { mat.metallic = 1.0; mat.albedo = vec3(0.6); mat.roughness = 0.35; mat.anisotropy = 0.8; }
    if (kind == 5) { mat.transmission = 1.0; mat.roughness = 0.05; mat.ior = 1.4; mat.cloudiness = 6.0; mat.albedo = vec3(0.9, 0.95, 1.0); }
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.16, 0.17, 0.2) * (0.6 + 0.4 * direction.y); }',
    fog: {density: 0.03, falloff: 0.2, forward: 0.4},
    lights: [
        panel({center: [-3.6, 5.2, 4.2], toward: [0, 1.6, 0.5], width: 2, height: 2, rounded: 0.3, feather: 0.2, radiance: [22, 20.5, 18]}),
        {type: 'tube', from: [-1.9, 2.42, 0.25], to: [1.9, 2.42, 0.25], radius: 0.04, rounded: 1, visible: true, radiance: [44, 18, 10]},
        {type: 'sphere', position: [1.9, 4.0, 0.9], radius: 0.13, visible: true, feather: 0.3, radiance: [40, 60, 90]},
        {type: 'spot', position: [2.4, 5.4, 3.2], radius: 0.1, direction: [-0.45, -0.85, -0.45], angle: 36, feather: 0.4, radiance: [320, 290, 230]},
    ],
    aovs: {wall: 'float wall(Hit hit) { return hit.matID.x < 1.5 ? 1.0 : 0.0; }', place: 'vec3 place(Hit hit) { return hit.point; }'},
    camera: camera([0.35, 2.1, 10], [0, 1.95, 0.8], 46, {fStop: 2.8, sceneUnit: 0.12}),
};
// Darker toward the corners, and slightly shifted colors, which reads pixels from the tiles next door.
// Rough plastics, and matte paint under rough clear coats. Roughness rises from left to right.
const plastic = {
    map: `
SDF map(vec3 p) {
    vec3 cell = vec3(clamp(round(p.x), -2.0, 2.0), 0.5, clamp(round((p.z + 0.6) / 1.2), 0.0, 1.0));
    float d = length(p - vec3(cell.x, 0.46, cell.z * 1.2 - 0.6)) - 0.46;
    return opUnion(SDF(p.y, vec3(0.0)), SDF(d, vec3(1.0, cell.x, cell.z)));
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    float rough = 0.6 + 0.2 * hit.matID.y;
    if (hit.matID.x < 0.5) { mat.albedo = vec3(0.6); mat.roughness = 1.0; }
    else if (hit.matID.z < 0.5) { mat.albedo = vec3(0.75, 0.2, 0.08); mat.ior = 1.5; mat.roughness = rough; }
    else { mat.albedo = vec3(0.1, 0.3, 0.6); mat.roughness = 1.0; mat.clearcoat = 1.0; mat.clearcoatRoughness = rough; }
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.5, 0.55, 0.62) * (0.6 + 0.4 * direction.y); }',
    lights: [panel({center: [-2.5, 3.5, 2.5], toward: [0, 0.4, 0], width: 1.6, height: 1.6, radiance: [16, 15, 14]})],
    camera: camera([0, 3.2, 6.5], [0, 0.3, 0], 42),
};

const dark = `
layout(location = 0) out vec4 out_rgba;
void main() {
    ivec2 size = textureSize(uTexture, 0), at = ivec2(gl_FragCoord.xy);
    vec2 place = gl_FragCoord.xy / vec2(size) - 0.5;
    int shift = int(round(place.x * 4.0));
    vec4 color = texelFetch(uTexture, at, 0);
    color.r = texelFetch(uTexture, clamp(at + ivec2(shift, 0), ivec2(0), size - 1), 0).r;
    out_rgba = vec4(color.rgb * (1.0 - 0.35 * dot(place, place)), color.a);
}`;

const away = 8;
/** Every picture of the second part, by name: {scene, width, height, options?}. */
// `bounds` is for the check of that setting, and leaves the picture as it is. The others have walls or hills that go on.
const high = y => ({bounds: {max: [Infinity, y, Infinity]}}), front = z => ({bounds: {max: [Infinity, Infinity, z]}});
export const images = {
    market: {scene: market, ...FRAME},
    plastic: {scene: plastic, ...FRAME, ...high(0.95)},
    still: {scene: still, ...FRAME, ...high(1.9)},
    gems: {scene: gems, ...FRAME, ...high(1.4)},
    wall: {scene: wall, ...FRAME, ...front(0.75)},
    'wall-reach-8': {scene: wall, ...FRAME, ...front(0.75), options: {marchLimits: {cutFaceReach: 8}}},
    'wall-ortho': {scene: straight, ...FRAME, ...front(0.75)},
    'wall-left': {scene: wall, ...FRAME, ...front(0.75), options: {printView: {offset: -0.3, distance: away}}},
    'wall-right': {scene: wall, ...FRAME, ...front(0.75), options: {printView: {offset: 0.3, distance: away}}},
    relic: {scene: withData(relic), ...FRAME, ...high(2.45)},
    land: {scene: land, ...FRAME, options: landOptions},
    lamps: {scene: lampWall, ...FRAME, ...front(0.65)},
    extremes: {scene: extremes(1), ...FRAME, ...high(0.85)},
    'extremes-large': {scene: extremes(10), ...FRAME, ...high(8.5), options: {marchLimits: {maxDistance: 1280}}},
    poster: {scene: withData(poster), ...PORTRAIT, ...front(1.9), options: {presentation: {postShader: dark}}},
};
export const print = {...images.poster, width: 4961, height: 7016};
