// Textures: a picture on a floor, around a jar, pressed into clay and used as a mask, and a shape from stored data.
import {backdrop} from './ball.js';
import {dial, float, FRESH, material, run, SOFTEN, SPREAD, still, WIDE} from './tools.js';

// The page's build reads this file too, but only for its code. Pictures load where they are rendered.
const load = async (file, settings) => typeof window === 'undefined' ? {} :
    (await import('../../src/load-textures.ts')).loadTexture(new URL(`../assets/textures/${file}`, import.meta.url), settings);
const fans = await load('fans.png', {wrap: 'repeat', srgb: true});
const height = await load('fans-height.png', {wrap: 'repeat'});

const jar = `
float jar(vec3 p) {
    vec3 radii = vec3(0.82, 0.9, 0.82), q = p - vec3(0.0, 0.88, 0.0);
    float k = length(q / radii);
    float body = k * (k - 1.0) / length(q / (radii * radii));
    body = max(body, 0.05 - p.y);
    float r = length(p.xz);
    vec2 neck = abs(vec2(r, p.y - 1.72)) - vec2(0.36, 0.16);
    float d = opUnionSmooth(SDF(body, vec3(0.0)), SDF(min(max(neck.x, neck.y), 0.0) + length(max(neck, 0.0)) - 0.02, vec3(0.0)), 0.14).dist;
    vec3 l = (p - vec3(0.0, 1.93, 0.0)) / vec3(1.0, 0.45, 1.0);
    float lid = max((length(l) - 0.46) * 0.5, 1.93 - p.y) - 0.015;
    return min(d, min(lid, length(p - vec3(0.0, 2.2, 0.0)) - 0.085));
}`;
/** One thing in front of a plain backdrop. `turn` walks the camera, lights and backdrop around it, in radians. */
const studio = ({shape, code, rest = '', turn = 0, ...scene}) => {
    const around = ([x, y, z]) => [x * Math.cos(turn) + z * Math.sin(turn), y, z * Math.cos(turn) - x * Math.sin(turn)];
    return {
    map: `${backdrop}${shape}
SDF map(vec3 p) {
    vec3 b = p;
    ${turn ? `b.xz = vec2(dot(p.xz, vec2(${Math.cos(turn)}, ${-Math.sin(turn)})), dot(p.xz, vec2(${Math.sin(turn)}, ${Math.cos(turn)})));` : ''}
    return opUnion(SDF(backdrop(b), vec3(0.0)), SDF(shape(p), vec3(1.0)));
}`,
    getMaterial: `${code}
${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    if (hit.matID.x > 0.5) {
        Material mat = ${code.match(/Material (\w+)\(Hit hit\)/)[1]}(hit);
        ${SOFTEN}
        if (mat.metallic < 0.5) spread = true;
        return mat;
    }
    spread = true;
    Material mat = newMaterial();
    mat.albedo = vec3(0.56, 0.54, 0.5);
    mat.ior = 1.0;
    mat.roughness = 0.9;
    ${rest}
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.46, 0.48, 0.52) * (0.55 + 0.6 * max(direction.y, 0.0)); }',
    lights: [
        {type: 'rect', position: around([-4.4, 4.6, 4]), lookAt: [0, 1, 0], width: 2.8, height: 2.8, rounded: 0.15, feather: 0.2, emission: [16, 15.3, 14.2]},
        {type: 'rect', position: around([4.6, 2.8, -0.4]), lookAt: [0, 1.2, 0], width: 1, height: 3.6, rounded: 0.3, feather: 0.2, emission: [11, 11.6, 12.6]},
    ],
    camera: {position: around([0, 2.5, 7.2]), lookAt: [0, 1.08, 0], focalLength: 62, sensorHeight: 24, fStop: 0},
    ...scene,
    };
};
const AROUND = 'float angle = atan(p.x, p.z);\nvec2 place = vec2(angle / TAU * 3.0, p.y * 0.55);';
const GOLD = `float gold = smoothstep(0.5, 0.6, texture(fans, place).b);
mat.albedo = mix(vec3(0.01), vec3(0.96, 0.79, 0.34), gold);
mat.metallic = gold;
mat.roughness = mix(0.1, 0.3, gold);`;
const plainJar = `${jar}\nfloat shape(vec3 p) { return jar(p); }`;
const mappings = {
    'one side': 'vec2 place = p.xy * 0.5;\nmat.albedo = texture(fans, place).rgb;',
    around: `${AROUND}\nmat.albedo = texture(fans, place).rgb;`,
    'all sides': `vec3 side = pow(abs(hit.normal), vec3(8.0));
side /= side.x + side.y + side.z;
mat.albedo = side.x * texture(fans, p.zy * 0.5).rgb
           + side.y * texture(fans, p.xz * 0.5).rgb
           + side.z * texture(fans, p.xy * 0.5).rgb;`,
};
const relief = depth => `float shape(vec3 p) {
    float angle = atan(p.x, p.z);
    vec2 place = vec2(angle / TAU * 3.0, p.y * 0.55);
    float high = texture(fansHeight, place).r - 0.5;
    return (jar(p) - ${float(depth)} * high) * 0.6;
}`;
const SMOOTH = 'vec3 surfaceNormal(vec3 point) { return measureNormal(point, 0.004); }';

// A knot is hard to draw with a formula, but easy to measure once and store.
const knotCode = `const size = 48, data = new Float32Array(size ** 3);
const line = Array.from({length: 240}, (_, i) => {
    const t = i / 240 * 2 * Math.PI;
    return [0.26 * (Math.sin(t) + 2 * Math.sin(2 * t)),
        0.26 * (Math.cos(t) - 2 * Math.cos(2 * t)), -0.26 * Math.sin(3 * t)];
});
for (let i = 0; i < data.length; i++) {
    // The center of each cell, in a box from -1.1 to 1.1
    const [x, y, z] = [i % size, Math.floor(i / size) % size, Math.floor(i / size ** 2)]
        .map(cell => ((cell + 0.5) / size * 2 - 1) * 1.1);
    data[i] = Math.min(...line.map(([a, b, c]) => Math.hypot(x - a, y - b, z - c))) - 0.2;
}
const textures = {knot: {data, width: size, height: size, depth: size, format: 'r16f'}};`;
export const knotMap = `float shape(vec3 p) {
    p.y -= 0.98;
    // Outside the box there is no data, so step to its surface.
    float outside = length(max(abs(p) - 1.1, 0.0));
    if (outside > 0.0) return outside + 0.05;
    return texture(knot, p / 2.2 + 0.5).r * 0.9;
}`;
const knot = typeof window === 'undefined' ? {} : run(knotCode, 'textures').knot;
const knotScene = surfaceNormal => studio({
    shape: knotMap, surfaceNormal, textures: {knot},
    code: material('glazed', 'mat.albedo = vec3(0.03, 0.1, 0.3);\nmat.ior = 1.5;\nmat.roughness = 0.12;'),
});

// All four together: a stored knot, a painted jar, a jar inlaid with gold and one with a relief.
const group = {
    ...studio({shape: '', code: 'Material unused(Hit hit) { return newMaterial(); }'}),
    map: `${backdrop}${jar}
${relief(0.05).replace('shape', 'reliefJar')}
${knotMap.replace('shape', 'storedKnot')}
SDF map(vec3 p) {
    SDF scene = SDF(backdrop(p), vec3(0.0));
    vec3 q = p - vec3(-3.15, 0.0, 0.1);
    q.xz = rotate(q.xz, 0.3);
    scene = opUnion(scene, SDF(storedKnot(q), vec3(1.0)));
    scene = opUnion(scene, SDF(jar(p - vec3(-1.0, 0.0, 0.3)), vec3(2.0)));
    scene = opUnion(scene, SDF(jar(p - vec3(1.1, 0.0, -0.1)), vec3(3.0)));
    return opUnion(scene, SDF(reliefJar(p - vec3(3.15, 0.0, 0.25)), vec3(4.0)));
}`,
    // The knot's cells are much larger than the relief's, so measure it wider.
    surfaceNormal: 'vec3 surfaceNormal(vec3 point) { return measureNormal(point, point.x < -2.05 ? 0.04 : 0.004); }',
    textures: {fans, fansHeight: height, knot},
    getMaterial: `${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    Material mat = newMaterial();
    float id = hit.matID.x;
    mat.albedo = vec3(0.56, 0.54, 0.5);
    mat.ior = 1.0;
    mat.roughness = 0.9;
    vec3 p = hit.point - (id < 2.5 ? vec3(-1.0, 0.0, 0.3) : vec3(1.1, 0.0, -0.1));
    ${AROUND.replaceAll('\n', '\n    ')}
    if (id > 0.5) { mat.ior = 1.5; mat.roughness = 0.2; }
    if (abs(id - 1.0) < 0.5) { mat.albedo = vec3(0.03, 0.1, 0.3); mat.roughness = 0.12; }
    if (abs(id - 2.0) < 0.5) mat.albedo = texture(fans, place).rgb;
    if (abs(id - 3.0) < 0.5) {
        ${GOLD.replaceAll('\n', '\n        ')}
    }
    if (abs(id - 4.0) < 0.5) { mat.albedo = vec3(0.2, 0.36, 0.29); mat.roughness = 0.3; }
    ${SOFTEN}
    if (mat.metallic < 0.5) spread = true;
    return mat;
}`,
    lights: [
        {type: 'rect', position: [-5.4, 5.4, 5], lookAt: [0, 0.8, 0], width: 4, height: 3.4, rounded: 0.15, feather: 0.2, emission: [16, 15.3, 14.2]},
        {type: 'rect', position: [6.8, 3.2, 0.4], lookAt: [0, 1.0, 0], width: 1.4, height: 4.2, rounded: 0.3, feather: 0.2, emission: [11, 11.6, 12.6]},
    ],
    camera: {position: [0, 2.9, 10.4], lookAt: [0, 1.05, 0], focalLength: 57, sensorHeight: 24, fStop: 0},
};

export const textures = {
    'texture-scale': dial({
        setting: 'repeats', values: [0.25, 0.5, 1, 2, 4], start: 1, alt: 'A white jar on a floor with a pattern of colored fans, with',
        code: v => `vec2 place = vec2(hit.point.x, -hit.point.z) * ${float(v)};\nmat.albedo = texture(fans, place).rgb;`,
        scene: code => studio({
            shape: `${jar}\nfloat shape(vec3 p) { return jar(p); }`, textures: {fans},
            code: material('white', 'mat.albedo = vec3(0.78, 0.76, 0.7);\nmat.ior = 1.5;\nmat.roughness = 0.2;'),
            rest: `if (hit.normal.y > 0.99) {\n        ${code.replace('\n', '\n        ')}\n        mat.ior = 1.5;\n        mat.roughness = 0.35;\n    }`,
            camera: {position: [0, 3.6, 6.4], lookAt: [0, 0.8, 0], focalLength: 50, sensorHeight: 24, fStop: 0},
        }),
    }),
    'texture-mapping': dial({
        setting: 'mapping', values: Object.keys(mappings), start: 1, alt: 'A jar painted with colored fans, with',
        code: v => mappings[v],
        scene: code => studio({shape: plainJar, textures: {fans}, turn: 0.95, code: material('painted', `vec3 p = hit.point;\n${code}\nmat.ior = 1.5;\nmat.roughness = 0.2;`)}),
    }),
    'texture-mask': still({
        alt: 'A black lacquer jar with a pattern of fans inlaid in gold.', code: GOLD,
        scene: code => studio({shape: plainJar, textures: {fans}, code: material('inlay', `vec3 p = hit.point;\n${AROUND}\n${code}\nmat.ior = 1.5;`)}),
    }),
    'texture-relief': dial({
        setting: 'depth', values: [0, 0.01, 0.025, 0.05, 0.1], start: 3, alt: 'A green clay jar with a pattern of fans pressed into it, with',
        code: relief,
        scene: code => studio({shape: `${jar}\n${code}`, surfaceNormal: SMOOTH, textures: {fansHeight: height}, code: material('clay', 'mat.albedo = vec3(0.2, 0.36, 0.29);\nmat.ior = 1.5;\nmat.roughness = 0.3;')}),
    }),
    'texture-data': still({alt: 'A shiny knot with rippled highlights.', code: `${knotCode}`, scene: () => knotScene()}),
    'texture-smooth': still({alt: 'The same knot with clean highlights.', code: 'vec3 surfaceNormal(vec3 point) {\n    return measureNormal(point, 0.04);\n}', scene: code => knotScene(code)}),
};
export const texturesHero = {scene: group, ...WIDE, alt: 'A blue glazed knot, a jar painted with colored fans, a black jar inlaid with gold, and a green jar with fans pressed into it.'};
