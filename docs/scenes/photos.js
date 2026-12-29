// Light from 360° photos: a plaster, a red lacquer and a chrome ball on a round plinth, and nothing else around them.
import {dial, float, FRESH, run, SOFTEN, SPREAD, still} from './tools.js';

// The page's build reads this file too, but only for its code. Photos load where they are rendered.
const load = async file => typeof window === 'undefined' ? {} :
    (await import('../../src/load-textures.ts')).loadTexture(new URL(`../assets/photos/${file}`, import.meta.url));
const photos = Object.fromEntries(await Promise.all(['sunset', 'sunrise', 'city', 'room'].map(async name => [name, await load(`${name}.hdr`)])));

const balls = {
    map: `
SDF map(vec3 p) {
    vec2 q = abs(vec2(length(p.xz), p.y + 0.2)) - vec2(2.35, 0.2) + 0.04;
    SDF scene = SDF(min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - 0.04, vec3(0.0));
    scene = opUnion(scene, SDF(sdSphere(p - vec3(-1.22, 0.62, 0.1), 0.62), vec3(1.0)));
    scene = opUnion(scene, SDF(sdSphere(p - vec3(0.02, 0.62, -0.72), 0.62), vec3(2.0)));
    return opUnion(scene, SDF(sdSphere(p - vec3(1.05, 0.62, 0.38), 0.62), vec3(3.0)));
}`,
    getMaterial: `${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    Material mat = newMaterial();
    float id = hit.matID.x;
    mat.albedo = id > 0.5 ? vec3(0.8, 0.78, 0.74) : vec3(0.42, 0.41, 0.4);
    mat.ior = 1.0;
    mat.roughness = 0.9;
    if (abs(id - 2.0) < 0.5) {
        mat.albedo = vec3(0.45, 0.02, 0.015);
        mat.ior = 1.5;
        mat.roughness = 0.08;
    }
    if (id > 2.5) {
        mat.albedo = vec3(0.94);
        mat.metallic = 1.0;
        mat.roughness = 0.02;
    }
    ${SOFTEN}
    if (mat.metallic < 0.5) spread = true;
    return mat;
}`,
    camera: {position: [0, 1.75, 7.6], lookAt: [0, 0.5, 0], focalLength: 50, sensorHeight: 24, fStop: 0},
};
const lit = (name, environment) => ({...balls, environment, textures: {photo: photos[name]}});

export const photo = {
    'photo-place': dial({
        setting: 'photo', values: Object.keys(photos), start: 0, alt: 'A plaster, a red and a chrome ball, lit by and in front of the',
        code: name => `const photo = await loadTexture('${name}.hdr');
const environment = \`
vec3 environment(vec3 direction) {
    return readPanorama(photo, direction);
}\`;
const scene = {map, getMaterial, environment, textures: {photo}};`,
        scene: (code, name) => lit(name, run(code.slice(code.indexOf('\n'), code.lastIndexOf('\n')), 'environment')),
    }),
    'photo-turn': dial({
        setting: 'degrees', values: [0, 90, 180, 270], start: 0, alt: 'The three balls at sunrise, with the photo turned:',
        code: v => `vec3 environment(vec3 direction) {
    direction.xz = rotate(direction.xz, radians(${float(v)}));
    return readPanorama(photo, direction);
}`,
        scene: code => lit('sunrise', code),
    }),
    'photo-backdrop': still({
        alt: 'The three balls in front of a plain, dark blue background. The chrome ball still reflects the city around it.',
        code: `vec3 environment(vec3 direction) {
    if (isCameraRay) return vec3(0.02, 0.03, 0.05);
    return readPanorama(photo, direction);
}`,
        scene: code => lit('city', code),
    }),
};
