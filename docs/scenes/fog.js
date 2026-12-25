// Fog: posts along a path for depth and height, and a street lamp for the glow.
import {dial, panel, run, still} from './tools.js';

const path = {
    map: `
SDF map(vec3 p) {
    vec2 q = vec2(abs(p.x) - 2.2, p.z - 3.0 * clamp(round(p.z / 3.0), -11.0, 1.0));
    float post = sdBox(vec3(q.x, p.y - 1.5, q.y), vec3(0.24, 1.5, 0.24) - 0.03) - 0.03;
    float cap = sdBox(vec3(q.x, p.y - 3.06, q.y), vec3(0.34, 0.07, 0.34));
    SDF scene = SDF(min(post, cap), vec3(1.0));
    scene = opUnion(scene, SDF(sdSphere(p - vec3(0.0, 1.0, -5.0), 1.0), vec3(2.0)));
    return opUnion(SDF(p.y, vec3(0.0)), scene);
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    mat.roughness = 0.95;
    mat.albedo = hit.matID.x < 0.5 ? vec3(0.34, 0.31, 0.27) : hit.matID.x < 1.5 ? vec3(0.5, 0.42, 0.34) : vec3(0.72, 0.2, 0.1);
    return mat;
}`,
    environment: `
vec3 environment(vec3 direction) {
    return mix(vec3(0.7, 0.62, 0.55), vec3(0.18, 0.32, 0.55), pow(max(direction.y, 0.0), 0.5));
}`,
    lights: [{type: 'sun', direction: [-0.8, 0.5, -0.55], angle: 3, radiance: [2900, 2350, 1700]}],
    camera: {position: [0.5, 1.7, 9.5], lookAt: [0, 1.75, -4], focalLength: 34, sensorHeight: 24, fStop: 0},
};
const misty = code => ({...path, fog: run(code, 'fog')});

const street = {
    map: `
SDF map(vec3 p) {
    SDF scene = opUnion(SDF(p.y, vec3(0.0)), SDF(sdCappedCylinder(p - vec3(0.0, 1.5, 0.0), 1.5, 0.05) - 0.01, vec3(1.0)));
    scene = opUnion(scene, SDF(sdCappedCylinder(p - vec3(0.0, 0.12, 0.0), 0.12, 0.14) - 0.02, vec3(1.0)));
    scene = opUnion(scene, SDF(sdCappedCylinder(p - vec3(0.0, 3.52, 0.0), 0.03, 0.26) - 0.01, vec3(1.0)));
    vec3 q = p - vec3(1.35, 0.45, 0.15);
    float seat = sdBox(q, vec3(0.75, 0.04, 0.24)) - 0.015;
    float back = sdBox(q - vec3(0.0, 0.36, -0.25), vec3(0.75, 0.16, 0.025)) - 0.015;
    q.x = abs(q.x) - 0.6;
    float legs = sdBox(q - vec3(0.0, -0.1, -0.02), vec3(0.03, 0.36, 0.2)) - 0.01;
    return opUnion(scene, SDF(min(seat, min(back, legs)), vec3(2.0)));
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    mat.roughness = 0.9;
    mat.albedo = hit.matID.x < 0.5 ? vec3(0.22, 0.21, 0.2) : hit.matID.x < 1.5 ? vec3(0.05) : vec3(0.32, 0.15, 0.07);
    return mat;
}`,
    environment: `vec3 environment(vec3 direction) { return vec3(0.09, 0.12, 0.2); }`,
    lights: [{type: 'sphere', position: [0, 3.26, 0], radius: 0.17, visible: true, radiance: [300, 195, 100]}],
    camera: {position: [0.4, 1.35, 9], lookAt: [0.35, 1.95, 0], focalLength: 46, sensorHeight: 24, fStop: 0},
};

const hall = {
    map: `
SDF map(vec3 p) {
    vec3 c = p - vec3(0.0, 2.0, 0.0);
    float shell = max(sdBox(c, vec3(4.3, 2.3, 4.3)), -sdBox(c, vec3(4.0, 2.0, 4.0)));
    // Three tall windows with round tops in the far wall.
    vec2 q = vec2(p.x - 2.1 * clamp(round(p.x / 2.1), -1.0, 1.0), p.y - 2.7);
    float window = length(vec2(q.x, max(q.y, 0.0))) - 0.42;
    window = max(max(window, -1.7 - q.y), p.z + 3.0);
    SDF scene = SDF(max(shell, -window), vec3(0.0));
    vec3 s = p - vec3(-0.55, 0.4, -1.3);
    scene = opUnion(scene, SDF(sdBox(s, vec3(0.38, 0.38, 0.38)) - 0.02, vec3(1.0)));
    return opUnion(scene, SDF(sdSphere(s - vec3(0.0, 0.85, 0.0), 0.45), vec3(2.0)));
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    mat.roughness = 0.95;
    mat.albedo = hit.matID.x < 0.5 ? (hit.normal.y > 0.5 ? vec3(0.16, 0.13, 0.11) : vec3(0.07, 0.065, 0.065)) : vec3(0.3, 0.25, 0.2);
    if (hit.matID.x > 1.5) { mat.metallic = 1.0; mat.albedo = vec3(0.95, 0.54, 0.4); mat.roughness = 0.35; }
    return mat;
}`,
    environment: `vec3 environment(vec3 direction) { return vec3(0.75, 0.85, 1.0) * 0.4; }`,
    camera: {position: [0.9, 1.3, 3.7], lookAt: [-0.4, 1.7, -4], focalLength: 27, sensorHeight: 24, fStop: 0},
};

// A soft, blue light inside, so the hall isn't black.
const fill = panel({center: [1.5, 3.4, 3.2], toward: [0, 1, -2], width: 3, height: 2, radiance: [2.7, 3.15, 3.9]});

export const fog = {
    'fog-density': dial({
        setting: 'density', values: [0, 0.01, 0.02, 0.05, 0.1, 0.2], start: 3, alt: 'A path between tall posts, fading into mist, with',
        code: v => `const fog = {density: ${v}, falloff: 0.25};`, scene: misty,
    }),
    'fog-falloff': dial({
        setting: 'falloff', values: [0.25, 0.5, 1, 2, 4], start: 2, alt: 'A path between tall posts in low mist, with',
        code: v => `const fog = {density: 0.3, falloff: ${v}};`, scene: misty,
    }),
    'fog-smoke': still({
        alt: 'The same path in brown smoke. The posts turn darker and warmer with distance.',
        code: `const fog = {
    density: 0.08,
    falloff: 0.25,
    color: [0.75, 0.6, 0.48],
};`, scene: misty,
    }),
    'fog-forward': dial({
        setting: 'forward', values: [-0.5, 0, 0.3, 0.6, 0.8], start: 2, alt: 'A street lamp and a bench on a misty night, with',
        // Light that scatters twice, the second time next to the lamp, leaves bright dots everywhere.
        code: v => `const fog = {
    density: 0.06,
    falloff: 0.1,
    forward: ${v},
    maxScatters: 1,
};`,
        scene: code => ({...street, fog: run(code, 'fog')}),
    }),
    'fog-beams': still({
        alt: 'Sunbeams from three tall windows slant through a dim, blue hall, across a copper ball on a block.',
        code: `const fog = {density: 0.1, falloff: 0.2, maxScatters: 1};
const lights = [{
    type: 'sun', direction: [0.4, 0.62, -0.7],
    angle: 1, radiance: [420000, 325000, 220000],
}];`,
        scene: code => ({...hall, fog: run(code, 'fog'), lights: [...run(code, 'lights'), fill]}),
        // The mist outside is bright and only found by luck, so end it soon after the windows.
        options: () => ({marchLimits: {maxDistance: 12}}),
    }),
    'fog-scatters': dial({
        setting: 'maxScatters', values: [1, 2, 4, 8, 16], start: 0, alt: 'A path between tall posts in thick mist, with',
        code: v => `const fog = {density: 0.1, falloff: 0.25, maxScatters: ${v}};`, scene: misty,
    }),
};
