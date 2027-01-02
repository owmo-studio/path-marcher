// The code in the guides builds the geometry for the pictures, using the packaged SDF entry point.
// None of this module runs on the documentation site. The sliders there select finished pictures.
import * as sdf from '../../dist/sdf.js';
import {softboxes} from './ball.js';
import {start} from './start.js';
import {dial, run, still, WIDE} from './tools.js';

const first = `const floor = sdf.shape.plane();
const sphere = sdf.shape.sphere({
    position: [-0.7, 1, 0], radius: 1, matID: [1, 1, 1],
});
const box = sdf.shape.box({
    position: [1.3, 0.6, 0.5], halfSize: [0.6, 0.6, 0.6], matID: [2, 2, 2],
});

const geometry = sdf.union(floor, sdf.union(sphere, box));
const scene = sdf.compile({geometry, getMaterial, environment, lights, camera});`;

const knot = count => `const count = ${count};
const pieces = [];
for (let i = 0; i < count; i++) {
    const t = 2 * Math.PI * i / count;
    const r = 2 + Math.cos(3 * t);
    pieces.push(sdf.shape.sphere({
        position: [r * Math.cos(2 * t), 1.24 + Math.sin(3 * t), r * Math.sin(2 * t)],
        radius: 0.24,
        matID: i % 5 === 0 ? [2, 0, 0] : [3, 0, 0],
    }));
}
const geometry = sdf.union(...pieces);`;

// Composition. Keep the stone block and the brass cutter the same for all six operations.
const solids = `const marble = [1, 0, 0];
const brass = [2, 0, 0];
const block = sdf.shape.box({halfSize: [1, 1, 1], matID: marble});
const ball = sdf.shape.sphere({
    position: [0.4, 0.55, 0.8], radius: 0.85, matID: brass,
});`;

const wall = `const wall = sdf.shape.box({halfSize: [1.2, 1.5, 0.32], matID: marble});
const door = sdf.shape.box({
    halfSize: [0.75, 0.9, 0.5], position: [0, -0.9, 0],
});
const crown = sdf.shape.cylinder({
    radius: 0.75, halfHeight: 0.5, rotation: [Math.PI / 2, 0, 0],
});
const opening = sdf.union(door, crown);
const arch = sdf.subtract(wall, opening, {material: 'a'});`;
const ornament = `const stud = sdf.shape.box({
    halfSize: [0.13, 0.13, 0.05],
    rotation: [0, 0, Math.PI / 4],
    position: [0.97, 0, 0.34],
    matID: brass,
});
const trim = sdf.mirror(stud, {axis: 'x'});
const decorated = sdf.union(arch, trim);`;
const arcade = `const row = sdf.repeat(decorated, {axis: 'x', spacing: 2.5, range: [-2, 2]});
const geometry = sdf.translate(row, [0, 1.5, 0]);`;

const fin = `const fin = sdf.shape.quad({
    vertices: [[-0.6, -1], [1, -1], [0.55, 0.45], [-0.35, 1]],
    halfThickness: 0.06, matID: brass,
});`;
const mirror = {
    whole: "axis: 'x'",
    clipped: "axis: 'x', clip: true",
    spaced: "axis: 'x', clip: true, spacing: 0.4",
    shifted: "axis: 'x', clip: true, spacing: 0.4, offset: 0.35",
};

// Custom definitions. The drilled bead has a lower bound, but no upper bound at its center.
const stone = `const stone = sdf.shape.custom({
    name: 'drilledStone',
    glsl: \`SDF drilledStone(vec3 p) {
        float sphere = length(p) - 1.0;
        float hole = length(p.xz) - 0.3;
        return SDF(max(sphere, -hole), vec3(3.0, 0.0, 0.0));
    }\`,
});`;
const bead = `const bead = sdf.define({
    name: 'bead',
    params: {radius: 'float', hole: 'float', matID: 'vec3'},
    glsl: \`SDF bead(vec3 p, BeadParams a) {
        float sphere = length(p) - a.radius;
        float hole = length(p.xz) - a.hole;
        return SDF(max(sphere, -hole), a.matID);
    }\`,
    bounds: a => ({outerRadius: a.radius}),
});`;
const strands = `const beads = [];
for (let i = 0; i < 240; i++) {
    const x = i % 20;
    const z = Math.floor(i / 20);
    const radius = 0.18 + 0.06 * Math.cos(x * 0.5 + z * 0.7);
    const hole = radius * 0.4;
    const y = Math.sqrt(radius ** 2 - hole ** 2);
    beads.push(bead({
        radius, hole,
        matID: (x + z) % 6 === 0 ? [2, 0, 0] : [3, 0, 0],
        position: [(x - 9.5) * 0.5, y, (z - 5.5) * 0.5],
    }));
}
const geometry = sdf.union(...beads);`;
const shell = `const shell = sdf.define({
    name: 'shell',
    params: {shape: 'SDF', thickness: 'float'},
    glsl: \`SDF shell(vec3 p, ShellParams a) {
        float d = abs(a.shape.dist) - 0.5 * a.thickness;
        return SDF(d, a.shape.matID);
    }\`,
});`;
const twist = `const twist = sdf.define({
    type: 'transform',
    name: 'twist',
    params: {amount: 'float'},
    glsl: \`vec4 twist(vec3 p, TwistParams a, SDFBounds b) {
        float r = length(p.xz);
        if (b.hasOuterRadius) r = min(r, b.outerRadius);
        p.xz = rotate(p.xz, p.y * a.amount);
        return vec4(p, 1.0 / (1.0 + abs(a.amount) * r));
    }\`,
});`;

// A dark floor, pale veined stone, warm brass and teal ceramic. Interpolate the two finishes
// across a smooth seam, using exactly the same IDs as the hard cut.
const getMaterial = `Material getMaterial(Hit hit) {
    Material mat = newMaterial();
    float id = hit.matID.x;
    if (id < 0.5) {
        mat.albedo = vec3(0.105, 0.115, 0.13);
        mat.roughness = 0.85;
    } else if (id > 2.5) {
        mat.albedo = vec3(0.025, 0.25, 0.28);
        mat.roughness = 0.28;
    } else {
        float vein = abs(snoise(hit.point * 2.0) + 0.12 * snoise(hit.point * 9.0));
        vec3 stone = vec3(0.79, 0.74, 0.67) * (0.7 + 0.3 * smoothstep(0.0, 0.09, vein));
        mat.metallic = id - 1.0;
        mat.albedo = mix(stone, vec3(0.91, 0.55, 0.16), mat.metallic);
        mat.roughness = 0.32;
    }
    return mat;
}`;
function studio(geometry, {position = [3.2, 3, 6.5], lookAt = [0, 1.2, 0], focalLength = 48, lift = 0} = {}) {
    return sdf.compile({
        geometry: sdf.union(sdf.shape.plane(), lift ? sdf.translate(geometry, [0, lift, 0]) : geometry),
        getMaterial, lights: softboxes,
        environment: 'vec3 environment(vec3 direction) { return vec3(0.35, 0.39, 0.46); }',
        camera: {position, lookAt, focalLength},
    });
}
const shape = (code, name = 'geometry') => run(code, name, {sdf});
const composition = (code, name) => shape(`${solids}\n${code}`, name);
const arches = `${wall}\n${ornament}`;
const archView = {position: [2.5, 2.7, 7.5], lookAt: [0, 1.5, 0], lift: 1.5};
const beadView = {position: [0, 5, 4.6], lookAt: [0, 1, 0], focalLength: 54};
const {map, ...firstSettings} = start['first-light'].image.scene;

export const sdfExamples = {
    'sdf-before': `const map = \`\n${map}\`;\nconst scene = {map, getMaterial, environment, lights, camera};`,
    'sdf-material': `const getMaterial = \`\n${getMaterial}\`;`,
    'sdf-solids': solids, 'sdf-ornament': ornament, 'sdf-fin': fin,
    'sdf-bead': bead, 'sdf-shell': shell, 'sdf-twist': twist,
};

export const sdfDemos = {
    'sdf-hero': still({
        ...WIDE, code: knot(250), alt: 'A knotted loop of teal and brass spheres, crossing over itself three times.',
        scene: code => studio(shape(code), {position: [0.8, 6.7, 7], lookAt: [0, 1.2, 0.6], focalLength: 35}),
    }),
    'sdf-first': still({
        code: first, alt: 'The gold sphere and blue box from Your first scene, built with the SDF Library.',
        scene: code => run(code, 'scene', {sdf, ...firstSettings}), options: () => ({displayTransform: undefined}),
    }),
    'sdf-knot': dial({
        setting: 'count', values: [1, 10, 50, 100, 250], start: 2, code: knot,
        alt: count => count === 1 ? 'One brass sphere at the start of the curve.'
            : `${count} spheres tracing a knot, every fifth sphere brass and the others teal.`,
        scene: code => studio(shape(code), {position: [1, 9, 5.5], lookAt: [0, 1.2, 0.32], focalLength: 33}),
    }),
    'sdf-boolean': dial({
        setting: 'operation', values: ['union', 'smoothUnion', 'subtract', 'smoothSubtract', 'intersect', 'smoothIntersect'], start: 2,
        code: op => `const geometry = sdf.${op}(block, ball${op.startsWith('smooth') ? ', 0.35' : ''});`,
        alt: op => ({
            union: 'A brass sphere protrudes from a marble block.',
            smoothUnion: 'A rounded seam blends the protruding brass sphere into the block.',
            subtract: 'A brass-lined hollow cut from a marble block.',
            smoothSubtract: 'A brass-lined hollow with a rounded lip that blends into marble.',
            intersect: 'Only the overlap remains, with brass on the curve and marble on the flat faces.',
            smoothIntersect: 'The overlap with the edges between its curved and flat faces rounded off.',
        })[op],
        scene: code => studio(composition(code), {lift: 1, lookAt: [0, 1, 0.4], position: [3.3, 3.6, 6.6]}),
    }),
    'sdf-cut': dial({
        setting: 'material', values: ['surface', 'a', 'b'], start: 1,
        code: value => `const geometry = sdf.subtract(block, ball, {material: '${value}'});`,
        alt: value => ({
            surface: 'The spherical cut shows brass inside the marble block.',
            a: 'The block and the inside of the cut are both marble.',
            b: 'The entire block, including the cut, is brass.',
        })[value],
        scene: code => studio(composition(code), {lift: 1, lookAt: [0, 1, 0.25], position: [3.2, 3.6, 5.8]}),
    }),
    'sdf-arch': still({
        alt: 'An opening with a semicircular top cut through a slab of marble.', code: wall,
        scene: code => studio(composition(code, 'arch'), archView),
    }),
    'sdf-trim': still({
        alt: 'The same arch with a brass diamond on each pillar.', code: arches,
        scene: code => studio(composition(code, 'decorated'), archView),
    }),
    'sdf-mirror': dial({
        setting: 'mirror', values: ['source', ...Object.keys(mirror)], start: 2,
        code: choice => choice === 'source' ? 'const geometry = fin;' : `const geometry = sdf.mirror(fin, {${mirror[choice]}});`,
        alt: choice => ({
            source: 'One brass fin, taller on the left and wider at the base.',
            whole: 'The two complete fins overlap and form two peaks.',
            clipped: 'The mirrored right side forms a single peak at the center.',
            spaced: 'The two halves are separated by a gap of 0.4 units.',
            shifted: 'The gap moves to the right and both halves become narrower.',
        })[choice],
        scene: code => studio(composition(`${fin}\n${code}`), {position: [0, 1.3, 6], lift: 1.06, lookAt: [0, 1.06, 0]}),
    }),
    'sdf-arcade': still({
        ...WIDE, alt: 'A row of five marble arches with paired brass diamonds, seen at an angle.', code: arcade,
        scene: code => studio(composition(`${arches}\n${code}`), {position: [7, 3.7, 12], lookAt: [1, 1.2, 0], focalLength: 50}),
    }),
    'sdf-stone': still({
        code: stone, alt: 'A polished teal bead with a cylindrical hole drilled down through its center.',
        scene: code => studio(shape(code, 'stone'), {...beadView, lift: Math.sqrt(1 - 0.3 ** 2)}),
    }),
    'sdf-hole': dial({
        setting: 'hole', values: [0.1, 0.25, 0.4, 0.55, 0.7], start: 2,
        code: hole => `const geometry = bead({radius: 1, hole: ${hole}, matID: [2, 0, 0]});`,
        alt: hole => `A brass bead seen from above, with a central hole of radius ${hole}.`,
        scene: (code, hole) => studio(shape(`${bead}\n${code}`), {...beadView, lift: Math.sqrt(1 - hole ** 2)}),
    }),
    'sdf-strands': still({
        ...WIDE, code: strands, alt: 'Twelve rows of teal and brass beads in waves of changing sizes.',
        scene: code => studio(shape(`${bead}\n${code}`), {position: [1.5, 6.6, 7], lookAt: [0, 0.2, 1], focalLength: 33}),
    }),
    'sdf-section': dial({
        setting: 'thickness', values: [0.04, 0.1, 0.2, 0.35], start: 1,
        code: thickness => `const ball = sdf.shape.sphere({radius: 1, matID: [3, 0, 0]});
const hollow = shell({shape: ball, thickness: ${thickness}});
const half = sdf.shape.plane({rotation: [Math.PI / 2, 0, 0]});
const geometry = sdf.intersect(hollow, half, {material: 'a'});`,
        alt: thickness => `A teal sphere cut in half to show a wall ${thickness} units thick.`,
        scene: (code, thickness) => studio(shape(`${shell}\n${code}`), {position: [3.5, 2.8, 5.6], lift: 1 + thickness / 2}),
    }),
    'sdf-warp': dial({
        setting: 'amount', values: [0, 0.3, 0.6, 1, 1.4], start: 2,
        code: amount => `const column = sdf.shape.box({halfSize: [0.65, 1.4, 0.38], matID: [2, 0, 0]});
const geometry = twist(column, {amount: ${amount}});`,
        alt: amount => amount ? `A brass column twisted by ${amount} radians per unit of height.`
            : 'A straight brass column with a rectangular cross section.',
        scene: code => studio(shape(`${twist}\n${code}`), {lift: 1.4, position: [2.2, 2.9, 7], lookAt: [0, 1.25, 0]}),
    }),
};
