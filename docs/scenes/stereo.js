// Stereo camera: the game pieces for a TV, the tower for a quilt, and layers of paper for a lenticular print.
import {camera as views} from './camera.js';
import {pieces} from './heroes.js';
import {dial, run, still} from './tools.js';

// One scene unit is one inch of a 6 × 4 inch print, and the paper is at z = 0.
export const layers = {
    map: `
float opening(float angle, float away, float layer) {
    float radius = 1.62 - 0.17 * layer;
    radius += (0.11 - 0.008 * layer) * sin(angle * 5.0 + layer * 0.55) + 0.05 * sin(angle * 3.0 - layer * 0.9);
    return (radius - away) * 0.82;
}
SDF map(vec3 p) {
    SDF scene = SDF(p.z + 1.0, vec3(0.0));
    float angle = atan(p.y, p.x), away = length(p.xy * vec2(0.74, 1.0));
    for (int i = 0; i < 7; i++) {
        float layer = float(i);
        vec2 edge = max(vec2(opening(angle, away, layer), abs(p.z - 0.62 + 0.24 * layer) - 0.03) + 0.02, vec2(-1.0));
        scene = opUnion(scene, SDF(min(max(edge.x, edge.y), 0.0) + length(max(edge, 0.0)) - 0.02, vec3(1.0, layer, 0.0)));
    }
    scene = opUnion(scene, SDF(sdSphere(p - vec3(-0.12, -0.05, -0.55), 0.3), vec3(2.0, 0.0, 0.0)));
    scene = opUnion(scene, SDF(sdSphere(p - vec3(0.95, 0.42, 0.3), 0.17), vec3(2.0, 1.0, 0.0)));
    return opUnion(scene, SDF(sdSphere(p - vec3(-1.15, -0.6, 0.5), 0.13), vec3(2.0, 2.0, 0.0)));
}`,
    getMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial();
    mat.ior = 1.0;
    mat.roughness = 0.9;
    float n = hit.matID.y;
    if (hit.matID.x < 0.5) mat.albedo = vec3(0.9, 0.62, 0.25);
    else if (hit.matID.x < 1.5) mat.albedo = mix(vec3(0.02, 0.07, 0.17), mix(vec3(0.55, 0.12, 0.2), vec3(0.92, 0.5, 0.22), clamp(n / 3.0 - 1.0, 0.0, 1.0)), clamp(n / 3.0, 0.0, 1.0));
    else {
        mat.albedo = n < 0.5 ? vec3(0.85, 0.83, 0.78) : n < 1.5 ? vec3(0.8, 0.2, 0.08) : vec3(0.08, 0.42, 0.45);
        mat.roughness = 0.4;
    }
    return mat;
}`,
    environment: `vec3 environment(vec3 direction) { return mix(vec3(0.675, 0.61, 0.54), vec3(0.675, 0.765, 0.9), 0.5 + 0.5 * direction.y); }`,
    lights: [{type: 'rect', position: [-5, 6, 7], lookAt: [0, 0, 0], width: 3, height: 3, emission: [30, 27, 23]}],
    camera: {position: [0, 0, 24], lookAt: [0, 0, 0], focalLength: 144, sensorHeight: 24, fStop: 0},
};
export const tower = {...views['camera-perspective'].image.scene, camera: {position: [5.2, 5, 6.2], lookAt: [0, 2.05, 0], focalLength: 26, sensorHeight: 24, fStop: 0}};

// Stereo images only render at their full size, so docs:render can't work out the samples from a small one.
const settings = code => ({stereo: run(code, 'stereo')});
const film = {...pieces, camera: {...pieces.camera, fStop: 8}};
// Both eyes at their full width, so that the shapes aren't squeezed.
const PAIR = {width: 1600, height: 450, samples: 2048};
const pair = `layout: 'side-by-side', squeeze: false,
    width: 800, height: 450,`;

export const stereo = {
    'stereo-side-by-side': still({
        code: "const stereo = {layout: 'side-by-side'};", scene: () => pieces, options: settings, width: 1920, height: 1080, samples: 4096,
        alt: 'Two views of game pieces on a board next to each other, squeezed to half their width.',
    }),
    'stereo-quilt': still({
        code: "const stereo = {layout: 'quilt', display: 'portrait'};", scene: () => tower, width: 1680, height: 1680, samples: 2048,
        // Half the size of the real file, which looks the same on this page.
        options: code => ({stereo: {...run(code, 'stereo'), width: 1680, height: 1680}}),
        alt: 'Eight by six small views of a tower with colored blocks around it. The viewpoint moves a little to the right from each to the next.',
    }),
    'stereo-lenticular': still({
        code: `const stereo = {
    layout: 'lenticular',
    printWidth: 3, printHeight: 2, dpi: 360,   // inches
    viewingDistance: 12,
    mechanicalPitch: 50,                       // LPI
};`, scene: () => layers, options: settings, samples: 2048,
        alt: 'Layers of colored paper with wavy holes. The edges far from the paper look like combs, because neighboring columns show different views.',
    }),
    'stereo-depth': dial({
        setting: 'depthAdjustment', values: [-1, -0.5, 0, 0.5, 1], start: 2, alt: 'The left and the right view of game pieces, with', ...PAIR, scene: () => film, options: settings,
        code: v => `const stereo = {
    ${pair}
    depthAdjustment: ${v},
};`,
    }),
    'stereo-converge': dial({
        setting: 'convergeAt z', values: [-4, -2, 0, 2], start: 2, alt: 'The left and the right view of game pieces, with', ...PAIR, scene: () => film, options: settings,
        code: v => `const stereo = {
    ${pair}
    convergeAt: [0, 0.6, ${v}],
};`,
    }),
    ...Object.fromEntries(['camera', 'human'].map(optics => [`stereo-optics-${optics}`, still({
        code: `const camera = {
    position: [0.75, 0.95, 2.6], lookAt: [0, 0.6, 0],
    focalLength: 20,
};
const stereo = {
    ${pair}
    optics: '${optics}',
};`, ...PAIR, scene: code => ({...pieces, camera: run(code, 'camera')}), options: settings,
        alt: optics === 'camera' ? 'The pieces through a wide lens. The one in front is huge and those behind are tiny.' : 'The same pieces from further away. Their sizes hardly differ.',
    })])),
};
