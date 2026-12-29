// Materials: one setting at a time on the shader ball.
import {ball, softboxes} from './ball.js';
import {dial, float, material, still} from './tools.js';

const dim = {
    lights: softboxes.map(light => ({...light, emission: light.emission.map(c => c * 0.12)})),
    environment: 'vec3 environment(vec3 direction) { return vec3(0.035, 0.037, 0.045); }',
};
const setting = (name, values, start, lines, alt, scene = {}) => dial({
    setting: name, values, start, alt, code: value => lines(float(value)).trim(),
    scene: code => ball(material('study', code), {
        camera: {position: [0, 2.35, 7.6], lookAt: [0, 1.22, 0], focalLength: 62, sensorHeight: 24, fStop: 0}, ...scene}),
});

// The same color each time. Only the way light bounces changes.
const shine = (alt, lines) => still({
    alt, width: 640, height: 640, code: `mat.albedo = vec3(0.96, 0.79, 0.34);\n${lines}`, scene: code => ball(material('study', code)),
});

export const materials = {
    'material-matte': shine('A matte shader ball the color of gold.', 'mat.ior = 1.0;\nmat.roughness = 1.0;'),
    'material-plastic': shine('The same color as glossy plastic.', 'mat.ior = 1.5;\nmat.roughness = 0.15;'),
    'material-satin': shine('The same color as satin metal.', 'mat.metallic = 1.0;\nmat.roughness = 0.5;'),
    'material-polished': shine('The same color as polished metal.', 'mat.metallic = 1.0;\nmat.roughness = 0.05;'),
    'material-roughness': setting('roughness', [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1], 2, v => `
mat.metallic = 1.0;
mat.albedo = vec3(0.96, 0.79, 0.34);
mat.roughness = ${v};`, 'A gold shader ball with'),
    'material-ior': setting('ior', [1, 1.2, 1.5, 1.8, 2.4], 2, v => `
mat.albedo = vec3(0.02, 0.15, 0.3);
mat.roughness = 0.15;
mat.ior = ${v};`, 'A blue shader ball with'),
    'material-clearcoat': setting('clearcoat', [0, 0.25, 0.5, 1], 3, v => `
mat.albedo = vec3(0.45, 0.03, 0.02);
mat.ior = 1.0;
mat.roughness = 0.8;
mat.clearcoat = ${v};
mat.clearcoatRoughness = 0.05;`, 'A red shader ball with'),
    'material-sheen': setting('sheen', [0, 0.25, 0.5, 1], 3, v => `
mat.albedo = vec3(0.02, 0.03, 0.09);
mat.ior = 1.0;
mat.roughness = 1.0;
mat.sheen = ${v};
mat.sheenColor = vec3(0.45, 0.6, 1.0);
mat.sheenRoughness = 0.8;`, 'A navy satin shader ball with'),
    'material-anisotropy': setting('anisotropy', [-0.9, -0.5, 0, 0.5, 0.9], 4, v => `
mat.metallic = 1.0;
mat.albedo = vec3(0.6, 0.59, 0.57);
mat.roughness = 0.4;
mat.tangent = vec3(0.0, 1.0, 0.0);
mat.anisotropy = ${v};`, 'A steel shader ball with'),
    'material-subsurface': setting('radius', [0.01, 0.03, 0.08, 0.2, 0.5], 2, v => `
float radius = ${v};
mat.subsurface = 1.0;
mat.subsurfaceColor = vec3(0.88, 0.5, 0.36);
mat.subsurfaceRadius = radius * vec3(1.0, 0.4, 0.25);
mat.ior = 1.45;
mat.roughness = 0.4;`, 'A wax shader ball with'),
    'material-emission': setting('strength', [0, 0.1, 0.4, 1.5, 6], 2, v => `
float strength = ${v};
mat.albedo = vec3(0.2);
mat.ior = 1.0;
mat.emission = strength * vec3(1.0, 0.28, 0.08);`, 'A shader ball with emission in a dim room, with', dim),
};
