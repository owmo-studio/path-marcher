import {createRenderer, type RenderOptions, type RenderPasses} from '../path-marcher.js';
import {makeShaders} from '../ts/shaders';
import {completeRender} from './complete-render';
import {fresnelReflectance} from './dielectric-interface';

type Scene = NonNullable<RenderOptions['scene']>;

const CLEAR = 'mat.transmission = 1.0; mat.ior = 1.5; mat.roughness = 0.0;';
const WHITE = 'mat.albedo = vec3(1.0);';
const box = (size: number, y = 0.49) => `sdBox(p - vec3(0.0, ${y}, 0.0), vec3(${size.toFixed(2)}))`;
const halfUnitCells = `vec4 nextCellWall(vec3 point, vec3 direction) {
    vec2 cell = point.xz / 0.5, along = mix(direction.xz, vec2(1e-7), lessThan(abs(direction.xz), vec2(1e-7)));
    vec2 far = max((mix(floor(cell), ceil(cell), step(0.0, along)) * 0.5 - point.xz) / along, 0.0);
    return far.x < far.y ? vec4(1, 0, 0, far.x) : vec4(0, 0, 1, far.y);
}`;
const half = 'dot(p - vec3(0.0, 0.5, 0.0), vec3(0.6, 0.64, 0.48))';

/** Shapes from the bottom up, each with its material. Every shape is joined to those before it. */
function join(shapes: [distance: string, material: string][], more: Partial<Scene> = {}): Partial<Scene> {
    return {
        map: `SDF map(vec3 p) {
            SDF scene = SDF(${shapes[0][0]}, vec3(0));
            ${shapes.slice(1).map(([distance], i) => `scene = opUnion(scene, SDF(${distance}, vec3(${i + 1})));`).join('\n            ')}
            return scene;
        }`,
        getMaterial: `Material getMaterial(Hit hit) {
            Material mat = newMaterial(); mat.ior = 1.0;
            int shape = int(hit.matID.x + 0.5);
            ${shapes.map(([, material], i) => `if (shape == ${i}) { ${material} }`).join('\n            ')}
            return mat;
        }`,
        environment: 'vec3 environment(vec3 direction) { return vec3(1.0); }',
        camera: {position: [1.6, 1.7, 2.6], lookAt: [0, 0.4, 0], focalLength: 50, sensorHeight: 24, fStop: 0},
        ...more,
    };
}

async function render(gl: WebGL2RenderingContext, scene: Partial<Scene>, options: Partial<RenderOptions> = {}): Promise<RenderPasses> {
    const renderer = createRenderer(gl.canvas, {maxSamples: 24, tileSize: 32, passes: ['beauty'], maxBounces: 512, ...options, scene});
    try {
        await completeRender(renderer);
        return renderer.readPasses();
    } finally {
        renderer.dispose();
    }
}

/** Mean of each channel. */
function mean({beauty}: RenderPasses) {
    const sums = [0, 0, 0];
    beauty!.forEach((value, i) => { if (i % 4 < 3) sums[i % 4] += value * 4 / beauty!.length; });
    return sums;
}

function expectNear(label: string, actual: number, expected: number, tolerance: number) {
    if (!(Math.abs(actual - expected) <= tolerance)) throw Error(`${label} is ${actual}, expected ${expected}`);
}

// Shapes that absorb nothing disappear under an even white sky, however light gets through them.
async function testEvenLight(gl: WebGL2RenderingContext) {
    const block: [string, string][] = [['p.y', WHITE], [box(0.5), CLEAR]];
    const scenes: Record<string, Partial<Scene>> = {
        'a block in the floor': join(block),
        'a block on the floor': join([block[0], [box(0.5, 0.5), CLEAR]]),
        'a floor over a ball': join([['sdSphere(p - vec3(0.0, 0.5, 0.0), 0.6)', CLEAR], block[0]]),
        'a floor that is partly glass': join([['max(p.y, -0.4 - p.y)', `${WHITE} mat.transmission = 0.5; mat.ior = 1.4; mat.roughness = 0.3;`], block[1]]),
        'a glowing floor': join([['p.y', 'mat.albedo = vec3(0.0); mat.emission = vec3(1.0);'], block[1]]),
        'ice in a drink': join([...block, [box(0.4), 'mat = newMaterial(); mat.transmission = 1.0; mat.ior = 1.33; mat.cloudiness = 2.0;'],
            [`sdBox(p - vec3(0.1, 0.7, 0.1), vec3(0.15))`, `${CLEAR} mat.ior = 1.31; mat.roughness = 0.3;`], ['sdSphere(p - vec3(-0.15, 0.4, 0.1), 0.12)', WHITE]], {bounds: {max: [Infinity, 1.1, Infinity]}}),
        'a prism in two halves': join([block[0], [`max(${box(0.5)}, ${half})`, `${CLEAR} mat.dispersion = 1.0;`], [`max(${box(0.5)}, -(${half}))`, `${CLEAR} mat.ior = 1.7; mat.dispersion = 0.5;`]]),
        // Blocks of different glass, height and place. Cell walls cut them all, and each starts again from one.
        'a grid of blocks': join([['max(p.y, -0.4 - p.y)', WHITE], ['0.0', `${CLEAR} mat.ior = 1.3 + 0.2 * hit.matID.y;`]], {
            map: `SDF map(vec3 p) {
                vec2 cell = floor(p.xz / 0.5), q = p.xz - 0.5 * (cell + 0.5);
                float kind = mod(cell.x + 2.0 * cell.y + 30.0, 3.0), top = 0.2 + 0.1 * mod(5.0 * cell.x + 3.0 * cell.y + 80.0, 4.0);
                float block = max(max(abs(p.x), abs(p.z)) - 1.5, max(p.y - top, -0.01 - p.y));
                if (kind < 0.5) block = max(block, length(q) - 0.2);
                return opUnion(SDF(max(p.y, -0.4 - p.y), vec3(0)), SDF(block, vec3(1.0, kind, 0.0)));
            }`,
            nextCellWall: halfUnitCells,
        }),
    };
    const found: string[] = [];
    for (const [label, scene] of Object.entries(scenes)) {
        const light = mean(await render(gl, scene));
        light.forEach((value, c) => expectNear(`Light on ${label}, channel ${c},`, value, 1, 0.01));
        found.push(light[1].toFixed(3));
    }
    const [without] = mean(await render(gl, {...scenes['a block in the floor'], disableContactTracing: true}));
    if (!(without < 0.95)) throw Error(`Without contact tracing, the block should be dark. Its light is ${without}`);
    return `Light on eight scenes that should come out at 1: ${found.join(', ')} (without contact tracing, the first is ${without.toFixed(3)}).`;
}

/** Share of light that gets through surfaces with these reflectances, one behind another. */
const through = (reflectances: number[]) => reflectances.reduce(({t, r}, next) => {
    const back = 1 / (1 - r * next);
    return {t: t * (1 - next) * back, r: r + t * t * next * back};
}, {t: 1, r: 0}).t;

// Glass on water, seen at an angle, over a small light straight ahead. Flat sheets don't turn light that gets through, so
// how much of it arrives can be worked out. They lie at a slant to every axis, where badly measured normals would show.
async function testSheets(gl: WebGL2RenderingContext) {
    const found: string[] = [], up = [1, 4, 8], side = [4, 7, -4], height = `dot(p, vec3(${up})) / 9.0`;
    for (const [degrees, overlap, ior] of [[40, 0, 1.33], [40, 0.3, 1.33], [70, 0.01, 1.33], [40, 0, 1.5]]) {
        const angle = degrees * Math.PI / 180, inGlass = Math.asin(Math.sin(angle) / 1.5), inWater = Math.asin(Math.sin(angle) / ior);
        const expected = through([fresnelReflectance(Math.cos(angle), 1.5), fresnelReflectance(Math.cos(inGlass), ior / 1.5), fresnelReflectance(Math.cos(inWater), 1 / ior)]);
        const [x, y, z] = up.map((value, i) => (value * Math.cos(angle) + side[i] * Math.sin(angle)) / 9);
        const [actual] = mean(await render(gl, join([
            [`max(${height} - ${(overlap - 1).toFixed(2)}, -2.0 - ${height})`, `${CLEAR} mat.ior = ${ior.toFixed(2)};`], [`abs(${height} + 0.5) - 0.5`, CLEAR],
        ], {
            environment: `vec3 environment(vec3 direction) { return vec3(length(direction + vec3(${x}, ${y}, ${z})) < 0.01 ? 1.0 : 0.0); }`,
            camera: {position: [4 * x, 4 * y, 4 * z], lookAt: [0, 0, 0], orthoScale: 1, focalLength: 50, sensorHeight: 24, fStop: 0},
        }), {maxSamples: 64}));
        expectNear(`Light through sheets at ${degrees} degrees, ${overlap} into each other,`, actual, expected, 0.004);
        found.push(`${actual.toFixed(4)} of ${expected.toFixed(4)}`);
    }
    return `Light through two sheets: ${found.join(', ')}.`;
}

// Cutting a piece of tinted, frosted glass in two changes nothing, and neither does joining it with something else in reach.
async function testCut(gl: WebGL2RenderingContext) {
    const glass = 'mat.transmission = 1.0; mat.ior = 1.5; mat.transmissionColor = vec3(0.4, 0.8, 1.0); mat.roughness = 0.4;';
    const lamp: Partial<Scene> = {
        environment: 'vec3 environment(vec3 direction) { return vec3(0.1); }',
        lights: [{type: 'sphere', position: [1.2, 2.2, 1.0], radius: 0.6, emission: [20, 20, 20]}],
    };
    const floor: [string, string] = ['p.y', 'mat.albedo = vec3(0.7, 0.6, 0.5);'], options = {maxSamples: 96};
    const whole = mean(await render(gl, join([floor, [box(0.5, 0.52), glass]], lamp), options));
    const cut = mean(await render(gl, join([floor, [box(0.5, 0.52), glass], [`max(${box(0.5, 0.52)}, ${half})`, glass]], lamp), options));
    cut.forEach((value, c) => expectNear(`Light on cut glass, channel ${c},`, value, whole[c], 0.02 * whole[c]));

    // Two shapes with one material ID are one piece. Another ID would put a coat between them.
    const coated = `${glass} mat.clearcoat = 1.0;`, halves = join([floor, [box(0.5, 0.52), coated], [`max(${box(0.5, 0.52)}, ${half})`, coated]], lamp);
    const single = mean(await render(gl, join([floor, [box(0.5, 0.52), coated]], lamp), options));
    const joined = mean(await render(gl, {...halves, map: halves.map!.replace('vec3(2)', 'vec3(1)')}, options));
    joined.forEach((value, c) => expectNear(`Light on two shapes with one ID, channel ${c},`, value, single[c], 0.002 * single[c]));

    // The light passes split what the paths find.
    const wet = join([floor, [box(0.5), glass], [box(0.4), `${CLEAR} mat.ior = 1.33;`]], lamp), light = ['background', 'diffuse', 'specular', 'transmission'] as const;
    const one = await render(gl, wet, {maxSamples: 8, passes: ['beauty', ...light]});
    one.beauty!.forEach((value, i) => {
        if (i % 4 === 3) return;
        expectNear(`Sum of the light passes at value ${i}`, light.reduce((sum, name) => sum + one[name]![i], 0), value, 1e-4 * Math.max(1, value));
    });
    const change = (light: number[], from: number[]) => light.map((value, c) => `${((value / from[c] - 1) * 100).toFixed(2)}%`).join(', ');
    return `Cut glass kept its light (${change(cut, whole)}), and so did two shapes with one ID (${change(joined, single)}).`;
}

// A checkerboard of clear and tinted glass that doesn't bend light, so how much gets through can be worked out. Its material
// IDs can also change gradually. Then every cell wall is still a contact, but nothing between the walls is.
async function testCheckerboard(gl: WebGL2RenderingContext) {
    const from = [4.0, 1.7, 5.0], length = Math.hypot(...from), [x, y, z] = from.map(value => value / length), across = Math.hypot(x, z);
    const board = (drift: string, seen: string) => join([['p.z + 6.0', `mat.albedo = vec3(0.0); mat.emission = vec3(${seen});`], ['0.0', '']], {
        map: `SDF map(vec3 p) {
            vec2 cell = floor(p.xz / 0.5);
            vec3 id = vec3(1.0, mod(cell.x + cell.y + 40.0, 2.0), ${drift});
            return opUnion(SDF(p.z + 6.0, vec3(0)), SDF(sdBox(p, vec3(1.9, 0.5, 1.9)), id));
        }`,
        getMaterial: `Material getMaterial(Hit hit) {
            Material mat = newMaterial(); mat.ior = 1.0;
            if (hit.matID.x > 0.5) { mat.transmission = 1.0; mat.transmissionColor = vec3(exp(-hit.matID.y)); }
            else { mat.albedo = vec3(0.0); mat.emission = vec3(${seen}); }
            return mat;
        }`,
        environment: 'vec3 environment(vec3 direction) { return vec3(0.0); }',
        nextCellWall: halfUnitCells,
        camera: {position: [6 * x, 6 * y, 6 * z], lookAt: [0, 0, 0], orthoScale: 1, focalLength: 50, sensorHeight: 24, fStop: 0},
    });
    // Walk along straight lines through the board and add up the way through tinted cells, which leave 1 / e of the light per unit.
    const size = 64, steps = 2000, aspect = gl.drawingBufferWidth / gl.drawingBufferHeight;
    let expected = 0;
    for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
        const u = ((column + 0.5) / size - 0.5) * aspect, v = (row + 0.5) / size - 0.5;
        const start = [u * z / across - v * x * y / across, v * across, -u * x / across - v * z * y / across];
        let tinted = 0;
        for (let step = 0; step < steps; step++) {
            const way = 8 * ((step + 0.5) / steps - 0.5), [px, py, pz] = [start[0] + way * x, start[1] + way * y, start[2] + way * z];
            if (Math.max(Math.abs(px), Math.abs(pz)) < 1.9 && Math.abs(py) < 0.5) tinted += (Math.floor(px / 0.5) + Math.floor(pz / 0.5) + 40) % 2 * 8 / steps;
        }
        expected += Math.exp(-tinted) / size ** 2;
    }
    const options = {maxSamples: 32}, gradual = '0.3 * p.x + 0.2 * p.y', found: string[] = [];
    for (const drift of ['0.0', gradual]) {
        const [light] = mean(await render(gl, board(drift, '1.0'), options));
        expectNear(`Light through a checkerboard of glass with IDs of ${drift}`, light, expected, 0.001);
        found.push(light.toFixed(4));
    }
    const [even, uneven] = [mean(await render(gl, board('0.0', 'float(hit.steps)'), options))[0], mean(await render(gl, board(gradual, 'float(hit.steps)'), options))[0]];
    if (!(uneven < 1.1 * even)) throw Error(`Rays take ${uneven} steps through glass whose ID changes gradually, and ${even} steps otherwise`);
    return `Light through a checkerboard: ${found.join(' and ')} of ${expected.toFixed(4)}, after ${even.toFixed(0)} and ${uneven.toFixed(0)} steps.`;
}

// Only light inside glass sees where one shape takes the place of another. Two shapes that are hollowed out together
// would get a wall between them otherwise. Keep glass in the shader but behind the opaque floor: a box just
// behind the camera still catches secondary rays, whose glass exit normals can differ between the two shaders.
async function testHollow(gl: WebGL2RenderingContext) {
    const scene = join([['p.y', WHITE], ['0.0', 'mat.albedo = vec3(0.1, 0.2, 0.7);'], ['0.0', 'mat.albedo = vec3(0.7, 0.2, 0.1);'], ['0.0', CLEAR]], {
        map: `SDF map(vec3 p) {
            vec3 q = p - vec3(-0.3, 0.7, 0.0);
            SDF scene = opUnion(SDF(sdSphere(q, 0.6), vec3(1)), SDF(sdSphere(q - vec3(0.7, 0.0, 0.0), 0.5), vec3(2)));
            scene.dist = max(abs(scene.dist) - 0.05, q.z - 0.3);
            scene = opUnion(scene, SDF(p.y, vec3(0)));
            return opUnion(scene, SDF(sdBox(p - vec3(0.0, -4.0, 9.0), vec3(0.4)), vec3(3)));
        }`,
    });
    if (!usesContactTracing(scene)) throw Error('The hollow-shape comparison needs contact tracing');
    const on = (await render(gl, scene)).beauty!, off = (await render(gl, {...scene, disableContactTracing: true})).beauty!;
    on.forEach((value, i) => expectNear(`Light on hollow shapes at value ${i}`, value, off[i], 1e-6));
}

function usesContactTracing(scene: Partial<Scene>) {
    return makeShaders(scene).pass.draw.includes('#define KEEPS_PIECES');
}

// Scenes that can't have glass touching anything keep the simpler union.
function testWhereUsed() {
    const glass = join([['p.y', WHITE], [box(0.5), CLEAR]]);
    const cases: [string, Partial<Scene>, boolean][] = [
        ['glass', glass, true],
        ['disableContactTracing: true', {...glass, disableContactTracing: true}, false],
        ['no glass', join([['p.y', WHITE], [box(0.5), WHITE]]), false],
        ['no opUnion()', {...glass, map: 'SDF map(vec3 p) { return SDF(min(p.y, length(p) - 1.0), vec3(0)); /* opUnion */ }'}, false],
    ];
    for (const [label, scene, expected] of cases) if (usesContactTracing(scene) !== expected) throw Error(`A scene with ${label} ${expected ? 'lost track of' : 'keeps track of'} what touches`);
}

/** Glass that touches a floor, a drink or other glass. */
export async function testTouchingGlass(gl: WebGL2RenderingContext) {
    testWhereUsed();
    const reports = [await testEvenLight(gl), await testSheets(gl), await testCut(gl), await testCheckerboard(gl)];
    await testHollow(gl);
    if (gl.getError() !== gl.NO_ERROR) throw Error('Touching glass raised a WebGL error');
    return reports.join('\n');
}
