// The lighting setups. The gallery page shows this code, and the pictures are rendered from it.
import {backdrop, ball, ballShape} from './ball.js';
import {run} from './tools.js';

// Light grey with a chrome core, so one picture shows both the shading and the reflections of a setup.
const grey = `Material grey(Hit hit) {
    Material mat = newMaterial();
    mat.albedo = vec3(0.62, 0.61, 0.59);
    mat.ior = 1.45;
    mat.roughness = 0.4;
    if (length(hit.point - vec3(0.05, 1.81, 0.13)) < 0.364) {
        mat.metallic = 1.0;
        mat.albedo = vec3(0.9);
        mat.roughness = 0.03;
    }
    return mat;
}`;

const place = floor => `${ballShape}${backdrop}
SDF map(vec3 p) {
    return opUnion(SDF(${floor}, vec3(0.0)), SDF(shaderBall(p), vec3(1.0)));
}`;
const studio = {map: place('backdrop(p)')}, white = {...studio, floor: '0.85, 0.85, 0.85'}, outdoors = {map: place('p.y')};

const sky = lines => `const environment = \`
vec3 environment(vec3 direction) {
${lines.trim().split('\n').map(line => '    ' + line).join('\n')}
}\`;`;

// [group, [file name, title, what the picture shows, code, and the place, if it isn't the grey studio]]
const groups = [
    ['Studio', [
        ['three-softboxes', 'Three softboxes', 'soft light from the left, with a bright edge on the right', `const lights = [
    // Key light: large, high on the left.
    {
        type: 'rect',
        position: [-4.2, 4.6, 3.4], lookAt: [0, 1.2, 0],
        width: 3.2, height: 3.2,
        rounded: 0.15, feather: 0.15,
        emission: [11, 10.6, 10],
    },
    // Rim light: tall and narrow, behind on the right.
    {
        type: 'rect',
        position: [4.6, 2.6, -0.6], lookAt: [0, 1.4, 0],
        width: 0.9, height: 3.6,
        rounded: 0.3, feather: 0.2,
        emission: [13, 13.5, 14.5],
    },
    // Fill light: dim, overhead.
    {
        type: 'rect',
        position: [0.6, 6.2, -1], lookAt: [0, 0.5, -0.6],
        width: 4, height: 1.6,
        rounded: 0.3, feather: 0.3,
        emission: [5, 5.1, 5.4],
    },
];

${sky('return vec3(0.42, 0.44, 0.47) * (0.55 + 0.6 * max(direction.y, 0.0));')}`],
        ['single-softbox', 'Single softbox', 'light from the left only, with dark shadows on the right', `const lights = [
    {
        type: 'rect',
        position: [-3.8, 3.4, 1.8], lookAt: [0, 1.2, 0],
        width: 2.4, height: 2.4,
        feather: 0.15,
        emission: [22, 21, 19.5],
    },
];

${sky('return vec3(0.02);')}`],
        ['overhead-softbox', 'Overhead softbox', 'light from directly above', `const lights = [
    {
        type: 'rect',
        position: [0, 5.2, 0.2], lookAt: [0, 0, 0.2],
        width: 3.4, height: 3.4,
        feather: 0.2,
        emission: [7, 7, 7],
    },
];

${sky('return vec3(0.05);')}`],
        ['high-key', 'High key', 'bright, even light with almost no shadows, on a white background', `// For scenes with a white background.
const lights = [
    // Two large rect lights in front, left and right.
    {
        type: 'rect',
        position: [-4.5, 3.5, 4.5], lookAt: [0, 1.2, 0],
        width: 4, height: 4,
        feather: 0.3,
        emission: [9, 9, 9],
    },
    {
        type: 'rect',
        position: [4.5, 3.5, 4.5], lookAt: [0, 1.2, 0],
        width: 4, height: 4,
        feather: 0.3,
        emission: [4, 4, 4],
    },
];

${sky('return vec3(1.5);')}`, white],
    ]],
    ['Low key', [
        ['rim-lights', 'Rim lights', 'a bright line along both edges and a dark front', `const lights = [
    {
        type: 'rect',
        position: [-3.4, 2, -2.4], lookAt: [0, 1.3, 0],
        width: 0.7, height: 3.6,
        spread: 60,   // keeps the light off the backdrop
        emission: [9, 9, 9.4],
    },
    {
        type: 'rect',
        position: [3.4, 2, -2.4], lookAt: [0, 1.3, 0],
        width: 0.7, height: 3.6,
        spread: 60,
        emission: [9, 9, 9.4],
    },
];

${sky('return vec3(0.012);')}`],
        ['spotlight', 'Spotlight', 'a round beam from above in a dark room', `const lights = [{
    type: 'spot',
    position: [-1.6, 7, 3.2], radius: 0.12,
    lookAt: [0, 1, 0],
    spread: 24, feather: 0.25,
    emission: [5000, 4600, 3900],
}];

${sky('return vec3(0.01);')}`],
        ['two-colors', 'Two colors', 'orange light from the left and blue light from the right', `const lights = [
    {
        type: 'rect',
        position: [-3.6, 2.6, 1.2], lookAt: [0, 1.2, 0],
        width: 1.4, height: 3,
        emission: [34, 9, 1.6],
    },
    {
        type: 'rect',
        position: [3.6, 2.2, 0.8], lookAt: [0, 1.2, 0],
        width: 1.4, height: 3,
        emission: [1.5, 9, 34],
    },
];

${sky('return vec3(0.01);')}`],
        ['neon-tubes', 'Neon tubes', 'a pink tube on the left and a blue tube on the right', `const lights = [
    {
        type: 'tube',
        from: [-1.28, 0.35, 0.5], to: [-1.28, 2.5, 0.5],
        radius: 0.035, rounded: 1,
        emission: [30, 0.6, 9],
        visible: true,
    },
    {
        type: 'tube',
        from: [1.28, 0.35, 0.5], to: [1.28, 2.5, 0.5],
        radius: 0.035, rounded: 1,
        emission: [0.6, 8, 30],
        visible: true,
    },
];

${sky('return vec3(0.01);')}`],
    ]],
    ['Daylight', [
        ['midday-sun', 'Midday sun', 'high sun with sharp shadows, under a blue sky', `const lights = [{
    type: 'sun',
    direction: [-0.5, 0.9, 0.5],
    angle: 0.5,
    emission: [82000, 77000, 68000],
}];

${sky(`float height = sqrt(max(direction.y, 0.0));
return mix(vec3(0.55, 0.68, 0.82), vec3(0.08, 0.2, 0.5), height);`)}`, outdoors],
        ['overcast', 'Overcast sky', 'soft light from the whole sky, with only a faint shadow', `const lights = [];

${sky(`// The standard overcast sky: three times as bright overhead.
float height = max(direction.y, 0.0);
return vec3(0.46, 0.49, 0.52) * (1.0 + 2.0 * height);`)}`, outdoors],
        ['low-sun', 'Low sun', 'low, warm sun from the left with a long shadow', `const lights = [{
    type: 'sun',
    direction: [-0.9, 0.24, 0.4],
    angle: 0.5,
    emission: [90000, 46000, 17000],
}];

${sky(`float height = sqrt(max(direction.y, 0.0));
return mix(vec3(0.7, 0.42, 0.24), vec3(0.1, 0.15, 0.27), height);`)}`, outdoors],
        ['dusk', 'Dusk', 'blue light from above and an orange glow at the horizon', `const lights = [];

${sky(`float height = max(direction.y, 0.0);
vec3 sky = mix(vec3(0.5, 0.46, 0.6), vec3(0.16, 0.26, 0.55), sqrt(height));
// The glow where the sun has set, behind on the left.
float glow = 0.5 + 0.5 * dot(direction, normalize(vec3(-0.7, 0.0, -0.7)));
return sky + vec3(2.6, 0.85, 0.2) * pow(glow, 3.0) * exp(-7.0 * height);`)}`, outdoors],
    ]],
    ['Interior and night', [
        ['window', 'Window', 'light from a window with four panes on the left', `const lights = [];
for (const y of [1.5, 2.7]) for (const z of [-0.1, 1.1]) lights.push({
    type: 'rect',
    position: [-2.8, y, z], lookAt: [0, y, z],
    width: 1.04, height: 1.04,
    emission: [17, 18.5, 21],
});

${sky('return vec3(0.03, 0.028, 0.025);')}`],
        ['candle', 'Candle', 'a small, warm light close to the ball', `const lights = [{
    type: 'sphere',
    position: [1.15, 0.7, 1.1], radius: 0.04,
    emission: [900, 380, 95],
    visible: true,
}];

${sky('return vec3(0.006, 0.007, 0.01);')}`],
        ['moonlight', 'Moonlight', 'dim, blue light from behind', `const lights = [{
    type: 'sun',
    direction: [0.55, 0.7, -0.5],
    angle: 0.5,
    emission: [15000, 21000, 32000],
}];

${sky(`float height = sqrt(max(direction.y, 0.0));
return mix(vec3(0.06, 0.09, 0.16), vec3(0.015, 0.025, 0.055), height);`)}`, outdoors],
    ]],
];

export const setups = groups.map(([group, list]) => ({
    group,
    list: list.map(([name, title, alt, code, {map, floor = '0.3, 0.295, 0.285'} = studio]) => ({
        image: `setup-${name}`, title, code, alt,
        scene: ball(grey, {map, lights: run(code, 'lights'), environment: run(code, 'environment')}, floor),
    })),
}));

export const images = Object.fromEntries(setups.flatMap(({list}) => list).map(({image, alt, scene}) =>
    [image, {scene, width: 1000, height: 1000, alt: `A light grey shader ball with a chrome core: ${alt}.`}]));
