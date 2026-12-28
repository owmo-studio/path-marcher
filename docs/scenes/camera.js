// Camera: game pieces for the lens, and a small house for the views.
import {film} from './film.js';
import {pieces} from './heroes.js';
import {dial, run, still} from './tools.js';

const lens = code => ({...pieces, camera: run(code, 'camera')});
const setting = (name, values, start, code, alt) => dial({setting: name, values, start, alt, code, scene: lens});

const steps = {
    map: `
SDF map(vec3 p) {
    SDF scene = SDF(p.y, vec3(0.0));
    // A spiral of blocks around a tower.
    for (int i = 0; i < 12; i++) {
        float turn = float(i) * TAU / 12.0;
        vec3 q = p - vec3(sin(turn) * 1.45, 0.14 * float(i + 1), cos(turn) * 1.45);
        q.xz = rotate(q.xz, -turn);
        scene = opUnion(scene, SDF(sdBox(q, vec3(0.4, 0.14 * float(i + 1), 0.4)), vec3(1.0, float(i), 0.0)));
    }
    scene = opUnion(scene, SDF(sdCappedCylinder(p - vec3(0.0, 1.9, 0.0), 1.9, 0.72), vec3(2.0)));
    return opUnion(scene, SDF(sdSphere(p - vec3(0.0, 4.25, 0.0), 0.45), vec3(3.0)));
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    mat.roughness = 0.9;
    float id = hit.matID.x;
    mat.albedo = id < 0.5 ? vec3(0.62, 0.55, 0.46) : id < 1.5 ? mix(vec3(0.72, 0.2, 0.12), vec3(0.88, 0.62, 0.24), hit.matID.y / 11.0) : vec3(0.1, 0.3, 0.32);
    if (id > 2.5) { mat.metallic = 1.0; mat.albedo = vec3(1.0, 0.71, 0.29); mat.roughness = 0.25; }
    return mat;
}`,
    environment: `vec3 environment(vec3 direction) { return mix(vec3(0.8, 0.76, 0.7), vec3(0.32, 0.48, 0.72), pow(max(direction.y, 0.0), 0.6)); }`,
    lights: [{type: 'sun', direction: [-0.7, 0.8, 0.45], angle: 2, radiance: [6300, 5700, 4800]}],
};
const view = (code, alt, shapes = steps) => still({code, alt, scene: text => ({...shapes, camera: run(text, 'camera')})});

const exposed = v => `const exposure = ${v};
// The ACES film look by Krzysztof Narkowicz
const displayTransform = \`
${film.trim().replace('vec3 x = max(hdr.rgb,', 'vec3 x = hdr.rgb * \${exposure.toFixed(2)};\n    x = max(x,')}\`;`;
const tower = {...steps, camera: {position: [5.2, 5, 6.2], lookAt: [0, 1.75, 0], focalLength: 32, sensorHeight: 24, fStop: 0}};

// A piece on the left at the back, the one in the middle, and one on the right at the front.
const focusPoints = {back: [-2, 0.6, -4], middle: [0, 0.6, 0], front: [1, 0.6, 2]};

export const camera = {
    'camera-focal': setting('focalLength', [18, 24, 35, 50, 85, 135], 3, v => `const camera = {
    position: [1.15, 1.15, 4.7], lookAt: [0, 0.6, 0],
    focalLength: ${v}, sensorHeight: 24, fStop: 0,
};`, 'Game pieces on a board, with'),
    'camera-fstop': setting('fStop', [0, 16, 8, 4, 2, 1.4], 4, v => `const camera = {
    position: [1.15, 1.15, 4.7], lookAt: [0, 0.6, 0],
    focalLength: 50, sensorHeight: 24,
    fStop: ${v}, sceneUnit: 0.05,
};`, 'Game pieces on a board, with'),
    'camera-focus': dial({
        setting: 'focus at the', values: Object.keys(focusPoints), start: 2, alt: 'The same view of game pieces on a board, with',
        code: name => `const camera = {
    position: [1.15, 1.15, 4.7], lookAt: [0, 0.6, 0],
    focusAt: [${focusPoints[name].join(', ')}],
    focalLength: 50, sensorHeight: 24,
    fStop: 1.4, sceneUnit: 0.05,
};`, scene: lens,
    }),
    'camera-aim': view(`const camera = {
    position: [1.15, 1.15, 4.7], lookAt: [1, 0.6, 2],
    focalLength: 50, sensorHeight: 24,
    fStop: 1.4, sceneUnit: 0.05,
};`, 'The camera has turned to the front piece, which is now sharp and in the middle of the picture.', pieces),
    'camera-unit': setting('sceneUnit', [1, 0.3, 0.1, 0.05, 0.02], 3, v => `const camera = {
    position: [1.15, 1.15, 4.7], lookAt: [0, 0.6, 0],
    focalLength: 50, sensorHeight: 24, fStop: 2,
    sceneUnit: ${v},
};`, 'Game pieces on a board, with'),
    'camera-perspective': view(`const camera = {
    position: [5.2, 5, 6.2], lookAt: [0, 1.75, 0],
    focalLength: 32, sensorHeight: 24, fStop: 0,
};`, 'A spiral of colored blocks around a tower, seen through a normal lens.'),
    'camera-ortho': view(`const camera = {
    position: [5.2, 5, 6.2], lookAt: [0, 1.75, 0],
    focalLength: 32, sensorHeight: 24, fStop: 0,
    orthoScale: 6.2,   // scene units from top to bottom
};`, 'The same blocks without perspective. Lines that are parallel stay parallel.'),
    'camera-default': still({
        alt: 'The blocks with the default display. Colors are flat and soft.', code: '',
        scene: () => tower, options: () => ({presentation: undefined}),
    }),
    'camera-exposure': dial({
        setting: 'exposure', values: [0.25, 0.5, 1, 2, 4], start: 2, alt: 'A spiral of colored blocks around a tower, with',
        code: exposed,
        scene: () => tower, options: code => ({presentation: {displayTransform: run(code, 'displayTransform')}}),
    }),
};
