// The material studies. The gallery page shows this code, and the pictures are rendered from it.
import {ball, relief} from './ball.js';

// Soft, cloud-like noise from about -1 to 1, for materials with a pattern.
const layers = `float layers(vec3 p) {
    return 0.55 * snoise(p) + 0.3 * snoise(p * 2.1)
        + 0.15 * snoise(p * 4.3);
}
`;

// Irregular cells, for flakes, beads, stones and cracks.
const cells = `// From p to the center of one of the 27 cells around it, and that cell's random number.
vec4 cellCenter(vec3 p, int i) {
    vec3 cell = floor(p) + vec3(i % 3, i / 3 % 3, i / 9) - 1.0;
    uvec3 q = uvec3(ivec3(cell)) * uvec3(1597334673u, 3812015801u, 2798796415u);
    uint n = (q.x ^ q.y ^ q.z) * 1597334673u;
    vec3 random = vec3(n >> 24, (n >> 14) & 255u, (n >> 4) & 255u) / 255.0;
    return vec4(cell + random - p, random.x);
}

// The distance to the edge of the nearest cell, the distance to its center, and its random number.
vec3 cells(vec3 p) {
    vec4 nearest = vec4(9.0);
    for (int i = 0; i < 27; i++) {
        vec4 center = cellCenter(p, i);
        if (length(center.xyz) < length(nearest.xyz)) nearest = center;
    }
    float edge = 9.0;   // halfway to the center of the cell next to it
    for (int i = 0; i < 27; i++) {
        vec3 center = cellCenter(p, i).xyz, across = center - nearest.xyz;
        if (length(across) > 0.001) edge = min(edge, 0.5 * dot(nearest.xyz + center, normalize(across)));
    }
    return vec3(edge, length(nearest.xyz), nearest.w);
}
`;

// The same random number for a cell on every computer, as on the GLSL page.
const random = `float random(vec2 cell) {
    uvec2 q = uvec2(ivec2(cell)) * uvec2(1597334673u, 3812015801u);
    uint n = (q.x ^ q.y) * 1597334673u;
    return float(n >> 8) / 16777216.0;
}
`;

/**
 * A `painted` function that raises the surface by `height`, GLSL for a height at p. `most` is the greatest one.
 * `scale` shortens the steps, for steep surfaces, and `before` holds lines that `height` and `id` need.
 */
const raised = ({most, height, before, scale = 0.6, id = 'vec3(1.0)'}) => `
// For map. shape() returns the distance to the undisplaced shape.
SDF painted(vec3 p) {
    float d = shape(p);
    if (d > ${Number((2 * most + 0.03).toFixed(3))}) return SDF(d${most ? ` - ${most}` : ''}, vec3(1.0));   // far from the surface: approximate
    if (d < -0.1) return SDF(d, vec3(1.0));   // deep inside: no detail needed
${before ? `    ${before}\n` : ''}    float height = ${height.replaceAll(' + ', '\n        + ')};
    return SDF((d - height) * ${scale}, ${id});
}`;

// Brush strokes that follow the surface, for oil paint.
const strokes = `// Brush strokes on a surface that faces n: how thick the paint is, and its shade.
vec2 strokes(vec3 p, vec3 n) {
    // Thin paint shows the weave of the canvas.
    vec3 a = abs(n);
    vec2 weave = sin(200.0 * (a.z > max(a.x, a.y) ? p.xy : a.y > a.x ? p.xz : p.yz));
    vec2 top = vec2(0.07 + 0.07 * weave.x * weave.y, 0.1);

    p *= 2.2;   // higher for smaller strokes
    for (int i = 0; i < 27; i++) {
        vec3 cell = floor(p) + vec3(i % 3, i / 3 % 3, i / 9) - 1.0;
        vec3 random = fract(437.58 * sin(cell * mat3(127, 311, 74, 269, 183, 246, 113, 271, 124)));
        vec3 q = p - cell - random;
        vec3 direction = cross(n, normalize(random - 0.5));
        if (abs(dot(q, n)) > 0.7 || length(direction) < 0.4) continue;
        direction = normalize(direction);

        // One stroke: a soft-edged strip with bristle marks, and a ridge where the brush pushed paint aside.
        float along = dot(q, direction);
        float across = dot(q, cross(n, direction)) + 0.08 * sin(3.0 * along + 6.0 * random.x);
        float side = abs(across) / 0.42, end = abs(along) + 0.06 * sin(40.0 * across);
        float strip = (1.0 - smoothstep(0.82, 1.0, side)) * (1.0 - smoothstep(0.75, 0.98, end));
        if (strip == 0.0) continue;
        float bristles = snoise(vec3(9.0 * across, 0.5 * along, 90.0 * random.z));
        bristles += 0.5 * snoise(vec3(25.0 * across, 0.8 * along, 70.0 * random.z));
        float thick = strip * (0.3 + 0.4 * random.z + 0.14 * bristles + 0.15 * smoothstep(0.6, 0.85, side));
        if (thick > top.x) top = vec2(thick, random.y + 0.14 * bristles);
    }
    return top;
}
`;

const material = (name, lines, helpers = '') => `${helpers}${helpers ? '\n' : ''}Material ${name}(Hit hit) {
    Material mat = newMaterial();
${lines.trim().split('\n').map(line => line.trim() ? '    ' + line : '').join('\n')}
    return mat;
}`;

// [group, [file name, title, GLSL lines, helper functions, and `painted`, if it shapes the surface too]]
const groups = [
    ['Metal', [
        ['gold', 'Gold', `
mat.metallic = 1.0;
mat.albedo = vec3(0.96, 0.79, 0.34);
mat.roughness = 0.22;`],
        ['silver', 'Silver', `
mat.metallic = 1.0;
mat.albedo = vec3(0.99, 0.99, 0.98);
mat.roughness = 0.2;`],
        ['platinum', 'Platinum', `
mat.metallic = 1.0;
mat.albedo = vec3(0.67, 0.64, 0.58);
mat.roughness = 0.12;`],
        ['copper', 'Copper', `
mat.metallic = 1.0;
mat.albedo = vec3(0.96, 0.64, 0.54);
mat.roughness = 0.28;`],
        ['roseGold', 'Rose gold', `
mat.metallic = 1.0;
mat.albedo = vec3(0.96, 0.71, 0.53);
mat.roughness = 0.18;`],
        ['polishedBrass', 'Polished brass', `
mat.metallic = 1.0;
mat.albedo = vec3(0.92, 0.73, 0.36);
mat.roughness = 0.1;`],
        ['satinBrass', 'Satin brass', `
mat.metallic = 1.0;
mat.albedo = vec3(0.83, 0.66, 0.33);
mat.roughness = 0.5;`],
        ['bronze', 'Bronze', `
mat.metallic = 1.0;
mat.albedo = vec3(0.7, 0.47, 0.27);
mat.roughness = 0.32;`],
        ['aluminum', 'Aluminum', `
mat.metallic = 1.0;
mat.albedo = vec3(0.91, 0.92, 0.92);
mat.roughness = 0.4;`],
        ['anodized', 'Anodized aluminum', `
mat.metallic = 1.0;
mat.albedo = vec3(0.05, 0.2, 0.72);
mat.roughness = 0.42;`],
        ['chrome', 'Chrome', `
mat.metallic = 1.0;
mat.albedo = vec3(0.55, 0.56, 0.55);
mat.roughness = 0.02;`],
        ['nickel', 'Nickel', `
mat.metallic = 1.0;
mat.albedo = vec3(0.66, 0.61, 0.53);
mat.roughness = 0.25;`],
        ['titanium', 'Titanium', `
mat.metallic = 1.0;
mat.albedo = vec3(0.62, 0.58, 0.54);
mat.roughness = 0.42;`],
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
        ['gunmetal', 'Gunmetal', `
mat.metallic = 1.0;
mat.albedo = vec3(0.13, 0.14, 0.17);
mat.roughness = 0.3;`],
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
mat.ior = 1.0;
mat.roughness = mix(0.4, 1.0, rust);`, layers],
        ['agedCopper', 'Aged copper', `
float drips = layers(hit.point * vec3(3.0, 0.8, 3.0)) + 0.5 * layers(hit.point * 11.0);
float patina = smoothstep(-0.35, 0.45, drips);
mat.metallic = 1.0 - patina;
mat.albedo = mix(vec3(0.62, 0.3, 0.2), vec3(0.16, 0.4, 0.33), patina);
mat.ior = 1.0;
mat.roughness = mix(0.4, 0.95, patina);`, layers],
    ]],
    ['Plastic and rubber', [
        ['glossyPlastic', 'Glossy plastic', `
mat.albedo = vec3(0.72, 0.04, 0.03);
mat.ior = 1.5;
mat.roughness = 0.12;`],
        ['satinPlastic', 'Satin plastic', `
mat.albedo = vec3(0.05, 0.32, 0.26);
mat.ior = 1.5;
mat.roughness = 0.35;`],
        ['mattePlastic', 'Matte plastic', `
mat.albedo = vec3(0.85, 0.42, 0.05);
mat.ior = 1.5;
mat.roughness = 0.6;`],
        ['blackPlastic', 'Glossy black plastic', `
mat.albedo = vec3(0.012);
mat.ior = 1.5;
mat.roughness = 0.04;`],
        ['tintedAcrylic', 'Tinted acrylic', `
mat.transmission = 1.0;
mat.ior = 1.49;
mat.roughness = 0.0;
mat.transmissionColor = vec3(0.98, 0.507, 0.379);
mat.absorption = 1.0;`],
        ['frostedAcrylic', 'Frosted acrylic', `
mat.transmission = 1.0;
mat.ior = 1.49;
mat.roughness = 0.25;
mat.transmissionColor = vec3(0.638, 0.819, 0.951);
mat.absorption = 0.5;`],
        ['milkyPlastic', 'Milky plastic', `
mat.subsurface = 1.0;
mat.subsurfaceColor = vec3(0.92, 0.95, 0.96);
mat.subsurfaceRadius = vec3(0.25, 0.25, 0.22);
mat.ior = 1.5;
mat.roughness = 0.35;`],
        ['nylon', 'Nylon', `
mat.subsurface = 0.6;
mat.subsurfaceColor = vec3(0.88, 0.86, 0.79);
mat.subsurfaceRadius = vec3(0.06, 0.05, 0.04);
mat.albedo = vec3(0.82, 0.8, 0.73);
mat.ior = 1.53;
mat.roughness = 0.4;`],
        ['silicone', 'Silicone', `
mat.subsurface = 1.0;
mat.subsurfaceColor = vec3(0.35, 0.75, 0.68);
mat.subsurfaceRadius = vec3(0.08, 0.12, 0.12);
mat.ior = 1.41;
mat.roughness = 0.5;`],
        ['rubber', 'Rubber', `
mat.albedo = vec3(0.022);
mat.ior = 1.5;
mat.roughness = 0.75;`],
        ['foam', 'Polystyrene foam', `
mat.albedo = vec3(0.86);
mat.ior = 1.3;
mat.roughness = 0.6;`, cells, raised({most: 0.034, scale: 0.5, before: 'vec3 cell = cells(p * 12.0);', height: '0.014 * (1.0 - exp(-10.0 * cell.x)) + 0.02 * (1.0 - cell.y * cell.y)'})],
    ]],
    ['Paint', [
        ['enamel', 'Gloss enamel', `
mat.albedo = vec3(0.03, 0.14, 0.32);
mat.ior = 1.5;
mat.roughness = 0.06;`],
        ['carPaint', 'Car paint', `
mat.metallic = 0.8;
mat.albedo = vec3(0.02, 0.16, 0.2);
mat.ior = 1.0;
mat.roughness = 0.5;
mat.clearcoat = 1.0;
mat.clearcoatRoughness = 0.05;`],
        ['silverPaint', 'Silver car paint', `
mat.metallic = 0.85;
mat.albedo = vec3(0.5, 0.51, 0.53);
mat.ior = 1.0;
mat.roughness = 0.45;
mat.clearcoat = 1.0;
mat.clearcoatRoughness = 0.05;`],
        ['pearl', 'Pearl paint', `
mat.metallic = 0.6;
mat.albedo = mix(vec3(0.35, 0.25, 0.8), vec3(0.95, 0.62, 0.55), hit.facing);
mat.ior = 1.0;
mat.roughness = 0.45;
mat.clearcoat = 1.0;
mat.clearcoatRoughness = 0.1;`],
        ['glitter', 'Glitter', `
vec3 flake = cells(hit.point * 60.0);
float shine = fract(7.0 * flake.z + 1.5 * hit.facing);   // each flake catches the light at its own angle
mat.metallic = 1.0;
mat.albedo = vec3(0.95, 0.2, 0.42) * mix(0.12, 1.0, shine * shine);
mat.roughness = mix(0.15, 0.5, fract(31.0 * flake.z));`, cells],
        ['wornPaint', 'Worn paint', `
float bare = smoothstep(0.42, 0.46, layers(hit.point * 1.5) + 0.45 * layers(hit.point * 10.0));
mat.metallic = bare;
mat.albedo = mix(vec3(0.02, 0.2, 0.16), vec3(0.6), bare);
mat.ior = 1.5;
mat.roughness = mix(0.3, 0.45, bare);`, layers],
        ['oilPaint', 'Oil paint', `
float shade = hit.matID.y;
mat.albedo = mix(vec3(0.015, 0.05, 0.24), vec3(0.09, 0.3, 0.5), smoothstep(0.1, 0.8, shade));
mat.albedo = mix(mat.albedo, vec3(0.7, 0.68, 0.55), smoothstep(0.86, 1.02, shade));
mat.ior = 1.5;
mat.roughness = 0.38;`, strokes, `
// For map. shape() returns the distance to the undisplaced shape.
SDF painted(vec3 p) {
    float d = shape(p);
    if (d > 0.1) return SDF(d - 0.05, vec3(1.0));   // far from the surface: approximate
    vec2 e = vec2(0.06, 0.0);
    vec3 n = normalize(vec3(shape(p + e.xyy), shape(p + e.yxy), shape(p + e.yyx)) - d);
    vec2 paint = strokes(p, n);
    return SDF((d - 0.05 * paint.x) * 0.6, vec3(1.0, paint.y, 0.0));   // the material ID stores the shade
}`],
    ]],
    ['Glass and gems', [
        ['clearGlass', 'Clear glass', `
mat.transmission = 1.0;
mat.ior = 1.5;
mat.roughness = 0.0;`],
        ['windowGlass', 'Window glass', `
mat.transmission = 1.0;
mat.ior = 1.52;
mat.roughness = 0.0;
mat.transmissionColor = vec3(0.803, 0.942, 0.878);
mat.absorption = 0.3;`],
        ['frostedGlass', 'Frosted glass', `
mat.transmission = 1.0;
mat.ior = 1.5;
mat.roughness = 0.4;`],
        ['brownGlass', 'Brown glass', `
mat.transmission = 1.0;
mat.ior = 1.52;
mat.roughness = 0.0;
mat.transmissionColor = vec3(0.787, 0.538, 0.387);
mat.absorption = 1.2;`],
        ['bottleGlass', 'Bottle glass', `
mat.transmission = 1.0;
mat.ior = 1.5;
mat.roughness = 0.0;
mat.transmissionColor = vec3(0.415, 0.684, 0.458);
mat.absorption = 1.3;`],
        ['cobaltGlass', 'Cobalt glass', `
mat.transmission = 1.0;
mat.ior = 1.52;
mat.roughness = 0.0;
mat.transmissionColor = vec3(0.387, 0.419, 0.819);
mat.absorption = 1.3;`],
        ['smokedGlass', 'Smoked glass', `
mat.transmission = 1.0;
mat.ior = 1.52;
mat.roughness = 0.0;
mat.transmissionColor = vec3(0.538, 0.527, 0.522);
mat.absorption = 0.9;`],
        ['seaGlass', 'Sea glass', `
mat.transmission = 1.0;
mat.ior = 1.5;
mat.roughness = 0.55;
mat.transmissionColor = vec3(0.522, 0.861, 0.779);
mat.absorption = 0.7;
mat.cloudiness = 0.8;`],
        ['opal', 'Milk glass', `
mat.transmission = 1.0;
mat.ior = 1.5;
mat.roughness = 0.05;
mat.cloudiness = 6.0;`],
        ['crystal', 'Lead crystal', `
mat.transmission = 1.0;
mat.ior = 1.785;
mat.roughness = 0.0;
mat.dispersion = 0.78;`],
        ['diamond', 'Diamond', `
mat.transmission = 1.0;
mat.ior = 2.417;
mat.roughness = 0.0;
mat.dispersion = 0.36;`],
        ['ruby', 'Ruby', `
mat.transmission = 1.0;
mat.ior = 1.77;
mat.roughness = 0.0;
mat.transmissionColor = vec3(0.861, 0.375, 0.391);
mat.absorption = 1.4;`],
        ['amethyst', 'Amethyst', `
mat.transmission = 1.0;
mat.ior = 1.54;
mat.roughness = 0.0;
mat.transmissionColor = vec3(0.638, 0.472, 0.819);
mat.absorption = 1.1;`],
    ]],
    ['Liquids and ice', [
        ['water', 'Water', `
mat.transmission = 1.0;
mat.ior = 1.33;
mat.roughness = 0.0;
mat.transmissionColor = vec3(0.779, 0.923, 0.97);
mat.absorption = 0.15;`],
        ['deepWater', 'Deep water', `
mat.transmission = 1.0;
mat.ior = 1.33;
mat.roughness = 0.0;
mat.transmissionColor = vec3(0.383, 0.549, 0.638);
mat.absorption = 0.9;`],
        ['ice', 'Ice', `
float cracks = smoothstep(0.1, 0.5, layers(hit.point * 2.0));
mat.transmission = 1.0;
mat.ior = 1.31;
mat.roughness = 0.35 * cracks;
mat.transmissionColor = vec3(0.741, 0.905, 1.0);
mat.absorption = 0.5;
mat.cloudiness = 0.5;`, layers],
        ['honey', 'Honey', `
mat.transmission = 1.0;
mat.ior = 1.49;
mat.roughness = 0.0;
mat.transmissionColor = vec3(0.97, 0.712, 0.407);
mat.absorption = 1.3;
mat.cloudiness = 0.4;`],
        ['coffee', 'Coffee', `
mat.transmission = 1.0;
mat.ior = 1.33;
mat.roughness = 0.0;
mat.transmissionColor = vec3(0.497, 0.403, 0.375);
mat.absorption = 1.8;`],
        ['orangeJuice', 'Orange juice', `
mat.subsurface = 1.0;
mat.subsurfaceColor = vec3(0.95, 0.27, 0.01);
mat.subsurfaceRadius = vec3(0.15, 0.08, 0.03);
mat.ior = 1.35;
mat.roughness = 0.02;`],
        ['milk', 'Milk', `
mat.subsurface = 1.0;
mat.subsurfaceColor = vec3(0.95, 0.93, 0.87);
mat.subsurfaceRadius = vec3(0.12, 0.09, 0.05);
mat.ior = 1.35;
mat.roughness = 0.02;`],
    ]],
    ['Stone and ceramic', [
        ['plaster', 'Plaster', `
mat.albedo = vec3(0.82, 0.81, 0.78);
mat.ior = 1.0;
mat.roughness = 1.0;`],
        ['clay', 'Clay', `
mat.albedo = vec3(0.34, 0.32, 0.3);
mat.ior = 1.0;
mat.roughness = 1.0;`],
        ['terracotta', 'Terracotta', `
mat.albedo = vec3(0.56, 0.2, 0.1) * (1.0 + 0.12 * layers(hit.point * 7.0));
mat.ior = 1.0;
mat.roughness = 1.0;`, layers],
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
        ['concrete', 'Concrete', `
float grey = 0.34 + 0.05 * layers(hit.point * 3.0) + 0.03 * snoise(hit.point * 30.0);
float pit = smoothstep(0.68, 0.76, snoise(hit.point * 11.0));
mat.albedo = vec3(1.0, 0.98, 0.94) * grey * (1.0 - 0.6 * pit);
mat.ior = 1.0;
mat.roughness = 1.0;`, layers],
        ['brick', 'Brick', `
vec3 n = abs(hit.normal);
vec2 q = n.y > 0.75 ? hit.point.xz : vec2(n.x > n.z ? hit.point.z : hit.point.x, hit.point.y);
q *= vec2(3.2, 7.5);
float course = floor(q.y);
q.x += 0.5 * mod(course, 2.0);   // every other course is shifted by half a brick
vec2 edge = min(fract(q), 1.0 - fract(q)) / vec2(3.2, 7.5);
float brick = smoothstep(0.008, 0.012, min(edge.x, edge.y) + 0.003 * snoise(hit.point * 25.0));
vec3 fired = mix(vec3(0.3, 0.075, 0.04), vec3(0.5, 0.17, 0.09), random(vec2(floor(q.x), course)));
fired *= 1.0 + 0.2 * layers(hit.point * 12.0);
mat.albedo = mix(vec3(0.5, 0.47, 0.42), fired, brick);
mat.ior = 1.0;
mat.roughness = 1.0;`, `${layers}\n${random}`],
        ['slate', 'Slate', `
mat.albedo = vec3(0.065, 0.072, 0.08) * (1.0 + 0.3 * layers(hit.point * vec3(1.5, 9.0, 1.5)));
mat.ior = 1.5;
mat.roughness = 0.6;`, layers],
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
        ['jade', 'Jade', `
mat.subsurface = 1.0;
mat.subsurfaceColor = mix(vec3(0.1, 0.42, 0.2), vec3(0.45, 0.72, 0.45), 0.5 + 0.5 * layers(hit.point * 1.6));
mat.subsurfaceRadius = vec3(0.05, 0.12, 0.06);
mat.ior = 1.6;
mat.roughness = 0.15;`, layers],
    ]],
    ['Ground', [
        ['snow', 'Snow', `
mat.subsurface = hit.bounce == 0 ? 0.4 : 0.0;   // light only travels inside where the camera sees it
mat.subsurfaceColor = vec3(0.94, 0.965, 0.99);
mat.subsurfaceRadius = vec3(0.05, 0.07, 0.11);   // blue travels furthest
mat.albedo = vec3(0.91, 0.935, 0.965);
mat.ior = 1.31;
mat.roughness = 0.8;
// A few grains sparkle. They glow for the camera only, so they don't light anything.
float sparkle = smoothstep(0.7, 0.85, snoise(hit.point * 70.0)) * max(hit.normal.y + 0.3, 0.0);
if (hit.bounce == 0) mat.emission = vec3(6.0 * sparkle);`, '', raised({most: 0.08, height: '0.03 + 0.03 * snoise(p * 1.7) + 0.012 * snoise(p * 5.0) + 0.007 * snoise(p * 19.0) + 0.003 * snoise(p * 60.0)'})],
        ['sand', 'Sand', `
mat.albedo = vec3(0.62, 0.45, 0.27) * (1.0 + 0.28 * snoise(hit.point * 90.0));
mat.ior = 1.5;
mat.roughness = 0.9;`, layers, raised({most: 0.02, height: '0.014 * sin(24.0 * p.y + 5.0 * p.x + 3.0 * layers(p * 1.2)) + 0.004 * snoise(p * 60.0)'})],
        ['soil', 'Soil', `
float clump = 0.5 + 0.5 * layers(hit.point * 9.0);
mat.albedo = mix(vec3(0.045, 0.026, 0.016), vec3(0.15, 0.09, 0.055), clump);
mat.ior = 1.0;
mat.roughness = 1.0;`, layers, raised({most: 0.06, scale: 0.45, height: '0.045 * abs(layers(p * 5.0)) + 0.016 * layers(p * 17.0) + 0.004 * snoise(p * 60.0)'})],
        ['asphalt', 'Asphalt', `
float stone = smoothstep(0.05, 0.14, hit.matID.y), shade = hit.matID.z;
mat.albedo = mix(vec3(0.018), vec3(0.05 + 0.16 * shade * shade), stone);
mat.ior = 1.5;
mat.roughness = 0.75;`, cells, raised({most: 0.012, before: 'vec3 cell = cells(p * 15.0);', height: '0.012 * smoothstep(0.02, 0.3, cell.x)', id: 'vec3(1.0, cell.x, cell.z)'})],
        ['charcoal', 'Charcoal', `
mat.albedo = vec3(0.02);
mat.ior = 1.6;
mat.roughness = 0.5;`, cells, raised({most: 0.035, scale: 0.45, before: 'float crack = cells(p * vec3(4.0, 2.2, 4.0) + 0.2 * snoise(p * 5.0)).x;', height: '0.03 * smoothstep(0.0, 0.1, crack) + 0.004 * snoise(p * vec3(50.0, 6.0, 50.0))'})],
    ]],
    ['Wood and cardboard', [
        ['oak', 'Oak', `
vec3 p = hit.point * vec3(1.0, 0.12, 1.0) + vec3(1.7, 0.0, 0.6);   // the grain runs upward
float rings = 7.0 * length(p.xz) + 0.6 * snoise(p * 1.3);
float ring = pow(fract(rings), 2.0);
float pores = smoothstep(0.35, 0.8, snoise(hit.point * vec3(45.0, 3.0, 45.0)));
mat.albedo = mix(vec3(0.56, 0.36, 0.18), vec3(0.34, 0.18, 0.075), ring) * (1.0 - 0.45 * pores * ring);
mat.ior = 1.4;
mat.roughness = 0.55;`],
        ['walnut', 'Walnut', `
vec3 p = hit.point * vec3(1.0, 0.12, 1.0) + vec3(1.7, 0.0, 0.6);   // the grain runs upward
float rings = 7.0 * length(p.xz) + 0.6 * snoise(p * 1.3);
float ring = pow(fract(rings), 2.0);
float pores = smoothstep(0.35, 0.8, snoise(hit.point * vec3(45.0, 3.0, 45.0)));
mat.albedo = mix(vec3(0.2, 0.105, 0.052), vec3(0.075, 0.034, 0.016), ring) * (1.0 - 0.45 * pores * ring);
mat.ior = 1.4;
mat.roughness = 0.55;`],
        ['lacquer', 'Lacquered wood', `
float rings = length(hit.point.yz * vec2(1.0, 0.8) - vec2(-0.6, 0.4)) * 9.0;
rings += 0.7 * snoise(hit.point * vec3(0.5, 1.4, 1.4));
float grain = smoothstep(0.0, 1.0, fract(rings)) * (0.85 + 0.15 * snoise(hit.point * vec3(3.0, 40.0, 40.0)));
mat.albedo = mix(vec3(0.3, 0.09, 0.025), vec3(0.1, 0.022, 0.006), grain);
mat.ior = 1.0;
mat.roughness = 0.6;
mat.clearcoat = 1.0;
mat.clearcoatRoughness = 0.08;`],
        ['cardboard', 'Cardboard', `
mat.albedo = vec3(0.45, 0.29, 0.16) * (1.0 + 0.1 * snoise(hit.point * vec3(60.0, 9.0, 60.0)));
mat.ior = 1.0;
mat.roughness = 1.0;`],
    ]],
    ['Cloth', [
        ['cotton', 'Cotton', `
vec3 n = abs(hit.normal);
vec2 q = n.y > 0.75 ? hit.point.xz : vec2(n.x > n.z ? hit.point.z : hit.point.x, hit.point.y);
q = abs(sin(PI * 70.0 * q));   // 70 threads per unit
mat.albedo = vec3(0.68, 0.64, 0.56) * (0.72 + 0.4 * q.x * q.y);
mat.ior = 1.0;
mat.roughness = 1.0;`],
        ['felt', 'Felt', `
float fiber = snoise(hit.point * 14.0) * snoise(hit.point * 42.0);
mat.albedo = vec3(0.05, 0.22, 0.24) * (1.0 + 0.8 * fiber);
mat.albedo += 0.12 * pow(1.0 - hit.facing, 3.0);
mat.ior = 1.0;
mat.roughness = 1.0;`],
        ['satin', 'Satin', `
mat.albedo = vec3(0.34, 0.12, 0.2);
mat.ior = 1.0;
mat.roughness = 1.0;
mat.sheen = 1.0;
mat.sheenColor = vec3(1.0, 0.72, 0.82);
mat.sheenRoughness = 1.0;`],
        ['velvet', 'Velvet', `
float nap = snoise(hit.point * vec3(2.0, 3.0, 2.0)) + 0.5 * snoise(hit.point * 60.0);
float edge = pow(1.0 - hit.facing, 1.6);      // brighter at the edges, like velvet fibers
mat.albedo = mix(vec3(0.09, 0.002, 0.01), vec3(0.9, 0.14, 0.2), edge) * (1.0 + 0.2 * nap);
mat.ior = 1.0;
mat.roughness = 1.0;`],
    ]],
    ['Skin, wax and sponge', [
        ['lightSkin', 'Light skin', `
mat.subsurface = 0.7;
mat.subsurfaceColor = vec3(0.82, 0.58, 0.45);
mat.subsurfaceRadius = vec3(0.06, 0.03, 0.02);
mat.albedo = vec3(0.78, 0.52, 0.4);
mat.ior = 1.4;
mat.roughness = 0.45;`],
        ['darkSkin', 'Dark skin', `
mat.subsurface = 0.6;
mat.subsurfaceColor = vec3(0.27, 0.17, 0.125);
mat.subsurfaceRadius = vec3(0.06, 0.03, 0.02);
mat.albedo = vec3(0.13, 0.07, 0.048);
mat.ior = 1.4;
mat.roughness = 0.42;`],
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
        ['sponge', 'Sponge', `
mat.albedo = vec3(0.85, 0.58, 0.13) * mix(0.45, 1.0, smoothstep(0.0, 0.5, hit.matID.y));   // darker inside the holes
mat.ior = 1.0;
mat.roughness = 1.0;`, '', raised({most: 0, scale: 0.4, before: 'float hole = max(smoothstep(0.15, 0.6, snoise(p * 6.0)), smoothstep(0.1, 0.5, snoise(p * 13.0 + 7.0)));', height: '-0.07 * hole', id: 'vec3(1.0, 1.0 - hole, 0.0)'})],
    ]],
    ['Emission', [
        ['hotIron', 'Hot iron', `
float heat = smoothstep(0.55, 2.3, hit.point.y + 0.18 * layers(hit.point * 2.5));
mat.metallic = 1.0;
mat.albedo = vec3(0.2);
mat.roughness = 0.6;
mat.emission = mix(vec3(0.0), vec3(3.4, 0.5, 0.04), heat * heat * heat);`, layers],
        ['lava', 'Lava', `
float crack = 1.0 - abs(layers(hit.point * 1.7));
mat.albedo = vec3(0.03);
mat.ior = 1.0;
mat.roughness = 0.9;
mat.emission = vec3(9.0, 1.3, 0.1) * pow(crack, 22.0);`, layers],
        ['paperLantern', 'Paper lantern', `
mat.albedo = vec3(0.8, 0.7, 0.55);
mat.ior = 1.0;
mat.roughness = 1.0;
mat.emission = vec3(0.75, 0.36, 0.12) * mix(0.3, 1.0, hit.facing);`],
    ]],
];

const file = name => 'study-' + name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());

export const studies = groups.map(([group, list]) => ({
    group,
    list: list.map(([name, title, lines, helpers, surface = '']) => {
        const code = material(name, lines, helpers);
        return {image: file(name), title, code: code + (surface && `\n${surface}`), scene: ball(code, surface && {map: relief(surface)})};
    }),
}));

export const images = Object.fromEntries(studies.flatMap(({list}) => list).map(({image, title, scene}) =>
    [image, {scene, width: 1000, height: 1000, alt: `The shader ball in ${title.toLowerCase()}.`}]));
