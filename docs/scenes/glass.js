// Glass: a block and a ball in front of colored rods, one setting at a time.
import {dial, float, FRESH, material, panel, SOFTEN, SPREAD} from './tools.js';

const table = (code, striped) => ({
    map: `
SDF map(vec3 p) {
    SDF scene = opUnion(SDF(p.y, vec3(0.0)), SDF(p.z + 3.4, vec3(3.0, 0.0, 0.0)));
    ${striped ? `// A prism in front of a striped wall.
    vec3 q = p - vec3(-1.0, 0.83, 0.0);
    q.xz = rotate(q.xz, 0.1);
    float prism = max(max(q.x - 0.42, dot(q.xz, vec2(-0.5, 0.8660254)) - 0.42), dot(q.xz, vec2(-0.5, -0.8660254)) - 0.42);
    scene = opUnion(scene, SDF(max(prism, abs(q.y) - 0.819), vec3(1.0)));` : `// A block in front of seven rods.
    vec3 q = p - vec3(-0.95, 0.83, 0.0);
    q.xz = rotate(q.xz, 0.4);
    scene = opUnion(scene, SDF(sdBox(q, vec3(0.66, 0.74, 0.46)) - 0.07, vec3(1.0)));
    vec3 r = p - vec3(0.0, 0.0, -1.7);
    float n = clamp(round(r.x / 0.8), -3.0, 3.0);
    r.x -= n * 0.8;
    scene = opUnion(scene, SDF(max(length(r.xz) - 0.1, abs(r.y - 1.1) - 1.1), vec3(2.0, mod(n + 3.0, 3.0), 0.0)));`}
    return opUnion(scene, SDF(sdSphere(p - vec3(1.0, 0.79, 0.2), 0.78), vec3(1.0)));
}`,
    surfaceMaterial: `${material('glass', 'mat.transmission = 1.0;\nmat.ior = 1.5;\nmat.roughness = 0.0;\nmat.albedo = vec3(1.0);\nmat.absorptionCoefficient = 0.0;\n' + code)}
${SPREAD}
Material getMaterial(Hit hit) {
    ${FRESH}
    float id = hit.matID.x;
    if (abs(id - 1.0) < 0.3) {
        Material mat = glass(hit);
        ${SOFTEN}
        return mat;
    }
    spread = true;
    Material mat = newMaterial(hit.matID);
    mat.roughness = 0.9;
    mat.albedo = vec3(0.55, 0.54, 0.52);
    if (abs(id - 2.0) < 0.3) mat.albedo = hit.matID.y < 0.5 ? vec3(0.8, 0.12, 0.08) : hit.matID.y < 1.5 ? vec3(0.9, 0.6, 0.08) : vec3(0.06, 0.2, 0.6);
    ${striped ? 'if (id > 2.5) mat.albedo = vec3(mod(floor(hit.point.x / 0.3 + 0.5), 2.0) < 0.5 ? 0.85 : 0.02);' : ''}
    return mat;
}`,
    environment: `vec3 environment(vec3 direction) { return vec3(0.5, 0.54, 0.6) * (0.5 + 0.5 * max(direction.y, 0.0)); }`,
    lights: [
        panel({center: [-4.2, 3.4, 2.2], toward: [0, 0.6, 0], width: 3.4, height: 2.8, rounded: 0.15, feather: 0.1, radiance: [5.4, 5.1, 4.7]}),
        panel({center: [1.0, 5.0, -0.8], toward: [0.4, 0, -0.8], width: 5, height: 2.4, rounded: 0.15, feather: 0.1, radiance: [3.6, 3.8, 4.2]}),
    ],
    camera: {position: [0, 1.55, 6.2], lookAt: [0, 0.86, 0], focalLength: 50, sensorHeight: 24, fStop: 0},
});
const setting = (name, values, start, lines, alt, striped) =>
    dial({setting: name, values, start, alt, code: value => lines(float(value)), scene: code => table(code, striped)});

export const glass = {
    'glass-tint': setting('absorptionCoefficient', [0, 0.25, 0.5, 1, 2, 4], 3, v =>
        `mat.albedo = vec3(0.25, 0.8, 0.62);\nmat.absorptionCoefficient = ${v};`, 'A tinted glass block and sphere in front of colored rods, with'),
    'glass-frost': setting('roughness', [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1], 3, v => `mat.roughness = ${v};`, 'A glass block and sphere in front of colored rods, with'),
    'glass-cloud': setting('cloudiness', [0, 0.25, 0.5, 1, 2, 5, 20], 3, v => `mat.cloudiness = ${v};`, 'A glass block and sphere in front of colored rods, with'),
    'glass-split': setting('dispersion', [0, 0.31, 0.55, 0.78, 1, 2], 4, v => `mat.ior = 1.62;\nmat.dispersion = ${v};`, 'A glass prism and sphere in front of black and white stripes, with', true),
};
