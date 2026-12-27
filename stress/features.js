// The features of the pair sweep. Each one is a small change to the same plain scene, so that any two can be combined.
import {float, panel} from '../docs/scenes/tools.js';

const TAU = 2 * Math.PI;
const vec3 = values => `vec3(${values.map(float).join(', ')})`;

/** Color patches with soft edges, as a picture that tiles. */
function patches() {
    const size = 64, data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = x / size * TAU, v = y / size * TAU, i = (y * size + x) * 4;
        const wave = [Math.sin(u) * Math.cos(v), Math.sin(2 * u + 1) * Math.sin(v), Math.cos(u + 2 * v)];
        wave.forEach((value, channel) => { data[i + channel] = Math.round(150 + 80 * value); });
        data[i + 3] = Math.round(128 + 110 * Math.sin(3 * u) * Math.sin(3 * v));
    }
    return {data, width: size, height: size, format: 'rgba8', wrap: 'repeat', srgb: true};
}

/** Distances to a ring with a ball in it, measured once and stored. The box reaches from -0.7 to 0.7. */
function stored() {
    const size = 48, data = new Float32Array(size ** 3);
    for (let i = 0; i < data.length; i++) {
        const [x, y, z] = [i % size, Math.floor(i / size) % size, Math.floor(i / size ** 2)].map(cell => ((cell + 0.5) / size * 2 - 1) * 0.7);
        const ring = Math.hypot(Math.hypot(x, y) - 0.4, z) - 0.14, ball = Math.hypot(x, y, z) - 0.24;
        data[i] = Math.min(ring, ball);
    }
    return {data, width: size, height: size, depth: size, format: 'r16f'};
}

// Lamps are large here. The comparison without light checks only finds them by chance, and would never finish with small ones.
const lamps = {
    rect: panel({center: [-1.7, 2.7, 1.9], toward: [0, 0.4, 0], width: 1.5, height: 1.5, radiance: [12, 11, 10]}),
    sphere: {type: 'sphere', position: [0.15, 1.75, -0.35], radius: 0.24, radiance: [22, 20, 17]},
    tube: {type: 'tube', from: [-1.0, 1.72, -0.5], to: [0.9, 1.86, -0.3], radius: 0.08, radiance: [15, 7, 18]},
    spot: {type: 'spot', position: [1.2, 2.0, 0.9], radius: 0.24, direction: [-0.75, -1, -0.5], angle: 80, radiance: [34, 32, 25]},
    sun: {type: 'sun', direction: [0.6, 0.8, 0.55], angle: 20, radiance: [30, 27, 22]},
};
const can = {spread: ['rect', 'tube'], rounded: ['rect', 'tube'], feather: ['rect', 'tube', 'sphere', 'spot', 'sun'], visible: ['rect', 'tube', 'sphere', 'spot', 'sun']};
const spreadBy = {rect: 70, tube: 60};

/** GLSL lines for a material, and the same thing in a white that never loses light. */
const materials = {
    metal: 'mat.metallic = 1.0; mat.albedo = vec3(0.95, 0.75, 0.4); mat.roughness = 0.25;',
    'clear glass': 'mat.transmission = 1.0; mat.ior = 1.5; mat.roughness = 0.0; mat.albedo = vec3(0.6, 0.9, 0.75); mat.absorptionCoefficient = 1.5;',
    'frosted glass': 'mat.transmission = 1.0; mat.ior = 1.5; mat.roughness = 0.4; mat.albedo = vec3(0.95);',
    'milky glass': 'mat.transmission = 1.0; mat.ior = 1.4; mat.roughness = 0.05; mat.cloudiness = 4.0; mat.albedo = vec3(0.9, 0.85, 0.75); mat.absorptionCoefficient = 0.3;',
    dispersion: 'mat.transmission = 1.0; mat.ior = 1.6; mat.roughness = 0.0; mat.dispersion = 0.6; mat.albedo = vec3(0.98);',
    wax: 'mat.subsurface = 1.0; mat.subsurfaceColor = vec3(0.92, 0.7, 0.45); mat.subsurfaceRadius = vec3(0.18, 0.09, 0.05); mat.ior = 1.4; mat.roughness = 0.4;',
    clearcoat: 'mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.05; mat.albedo = vec3(0.6, 0.06, 0.05); mat.ior = 1.5; mat.roughness = 0.6;',
    sheen: 'mat.sheen = 1.0; mat.sheenColor = vec3(0.9, 0.55, 0.8); mat.sheenRoughness = 0.4; mat.albedo = vec3(0.25, 0.05, 0.2); mat.roughness = 0.9;',
    brushed: 'mat.metallic = 1.0; mat.anisotropy = 0.8; mat.albedo = vec3(0.85); mat.roughness = 0.35;',
    glow: 'mat.emission = vec3(2.5, 1.2, 0.4);',
    'specular tint': 'mat.specularTint = vec3(0.3, 0.7, 1.0); mat.ior = 1.6; mat.roughness = 0.15;',
};
const WHITE = `mat.albedo = vec3(1.0);
        mat.absorptionCoefficient = 0.0;
        if (mat.sheen > 0.0) mat.sheenColor = vec3(1.0);
        mat.specularTint = vec3(1.0);
        mat.subsurfaceColor = vec3(1.0);
        mat.emission = vec3(0.0);`;

/** What each feature is: a material, a kind of light, a setting of the lights, or something else in the scene. */
export const features = {
    ...Object.fromEntries(Object.keys(materials).map(name => [name, 'material'])),
    sphere: 'light', tube: 'light', spot: 'light', sun: 'light', 'sky sun': 'light', 'aim only': 'light',
    spread: 'setting', feather: 'setting', rounded: 'setting', visible: 'setting',
    fog: 'air', 'depth of field': 'camera', ortho: 'camera', 'print view': 'camera',
    picture: 'data', 'stored shape': 'data', 'surface normal': 'data', 'cell cuts': 'shape',
};
export const names = Object.keys(features);

/** Combinations that the renderer refuses, or that turn one of the two off. */
const refused = [['ortho', 'print view'], ['depth of field', 'print view']];

/**
 * The plain scene with a list of features. `white` makes a scene where nothing absorbs or adds light, under a sky of
 * brightness 1, so every pixel should come out as 1. Lights then have a brightness of 1 too. `changes` holds GLSL lines
 * that change the first and the second material.
 */
export function build(list, {white = false, changes = ['', '']} = {}) {
    const has = name => list.includes(name), pick = kind => list.filter(name => features[name] === kind);
    const made = pick('material');

    // Two materials get an object each, and a third object has both at once.
    const plain = 'mat.albedo = vec3(0.55, 0.52, 0.48); mat.ior = 1.5; mat.roughness = 0.3;';
    const first = (made.length ? materials[made[0]] : plain) + changes[0];
    const second = (made.length > 1 ? materials[made[1]] : made.length ? first : plain.replace('0.3;', '0.9;')) + changes[1];
    const both = made.length > 1 ? `${first} ${second}` : made.length ? `${first} mat.roughness = min(mat.roughness + 0.3, 1.0);` : plain.replace('0.3;', '0.05;');

    let kinds = pick('light').filter(name => lamps[name]);
    const undrawn = has('sky sun') || has('aim only');
    // Settings need a light that takes them.
    const needs = pick('setting').some(setting => !kinds.some(kind => can[setting].includes(kind)));
    if (needs || (!kinds.length && !undrawn)) kinds = ['rect', ...kinds];
    let lights = kinds.map(kind => {
        const light = {...lamps[kind]};
        const takes = setting => has(setting) && can[setting].includes(kind);
        if (takes('spread')) light.spread = spreadBy[kind];
        if (takes('feather')) light.feather = 0.6;
        if (takes('rounded')) light.rounded = 1;
        if (takes('visible')) {
            light.visible = true;
            // A panel behind the camera would never be seen, so bring it into the picture.
            if (kind === 'rect') Object.assign(light, panel({center: [-0.9, 1.6, -0.9], toward: [0, 0.6, 1.5], width: 0.7, height: 0.7}));
        }
        return light;
    });
    // The lamp that the scene draws itself, and the entry that only says where it is.
    const glowing = has('aim only') && !white;
    if (white) lights = lights.filter(({type}) => type !== 'sun').map(({spread, ...light}) => ({...light, radiance: [1, 1, 1]}));
    if (glowing) lights.push({type: 'sphere', position: [0.75, 1.65, -0.2], radius: 0.24});

    const sky = white ? 'return vec3(1.0);' : `vec3 light = mix(vec3(0.32, 0.3, 0.28), vec3(0.22, 0.3, 0.45), smoothstep(-0.2, 0.8, direction.y));
    ${has('sky sun') ? 'light += vec3(26.0, 23.0, 18.0) * exp(-45.0 * (1.0 - dot(direction, normalize(vec3(-0.6, 0.7, 0.6)))));' : ''}
    return light;`;

    const cut = has('cell cuts');
    const position = [0.25, 1.55, 5.4], lookAt = [0, 0.78, 0], distance = Math.hypot(...position.map((value, i) => value - lookAt[i]));
    return {
        scene: {
            map: `${cut ? `// Every slice of the shapes is shifted up or down, so nothing lines up across a cell wall. They stay clear of
// the ground, because glass that touches another material is a known limit (issue 34).
const float CELL = 0.45;
float shift(float x) { return 0.12 * sin(floor(x / CELL) * 2.4); }` : ''}
SDF map(vec3 p) {
    float wall = p.z + 1.5;
    SDF scene = SDF(min(p.y, wall), vec3(0.0));
    ${cut ? 'p.y -= shift(p.x) + 0.12;' : ''}
    vec3 q = p - vec3(-0.82, 0.56, 0.1);
    ${has('stored shape') ? `float outside = length(max(abs(q) - 0.66, 0.0));
    scene = opUnion(scene, SDF(outside > 0.0 ? outside + 0.05 : texture(ring, q / 1.4 + 0.5).r * 0.9, vec3(1.0)));` : 'scene = opUnion(scene, SDF(sdSphere(q, 0.55), vec3(1.0)));'}
    q = p - vec3(0.86, 0.46, -0.05);
    q.xz = rotate(q.xz, 0.5);
    scene = opUnion(scene, SDF(sdBox(q, vec3(0.38, 0.4, 0.38)) - 0.05, vec3(2.0)));
    ${glowing ? 'scene = opUnion(scene, SDF(sdSphere(p - vec3(0.75, 1.65, -0.2), 0.24), vec3(4.0)));' : ''}
    return opUnion(scene, SDF(sdSphere(p - vec3(0.06, 0.31, 0.95), 0.3), vec3(3.0)));
}`,
            surfaceMaterial: `Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    float id = hit.matID.x;
    if (id < 0.5) { mat.albedo = vec3(0.62, 0.6, 0.56); mat.roughness = 0.9; }
    else if (id < 1.5) { ${first} }
    else if (id < 2.5) { ${second} }
    else if (id < 3.5) { ${both} }
    else { mat.albedo = vec3(0.0); mat.emission = ${vec3([20, 17, 12])}; }
    ${has('picture') && !white ? `if (id < 3.5) {
        vec4 paint = texture(patches, id < 0.5 ? hit.point.xz * 0.7 + hit.point.y : hit.point.xy * 0.9);
        mat.albedo *= paint.rgb;
        mat.roughness = clamp(mat.roughness * (0.5 + paint.a), 0.0, 1.0);
    }` : ''}
    ${white ? WHITE : ''}
    return mat;
}`,
            environment: `vec3 environment(vec3 direction) {
    ${sky}
}`,
            lights,
            camera: {
                position, lookAt, focalLength: 46, sensorHeight: 24, fStop: has('depth of field') ? 1.8 : 0, sceneUnit: 0.1,
                ...has('ortho') && {orthoScale: 2.7},
            },
            ...has('fog') && {fog: white ? {density: 0.15, falloff: 0.4, maxScatters: 64} : {density: 0.12, falloff: 0.4, forward: 0.5}},
            ...has('surface normal') && {surfaceNormal: 'vec3 surfaceNormal(vec3 point) { return measureNormal(point, 0.01); }'},
            ...(has('picture') || has('stored shape')) && {textures: {...has('picture') && {patches: patches()}, ...has('stored shape') && {ring: stored()}}},
            ...cut && {nextCutFace: `vec4 nextCutFace(vec3 point, vec3 direction) {
    if (abs(direction.x) < 1e-6) return vec4(1.0, 0.0, 0.0, 1e9);
    float side = direction.x > 0.0 ? ceil(point.x / CELL) : floor(point.x / CELL);
    return vec4(-sign(direction.x), 0.0, 0.0, max((side * CELL - point.x) / direction.x, 0.0));
}`},
        },
        width: 256, height: 256,
        options: {...has('print view') && {printView: {offset: 0.35, distance}}},
    };
}

/** Every feature alone and every pair, by name. */
export const lists = {plain: [], ...Object.fromEntries(names.map(name => [name, [name]]))};
names.forEach((a, i) => names.slice(i + 1).forEach(b => {
    if (!refused.some(pair => pair.includes(a) && pair.includes(b))) lists[`${a} + ${b}`] = [a, b];
}));


/**
 * 144 mixtures of five to eight features at once, with random numbers in the materials. They are the same every time.
 * Each has the arguments of build().
 */
export const mixes = Object.fromEntries(Array.from({length: 144}, (_, i) => {
    let state = i + 1;
    const random = () => {
        state = state + 0x6D2B79F5 | 0;
        let mixed = Math.imul(state ^ state >>> 15, 1 | state);
        mixed = mixed + Math.imul(mixed ^ mixed >>> 7, 61 | mixed) ^ mixed;
        return ((mixed ^ mixed >>> 14) >>> 0) / 2 ** 32;
    };
    const between = (low, high) => float(Number((low + (high - low) * random()).toFixed(3)));
    const pick = (kinds, count) => names.filter(name => kinds.includes(features[name])).map(name => [random(), name]).sort(([a], [b]) => a - b).slice(0, count).map(([, name]) => name);
    const list = [...pick(['material'], 2), ...pick(['light'], 1 + Math.floor(2 * random())), ...pick(['setting'], Math.floor(3 * random())), ...pick(['air', 'camera', 'data', 'shape'], 2)]
        .filter((name, i, all) => !refused.some(pair => pair.includes(name) && all.slice(0, i).some(other => pair.includes(other))));
    const changes = [0, 1].map(() => ` mat.roughness = ${between(0, 1)}; mat.ior = ${between(1.2, 2)};`
        + (random() < 0.4 ? ` mat.clearcoat = ${between(0, 1)}; mat.clearcoatRoughness = ${between(0, 0.8)};` : '')
        + (random() < 0.2 ? ` mat.sheen = ${between(0, 1)}; mat.sheenColor = vec3(0.6, 0.8, 0.9); mat.sheenRoughness = ${between(0.1, 1)};` : '')
        + (random() < 0.2 ? ` mat.metallic = ${between(0, 1)};` : '')
        + (random() < 0.2 ? ` mat.transmission = ${between(0, 1)};` : '')
        + (random() < 0.2 ? ` mat.subsurface = ${between(0, 1)}; mat.subsurfaceColor = vec3(0.9, 0.7, 0.6); mat.subsurfaceRadius = vec3(${between(0.02, 0.2)});` : ''));
    return [`${i + 1}: ${list.join(', ')}`, {list, changes}];
}));

/** The scene of a pair or mixture, by name. */
export const pictureOf = (name, white = false) => build(mixes[name]?.list ?? lists[name], {white, changes: mixes[name]?.changes});

/** Those that can be white. A glow adds light by design, and suns are brighter than the sky. */
export const canBeWhite = name => !(mixes[name]?.list ?? lists[name]).some(feature => ['glow', 'sky sun', 'sun', 'aim only', 'spread', 'picture'].includes(feature));
