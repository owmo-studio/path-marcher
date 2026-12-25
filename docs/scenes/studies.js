// The material studies. The gallery page shows this code, and the pictures are rendered from it.
import {ball} from './ball.js';

// Soft, cloud-like noise from about -1 to 1, for materials with a pattern.
const layers = `float layers(vec3 p) {
    return 0.55 * snoise(p) + 0.3 * snoise(p * 2.1)
        + 0.15 * snoise(p * 4.3);
}
`;

const material = (name, lines, helpers = '') => `${helpers}${helpers ? '\n' : ''}Material ${name}(Hit hit) {
    Material mat = newMaterial(hit.matID);
${lines.trim().split('\n').map(line => line.trim() ? '    ' + line : '').join('\n')}
    return mat;
}`;

// [group, [file name, title, GLSL lines, helper functions, note]]
const groups = [
    ['Metal', [
        ['polishedSteel', 'Polished steel', `
mat.metallic = 1.0;
mat.albedo = vec3(0.77, 0.78, 0.78);
mat.roughness = 0.08;`],
        ['brushedSteel', 'Brushed steel', `
mat.metallic = 1.0;
mat.albedo = vec3(0.6, 0.59, 0.57);
mat.roughness = 0.45;
mat.anisotropy = 0.85;
mat.tangent = vec3(0.0, 1.0, 0.0);   // brushed around it`],
        ['gold', 'Gold', `
mat.metallic = 1.0;
mat.albedo = vec3(0.96, 0.79, 0.34);
mat.roughness = 0.22;`],
        ['satinBrass', 'Satin brass', `
mat.metallic = 1.0;
mat.albedo = vec3(0.83, 0.66, 0.33);
mat.roughness = 0.5;`],
        ['copper', 'Copper', `
mat.metallic = 1.0;
mat.albedo = vec3(0.95, 0.54, 0.4);
mat.roughness = 0.28;`],
        ['agedCopper', 'Aged copper', `
float drips = layers(hit.point * vec3(3.0, 0.8, 3.0)) + 0.5 * layers(hit.point * 11.0);
float patina = smoothstep(-0.35, 0.45, drips);
mat.metallic = 1.0 - patina;
mat.albedo = mix(vec3(0.62, 0.3, 0.2), vec3(0.16, 0.4, 0.33), patina);
mat.roughness = mix(0.4, 0.95, patina);`, layers],
        ['anodized', 'Anodized aluminum', `
mat.metallic = 1.0;
mat.albedo = vec3(0.05, 0.2, 0.72);
mat.roughness = 0.42;`],
        ['castIron', 'Cast iron', `
float grain = snoise(hit.point * 38.0);
mat.metallic = 1.0;
mat.albedo = vec3(0.2, 0.2, 0.21) + 0.05 * grain;
mat.roughness = 0.68 + 0.1 * grain;`],
        ['rust', 'Rusted steel', `
float rust = smoothstep(-0.3, 0.3, layers(hit.point * 1.6) + 0.7 * layers(hit.point * 9.0) + 0.1);
float grain = 0.5 + 0.5 * layers(hit.point * 14.0);
mat.metallic = 1.0 - rust;
mat.albedo = mix(vec3(0.42), mix(vec3(0.16, 0.045, 0.015), vec3(0.5, 0.17, 0.04), grain), rust);
mat.roughness = mix(0.4, 1.0, rust);`, layers],
    ]],
    ['Paint and plastic', [
        ['mattePlastic', 'Matte plastic', `
mat.albedo = vec3(0.85, 0.42, 0.05);
mat.ior = 1.5;
mat.roughness = 0.6;`],
        ['glossyPlastic', 'Glossy plastic', `
mat.albedo = vec3(0.72, 0.04, 0.03);
mat.ior = 1.5;
mat.roughness = 0.12;`],
        ['rubber', 'Rubber', `
mat.albedo = vec3(0.022);
mat.ior = 1.5;
mat.roughness = 0.75;`],
        ['carPaint', 'Car paint', `
mat.metallic = 0.8;
mat.albedo = vec3(0.02, 0.16, 0.2);
mat.roughness = 0.5;
mat.clearcoat = 1.0;
mat.clearcoatRoughness = 0.05;`],
        ['pearl', 'Pearl paint', `
mat.metallic = 0.6;
mat.albedo = mix(vec3(0.35, 0.25, 0.8), vec3(0.95, 0.62, 0.55), hit.facing);
mat.roughness = 0.45;
mat.clearcoat = 1.0;
mat.clearcoatRoughness = 0.1;`],
        ['wornPaint', 'Worn paint', `
float bare = smoothstep(0.42, 0.46, layers(hit.point * 1.5) + 0.45 * layers(hit.point * 10.0));
mat.metallic = bare;
mat.albedo = mix(vec3(0.02, 0.2, 0.16), vec3(0.6), bare);
mat.ior = 1.5;
mat.roughness = mix(0.3, 0.45, bare);`, layers],
        ['lacquer', 'Lacquered wood', `
float rings = length(hit.point.yz * vec2(1.0, 0.8) - vec2(-0.6, 0.4)) * 9.0;
rings += 0.7 * snoise(hit.point * vec3(0.5, 1.4, 1.4));
float grain = smoothstep(0.0, 1.0, fract(rings)) * (0.85 + 0.15 * snoise(hit.point * vec3(3.0, 40.0, 40.0)));
mat.albedo = mix(vec3(0.3, 0.09, 0.025), vec3(0.1, 0.022, 0.006), grain);
mat.roughness = 0.6;
mat.clearcoat = 1.0;
mat.clearcoatRoughness = 0.08;`],
    ]],
    ['Stone and ceramic', [
        ['porcelain', 'Porcelain', `
mat.subsurface = 0.7;
mat.subsurfaceColor = vec3(0.92, 0.91, 0.88);
mat.subsurfaceRadius = vec3(0.05);
mat.albedo = vec3(0.9, 0.89, 0.86);
mat.ior = 1.5;
mat.roughness = 0.08;`],
        ['celadon', 'Speckled glaze', `
float speckle = smoothstep(0.62, 0.7, snoise(hit.point * 13.0));
mat.albedo = mix(vec3(0.32, 0.5, 0.42), vec3(0.09, 0.05, 0.03), speckle);
mat.ior = 1.5;
mat.roughness = 0.2;`],
        ['terracotta', 'Terracotta', `
mat.albedo = vec3(0.56, 0.2, 0.1) * (1.0 + 0.12 * layers(hit.point * 7.0));
mat.roughness = 1.0;`, layers],
        ['marble', 'Marble', `
float vein = 1.0 - abs(snoise(hit.point * 0.9 + 0.55 * layers(hit.point * 2.0)));
vein = pow(vein, 9.0);
mat.albedo = mix(vec3(0.85, 0.84, 0.81), vec3(0.16, 0.17, 0.19), 0.85 * vein);
mat.ior = 1.5;
mat.roughness = 0.15;`, layers],
        ['terrazzo', 'Terrazzo', `
mat.albedo = vec3(0.72, 0.69, 0.64);
if (snoise(hit.point * 7.0) > 0.45) mat.albedo = vec3(0.6, 0.17, 0.08);
if (snoise(hit.point * 8.0 + 20.0) > 0.45) mat.albedo = vec3(0.05, 0.13, 0.12);
if (snoise(hit.point * 9.0 + 40.0) > 0.5) mat.albedo = vec3(0.75, 0.45, 0.12);
mat.ior = 1.5;
mat.roughness = 0.25;`],
        ['concrete', 'Concrete', `
float grey = 0.34 + 0.05 * layers(hit.point * 3.0) + 0.03 * snoise(hit.point * 30.0);
float pit = smoothstep(0.68, 0.76, snoise(hit.point * 11.0));
mat.albedo = vec3(1.0, 0.98, 0.94) * grey * (1.0 - 0.6 * pit);
mat.roughness = 1.0;`, layers],
        ['jade', 'Jade', `
mat.subsurface = 1.0;
mat.subsurfaceColor = mix(vec3(0.1, 0.42, 0.2), vec3(0.45, 0.72, 0.45), 0.5 + 0.5 * layers(hit.point * 1.6));
mat.subsurfaceRadius = vec3(0.05, 0.12, 0.06);
mat.ior = 1.6;
mat.roughness = 0.15;`, layers],
    ]],
    ['Cloth', [
        ['velvet', 'Velvet', `
float nap = snoise(hit.point * vec3(2.0, 3.0, 2.0)) + 0.5 * snoise(hit.point * 60.0);
float edge = pow(1.0 - hit.facing, 1.6);      // fibers catch the light along the edges
mat.albedo = mix(vec3(0.09, 0.002, 0.01), vec3(0.9, 0.14, 0.2), edge) * (1.0 + 0.2 * nap);
mat.roughness = 1.0;`],
        ['felt', 'Felt', `
float fiber = snoise(hit.point * 14.0) * snoise(hit.point * 42.0);
mat.albedo = vec3(0.05, 0.22, 0.24) * (1.0 + 0.8 * fiber);
mat.albedo += 0.12 * pow(1.0 - hit.facing, 3.0);
mat.roughness = 1.0;`],
        ['satin', 'Satin', `
mat.albedo = vec3(0.34, 0.12, 0.2);
mat.roughness = 1.0;
mat.sheen = 1.0;
mat.sheenColor = vec3(1.0, 0.72, 0.82);
mat.sheenRoughness = 1.0;`],
    ]],
    ['Wax and soap', [
        ['beeswax', 'Beeswax', `
mat.subsurface = 1.0;
mat.subsurfaceColor = vec3(0.86, 0.52, 0.14);
mat.subsurfaceRadius = vec3(0.16, 0.08, 0.03);
mat.ior = 1.44;
mat.roughness = 0.5;`],
        ['soap', 'Soap', `
mat.subsurface = 1.0;
mat.subsurfaceColor = vec3(0.9, 0.62, 0.6);
mat.subsurfaceRadius = vec3(0.12, 0.06, 0.05);
mat.ior = 1.45;
mat.roughness = 0.35;`],
        ['chocolate', 'Chocolate', `
mat.subsurface = 0.6;
mat.subsurfaceColor = vec3(0.16, 0.05, 0.02);
mat.subsurfaceRadius = vec3(0.05, 0.02, 0.01);
mat.albedo = vec3(0.11, 0.035, 0.015);
mat.ior = 1.5;
mat.roughness = 0.4;`],
    ]],
    ['Glass', [
        ['clearGlass', 'Clear glass', `
mat.transmission = 1.0;
mat.ior = 1.5;
mat.roughness = 0.0;
mat.albedo = vec3(1.0);`],
        ['frostedGlass', 'Frosted glass', `
mat.transmission = 1.0;
mat.ior = 1.5;
mat.roughness = 0.4;
mat.albedo = vec3(1.0);`],
        ['bottleGlass', 'Bottle glass', `
mat.transmission = 1.0;
mat.ior = 1.5;
mat.roughness = 0.0;
mat.albedo = vec3(0.12, 0.62, 0.22);
mat.absorptionCoefficient = 1.3;`],
        ['seaGlass', 'Sea glass', `
mat.transmission = 1.0;
mat.ior = 1.5;
mat.roughness = 0.55;
mat.albedo = vec3(0.35, 0.85, 0.75);
mat.absorptionCoefficient = 0.7;
mat.cloudiness = 0.8;`],
        ['opal', 'Milk glass', `
mat.transmission = 1.0;
mat.ior = 1.5;
mat.roughness = 0.05;
mat.albedo = vec3(1.0);
mat.cloudiness = 6.0;`],
        ['ice', 'Ice', `
float cracks = smoothstep(0.1, 0.5, layers(hit.point * 2.0));
mat.transmission = 1.0;
mat.ior = 1.31;
mat.roughness = 0.35 * cracks;
mat.albedo = vec3(0.7, 0.9, 1.0);
mat.absorptionCoefficient = 0.5;
mat.cloudiness = 0.5;`, layers],
        ['honey', 'Honey', `
mat.transmission = 1.0;
mat.ior = 1.49;
mat.roughness = 0.0;
mat.albedo = vec3(0.97, 0.66, 0.1);
mat.absorptionCoefficient = 1.3;
mat.cloudiness = 0.4;`],
        ['ruby', 'Ruby', `
mat.transmission = 1.0;
mat.ior = 1.77;
mat.roughness = 0.0;
mat.albedo = vec3(0.85, 0.02, 0.06);
mat.absorptionCoefficient = 1.4;`],
        ['crystal', 'Lead crystal', `
mat.transmission = 1.0;
mat.ior = 1.785;
mat.roughness = 0.0;
mat.albedo = vec3(1.0);
mat.dispersion = 0.78;`],
    ]],
    ['Glow', [
        ['hotIron', 'Hot iron', `
float heat = smoothstep(0.55, 2.3, hit.point.y + 0.18 * layers(hit.point * 2.5));
mat.metallic = 1.0;
mat.albedo = vec3(0.2);
mat.roughness = 0.6;
mat.emission = mix(vec3(0.0), vec3(3.4, 0.5, 0.04), heat * heat * heat);`, layers],
        ['lava', 'Lava', `
float crack = 1.0 - abs(layers(hit.point * 1.7));
mat.albedo = vec3(0.03);
mat.roughness = 0.9;
mat.emission = vec3(9.0, 1.3, 0.1) * pow(crack, 22.0);`, layers],
        ['paperLantern', 'Paper lantern', `
mat.albedo = vec3(0.8, 0.7, 0.55);
mat.roughness = 1.0;
mat.emission = vec3(0.75, 0.36, 0.12) * mix(0.3, 1.0, hit.facing);`],
    ]],
];

const file = name => 'study-' + name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());

export const studies = groups.map(([group, list]) => ({
    group,
    list: list.map(([name, title, lines, helpers]) => ({image: file(name), title, code: material(name, lines, helpers)})),
}));

export const images = Object.fromEntries(studies.flatMap(({list}) => list).map(({image, title, code}) =>
    [image, {scene: ball(code), width: 1000, height: 1000, alt: `The shader ball in ${title.toLowerCase()}.`}]));
