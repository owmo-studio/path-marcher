// Material tricks: what getMaterial can do with the Hit it receives.
import {ball, ballShape, backdrop, softboxes} from './ball.js';
import {still} from './tools.js';

const LAYERS = `float layers(vec3 p) {
    return 0.55 * snoise(p) + 0.3 * snoise(p * 2.1)
        + 0.15 * snoise(p * 4.3);
}

`;
const lines = (name, text, helpers = '') => `${helpers}Material ${name}(Hit hit) {
    Material mat = newMaterial(hit.matID);
${text.trim().split('\n').map(line => line.trim() ? '    ' + line : '').join('\n')}
    return mat;
}`;
const trick = (name, text, alt, helpers) => still({code: lines(name, text, helpers), alt, scene: code => ball(code), width: 1000, height: 1000});

// A ball next to a mirror, for the lamp that only the camera sees.
const mirror = code => {
    const base = ball(code);
    return {
        ...base,
        map: `${ballShape}${backdrop}
SDF map(vec3 p) {
    SDF scene = SDF(backdrop(p), vec3(0.0));
    vec3 q = p - vec3(0.95, 1.4, -1.3);
    q.xz = rotate(q.xz, 0.44);
    scene = opUnion(scene, SDF(sdBox(q, vec3(1.05, 1.38, 0.04)) - 0.01, vec3(2.0)));
    return opUnion(scene, SDF(sdSphere(p - vec3(-0.72, 0.71, 0.6), 0.7), vec3(1.0)));
}`,
        surfaceMaterial: base.surfaceMaterial.replace('if (hit.matID.x > 0.5)', `if (hit.matID.x > 1.5) {
        Material glass = newMaterial(hit.matID);
        glass.metallic = 1.0;
        glass.albedo = vec3(0.92);
        glass.roughness = spread ? 0.6 : 0.0;
        return glass;
    }
    if (hit.matID.x > 0.5)`),
        lights: softboxes.map(light => ({...light, radiance: light.radiance.map(c => c * 0.4)})),
        camera: {position: [0, 2.0, 7.6], lookAt: [0.1, 1.3, 0], focalLength: 52, sensorHeight: 24, fStop: 0},
        environment: 'vec3 environment(vec3 direction) { return vec3(0.16, 0.17, 0.19); }',
    };
};

export const tricks = {
    'trick-lamp': still({
        width: 1000, height: 1000, alt: 'A glowing sphere beside a mirror. In the mirror, the sphere is dark, and it lights nothing around it.',
        code: lines('quietLamp', `
mat.albedo = vec3(0.3, 0.12, 0.05);
if (hit.bounce == 0) mat.emission = vec3(1.6, 0.6, 0.14);`),
        scene: mirror,
    }),
    'trick-edge': trick('edgeTint', `
vec3 edge = vec3(0.9, 0.25, 0.1);
vec3 middle = vec3(0.04, 0.1, 0.3);
mat.albedo = mix(edge, middle, hit.facing);
mat.ior = 1.5;
mat.roughness = 0.35;`, 'A shader ball that is dark blue where it faces you and orange along its edges.'),
    'trick-shift': trick('colorShift', `
vec3 toward = normalize(vec3(1.0, 1.0, 0.0));
float shift = 0.5 + 0.5 * dot(hit.rayDirection, toward);
vec3 bands = 3.0 * shift + vec3(0.0, 0.33, 0.67);
mat.metallic = 1.0;
mat.albedo = 0.5 + 0.45 * cos(TAU * bands);
mat.roughness = 0.3;`, 'A metal shader ball in shifting bands of color.'),
    'trick-film': trick('oilFilm', `
float film = 2.2 * (1.0 - hit.facing);
film += 0.35 * snoise(hit.point * 1.2);
vec3 bands = film + vec3(0.0, 0.33, 0.67);
vec3 rainbow = 0.5 + 0.5 * cos(TAU * bands);
mat.metallic = 1.0;
mat.albedo = mix(vec3(0.5), rainbow, 0.75);
mat.roughness = 0.12;`, 'A dark metal shader ball with rainbow bands like oil on water.'),
    'trick-inside': trick('frostedOutside', `
mat.transmission = 1.0;
mat.ior = 1.5;
mat.albedo = vec3(0.55, 0.85, 1.0);
mat.absorptionCoefficient = 0.6;
mat.roughness = hit.inside ? 0.0 : 0.45;`, 'A pale blue glass shader ball, frosted on the outside only.'),
    'trick-etched': trick('etchedGlass', `
float line = step(0.5, fract(hit.point.y * 7.0));
mat.transmission = 1.0;
mat.ior = 1.5;
mat.albedo = vec3(1.0);
mat.roughness = 0.6 * line;`, 'A glass shader ball with frosted stripes around it.'),
    'trick-brush': trick('spunMetal', `
vec3 center = vec3(0.0, 1.45, 0.0);
mat.metallic = 1.0;
mat.albedo = vec3(0.83, 0.66, 0.33);
float marks = snoise(vec3(hit.point.y * 60.0, 0.0, 0.0));
mat.roughness = 0.42 + 0.06 * marks;
mat.anisotropy = 0.9;
vec3 axis = vec3(1.0, 0.0, 0.0);
mat.tangent = cross(axis, hit.point - center);`, 'A brass shader ball with highlights stretched across fine brush marks.'),
    'trick-wet': trick('wetEdge', `
float height = hit.point.y + 0.25 * layers(hit.point * 1.5);
float wet = smoothstep(1.3, 1.2, height);
mat.albedo = vec3(0.45, 0.24, 0.13) * mix(1.0, 0.45, wet);
mat.roughness = 1.0;
mat.clearcoat = wet;
mat.clearcoatRoughness = 0.12;`, 'A clay shader ball that is dry at the top and wet at the bottom.', LAYERS),
};
