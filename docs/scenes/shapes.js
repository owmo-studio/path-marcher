// Shapes: join, cut, round, repeat and bend.
import {backdrop} from './ball.js';
import {dial, float, still} from './tools.js';

const studio = (code, colors, {helpers = '', camera} = {}) => ({
    map: `${backdrop}${helpers}
${code}
SDF map(vec3 p) {
    SDF scene = shape(p);
    return opUnion(SDF(backdrop(p), vec3(-1.0)), scene);
}`,
    getMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial();
    if (hit.matID.x < -0.5) { mat.albedo = vec3(0.56, 0.54, 0.5); mat.ior = 1.0; mat.roughness = 0.95; return mat; }
    ${colors}
    mat.ior = 1.45;
    mat.roughness = 0.4;
    return mat;
}`,
    environment: `vec3 environment(vec3 direction) { return vec3(0.5, 0.52, 0.56) * (0.55 + 0.6 * max(direction.y, 0.0)); }`,
    lights: [
        {type: 'rect', position: [-4.6, 5, 4], lookAt: [0, 0.8, 0], width: 2.4, height: 2.4, feather: 0.2, emission: [27, 25.4, 23]},
        {type: 'rect', position: [5, 2.8, 0], lookAt: [0, 1, 0], width: 1, height: 3.4, feather: 0.3, emission: [9, 9.7, 11]},
    ],
    camera: camera ?? {position: [0, 2.2, 7.4], lookAt: [0, 0.95, 0], focalLength: 54, sensorHeight: 24, fStop: 0},
});
const TWO = 'mat.albedo = mix(vec3(0.1, 0.34, 0.34), vec3(0.85, 0.3, 0.14), hit.matID.x);';
const ONE = color => `mat.albedo = vec3(${color});`;

export const shapes = {
    'shape-first': still({
        alt: 'An orange sphere and a teal block on a floor.',
        code: `SDF shape(vec3 p) {
    float ball = sdSphere(p - vec3(-0.8, 0.8, 0.0), 0.8);
    vec3 halfSize = vec3(0.6, 0.7, 0.6);
    float block = sdBox(p - vec3(1.0, 0.7, 0.0), halfSize);
    return opUnion(SDF(ball, vec3(1.0)), SDF(block, vec3(0.0)));
}`,
        scene: code => studio(code, TWO),
    }),
    'shape-blend': dial({
        setting: 'blend', values: [0.01, 0.1, 0.25, 0.5, 0.9], start: 3, alt: 'An orange sphere joined to a teal box, with',
        code: v => `SDF shape(vec3 p) {
    vec3 halfSize = vec3(0.8, 0.6, 0.6);
    float ball = sdSphere(p - vec3(-0.5, 1.2, 0.1), 0.62);
    float block = sdBox(p - vec3(0.4, 0.6, 0.0), halfSize);
    SDF sphere = SDF(ball, vec3(1.0));
    SDF box = SDF(block, vec3(0.0));
    return opUnionSmooth(sphere, box, ${float(v)});
}`,
        scene: code => studio(code, TWO),
    }),
    'shape-cut': dial({
        setting: 'hole', values: [0, 0.2, 0.35, 0.5, 0.62], start: 2, alt: 'A cube cut to a round shape with holes through it, with',
        code: v => `SDF shape(vec3 p) {
    p -= vec3(0.0, 0.95, 0.0);
    p.xz = rotate(p.xz, 0.6);
    float cube = sdBox(p, vec3(0.9));
    float d = max(cube, sdSphere(p, 1.2));     // intersection
    float axes = min(length(p.yz), length(p.xz));
    float hole = min(length(p.xy), axes) - ${float(v)};
    d = max(d, -hole);                         // subtraction
    return SDF(d, vec3(0.0));
}`,
        scene: code => studio(code, ONE('0.86, 0.62, 0.2')),
    }),
    'shape-round': dial({
        setting: 'radius', values: [0, 0.05, 0.12, 0.3, 0.6], start: 2, alt: 'A box with rounded edges, with',
        code: v => `SDF shape(vec3 p) {
    float radius = ${float(v)};
    p -= vec3(0.0, 0.8, 0.0);
    p.xz = rotate(p.xz, 0.55);
    float d = sdBox(p, vec3(1.0, 0.8, 0.7) - radius) - radius;
    return SDF(d, vec3(0.0));
}`,
        scene: code => studio(code, ONE('0.55, 0.12, 0.14')),
    }),
    'shape-repeat': dial({
        setting: 'spacing', values: [0.55, 0.7, 0.9, 1.2, 1.7], start: 2, alt: 'A grid of rounded pegs, with',
        code: v => `SDF shape(vec3 p) {
    float spacing = ${float(v)};
    vec2 cell = pMod2(p.xz, vec2(spacing));
    float wave = sin(cell.x * 1.7) * cos(cell.y * 1.3);
    float height = 0.45 + 0.3 * wave;
    p.y -= height;
    float d = sdCappedCylinder(p, height, 0.13) - 0.05;
    // Shorter steps, because only this cell's peg is measured.
    return SDF(d * 0.6, vec3(0.0));
}`,
        scene: code => ({...studio(code, `
    float mixed = 0.5 + 0.5 * sin(hit.point.x * 0.9 + hit.point.z * 0.7);
    mat.albedo = mix(vec3(0.8, 0.28, 0.14), vec3(0.88, 0.62, 0.3), mixed);`,
            {camera: {position: [2.6, 4.4, 7.2], lookAt: [0, 0.3, -0.6], focalLength: 44, sensorHeight: 24, fStop: 0}}),
            map: `${code}
SDF map(vec3 p) { return opUnion(SDF(p.y, vec3(-1.0)), shape(p)); }`}),
    }),
    'shape-twist': dial({
        setting: 'twist', values: [0, 0.4, 0.8, 1.4, 2.2], start: 2, alt: 'A tall bar twisted around itself, with',
        code: v => `SDF shape(vec3 p) {
    p.xz = rotate(p.xz, p.y * ${float(v)});
    p.y -= 1.1;
    float d = sdBox(p, vec3(0.5, 1.1, 0.5)) - 0.04;
    // Shorter steps, because the shape is deformed.
    return SDF(d * 0.6, vec3(0.0));
}`,
        scene: code => studio(code, ONE('0.14, 0.24, 0.42')),
    }),
    'shape-ripple': dial({
        setting: 'depth', values: [0, 0.05, 0.1, 0.18, 0.28], start: 2, alt: 'A sphere displaced by noise, with',
        code: v => `SDF shape(vec3 p) {
    p -= vec3(0.0, 0.98, 0.0);
    float d = sdSphere(p, 0.95) + ${float(v)} * snoise(p * 1.8);
    return SDF(d * 0.6, vec3(0.0));
}`,
        scene: code => studio(code, ONE('0.86, 0.46, 0.36')),
    }),
};
