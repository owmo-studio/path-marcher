// Light: plaster shapes in front of a wall, lit one way at a time.
import {ball} from './ball.js';
import {dial, panel, run, still} from './tools.js';

const plaster = {
    map: `
SDF map(vec3 p) {
    SDF scene = opUnion(SDF(p.y, vec3(0.0)), SDF(p.z + 2.2, vec3(0.0)));
    scene = opUnion(scene, SDF(sdSphere(p - vec3(-0.15, 0.62, 0.35), 0.62), vec3(1.0)));
    vec3 q = p - vec3(-1.55, 0.95, -0.55);
    q.xz = rotate(q.xz, 0.5);
    scene = opUnion(scene, SDF(sdBox(q, vec3(0.42, 0.95, 0.42) - 0.03) - 0.03, vec3(1.0)));
    q = p - vec3(1.35, 0.0, -0.25);
    float cone = max(dot(vec2(length(q.xz), q.y - 1.5), normalize(vec2(1.5, 0.62))), -q.y);
    return opUnion(scene, SDF(cone * 0.95, vec3(1.0)));
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    mat.albedo = hit.matID.x > 0.5 ? vec3(0.8, 0.78, 0.74) : vec3(0.52, 0.5, 0.47);
    mat.roughness = 0.9;
    return mat;
}`,
    environment: `vec3 environment(vec3 direction) { return vec3(0.03, 0.032, 0.04); }`,
    camera: {position: [0.2, 1.7, 7], lookAt: [0, 1.12, 0], focalLength: 48, sensorHeight: 24, fStop: 0},
};
const lit = code => ({...plaster, lights: run(code, 'lights')});
const type = (code, alt) => still({code, scene: lit, alt: `Plaster shapes lit by ${alt}.`});

// The same lamp drawn as a glowing shape, which bounces only find by luck.
const lamp = {
    ...plaster,
    map: plaster.map.replace('return opUnion(scene, SDF(cone', 'scene = opUnion(scene, SDF(sdSphere(p - vec3(-0.6, 2.35, 0.9), 0.09), vec3(2.0)));\n    return opUnion(scene, SDF(cone'),
    surfaceMaterial: plaster.surfaceMaterial.replace('    mat.roughness = 0.9;', '    mat.roughness = 0.9;\n    if (hit.matID.x > 1.5) mat.emission = vec3(260.0, 190.0, 120.0);'),
};

export const light = {
    'light-sphere': type(`const lights = [{
    type: 'sphere',
    position: [-1.5, 2.5, 1.2], radius: 0.15,
    radiance: [115, 98, 76],
    visible: true,
}];`, 'a small glowing ball'),
    'light-rect': type(`const lights = [{
    type: 'rect',
    center: [2.8, 1.5, 1.7],        // the middle of the panel
    u: [-0.35, 0, 0.65],            // from there to its side edge
    v: [0, 0.9, 0],                 // and to its top edge
    radiance: [17, 16.5, 15.5],
    visible: true,
}];`, 'a soft panel on the right'),
    'light-tube': type(`const lights = [{
    type: 'tube',
    from: [-2.2, 2.95, 1], to: [2.2, 2.95, 1],
    radius: 0.04, rounded: 1,
    radiance: [22, 34, 40],
    visible: true,
}];`, 'a long tube above them'),
    'light-spot': type(`const lights = [{
    type: 'spot',
    position: [-1.6, 4.2, 3.6], radius: 0.12,
    direction: [0.36, -0.86, -0.84],
    angle: 42, feather: 0.15,       // width of the beam, and its soft edge
    radiance: [900, 780, 600],
}];`, 'a spotlight'),
    'light-sun': type(`const lights = [{
    type: 'sun',
    direction: [-0.75, 0.7, 0.75],  // toward the sun
    angle: 1,
    radiance: [15000, 13400, 11200],
}];`, 'the sun from the left'),
    'light-studio': still({
        alt: 'A white shader ball in a studio, softly lit from the left with a bright edge on the right.',
        code: `const lights = [
    // The main light: large, soft, high on the left.
    panel({
        center: [-4.2, 4.6, 3.4], toward: [0, 1.2, 0],
        width: 3.2, height: 3.2, feather: 0.15, radiance: [11, 10.6, 10],
    }),
    // An edge light: tall and narrow, a little behind on the right.
    panel({
        center: [4.6, 2.6, -0.6], toward: [0, 1.4, 0],
        width: 0.9, height: 3.6, feather: 0.2, radiance: [13, 13.5, 14.5],
    }),
    // A dim one overhead, to keep the shadows open.
    panel({
        center: [0.6, 6.2, -1], toward: [0, 0.5, -0.6],
        width: 4, height: 1.6, feather: 0.3, radiance: [5, 5.1, 5.4],
    }),
];`,
        scene: code => ball(`Material plaster(Hit hit) {
    Material mat = newMaterial(hit.matID);
    mat.albedo = vec3(0.8, 0.78, 0.74);
    mat.ior = 1.45;
    mat.roughness = 0.35;
    return mat;
}`, {lights: run(code, 'lights', {panel})}),
    }),
    'light-size': dial({
        setting: 'size', values: [0.03, 0.1, 0.25, 0.5, 1], start: 1, alt: 'Plaster shapes and their shadows, lit by a ball of light with',
        code: v => `const size = ${v};
const lights = [{
    type: 'sphere',
    position: [-2.2, 3.4, 2.4], radius: size,
    // A smaller light needs to be brighter to give the same light.
    radiance: [11, 9.8, 8.2].map(c => c / size ** 2),
}];`,
        scene: lit,
    }),
    'light-angle': dial({
        setting: 'angle', values: [0.5, 3, 10, 30, 70], start: 1, alt: 'Plaster shapes in sunlight, with',
        code: v => `const angle = ${v};
const lights = [{
    type: 'sun',
    direction: [-0.75, 0.7, 0.75], angle,
    radiance: [15000, 13400, 11200].map(c => c / angle ** 2),
}];`,
        scene: lit,
    }),
    'light-feather': dial({
        setting: 'feather', values: [0, 0.2, 0.5, 0.8, 1], start: 2, alt: 'A spotlight on plaster shapes, with',
        code: v => `const lights = [{
    type: 'spot',
    position: [0, 3.2, 6.5], radius: 0.05,
    direction: [0, -0.32, -1],
    angle: 26, feather: ${v},
    radiance: [9500, 8600, 7200],
}];`,
        scene: lit,
    }),
    'light-spread': dial({
        setting: 'spread', values: [180, 120, 70, 35, 10], start: 3, alt: 'A panel shining down on plaster shapes, with',
        code: v => `const lights = [{
    type: 'rect',
    center: [0, 4.6, 0.2], u: [1.5, 0, 0], v: [0, 0, 1],
    spread: ${v},
    radiance: [4.4, 4.1, 3.7],
}];`,
        scene: lit,
    }),
    'light-glow': still({
        alt: 'A small glowing ball drawn in the scene. The picture is full of grain.',
        code: `// in getMaterial: the lamp is a shape that glows
mat.emission = vec3(260.0, 190.0, 120.0);`,
        scene: () => lamp, samples: 256, exact: true,
    }),
    'light-listed': still({
        alt: 'The same lamp as a light. The picture is clean.',
        code: `const lights = [{
    type: 'sphere',
    position: [-0.6, 2.35, 0.9], radius: 0.09,
    radiance: [260, 190, 120],
    visible: true,
}];`,
        scene: lit, samples: 256, exact: true,
    }),
};
