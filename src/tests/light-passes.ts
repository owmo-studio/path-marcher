import {createRenderer, type Light, type RenderOptions, type RenderPasses} from '../path-marcher.js';
import {completeRender} from './complete-render';

const LIGHT = ['background', 'emission', 'volume', 'diffuse', 'specular', 'transmission'] as const;
type LightName = typeof LIGHT[number];

// Six balls on a matte floor, seen straight from the front, with sky above.
const kinds = ['floor', 'metal', 'coat', 'cloth', 'glass', 'wax', 'glow'] as const;
// The passes that may hold light where the camera sees each of them. All but matte ones can also reflect.
const holds: Record<typeof kinds[number], LightName[]> = {
    floor: ['diffuse'], metal: ['specular'], coat: ['diffuse', 'specular'], cloth: ['diffuse', 'specular'],
    glass: ['specular', 'transmission'], wax: ['diffuse', 'specular'], glow: ['emission'],
};
const materials = {
    metal: 'mat.metallic = 1.0; mat.roughness = 0.6;',
    coat: 'mat.ior = 1.5; mat.roughness = 0.5; mat.clearcoat = 0.8;',
    cloth: 'mat.sheen = 1.0; mat.sheenRoughness = 0.6;',
    glass: 'mat.transmission = 1.0; mat.ior = 1.5; mat.roughness = 0.4;',
    wax: 'mat.subsurface = 0.8; mat.ior = 1.4; mat.subsurfaceRadius = vec3(0.3, 0.2, 0.1);',
    glow: 'mat.albedo = vec3(0.0); mat.emission = vec3(3.0, 2.0, 1.0);',
};
type Kind = keyof typeof materials;
// Balls that aren't listed are matte, like the floor. Every material at once takes minutes to compile with fog and lamps.
const balls = (list: Kind[]) => ({
    surfaceMaterial: `int kindOf(Hit hit) {
        int kind = int(hit.matID.x + 0.5);
        return ${list.map(kind => `kind == ${kinds.indexOf(kind)}`).join(' || ')} ? kind : 0;
    }
    Material getMaterial(Hit hit) {
        Material mat = newMaterial(hit.matID);
        mat.albedo = vec3(0.8, 0.5, 0.3);
        int kind = kindOf(hit);
        ${list.map(kind => `if (kind == ${kinds.indexOf(kind)}) { ${materials[kind]} }`).join('\n        ')}
        return mat;
    }`,
});
const scene: NonNullable<RenderOptions['scene']> = {
    map: `SDF map(vec3 p) {
        SDF scene = SDF(p.y + 1.6, vec3(0));
        for (int i = 0; i < 6; i++) {
            float ball = sdSphere(p - vec3(float(i % 3) * 1.6 - 1.6, float(i / 3) * 1.6 - 0.8, 0.0), 0.7);
            if (ball < scene.dist) scene = SDF(ball, vec3(i + 1));
        }
        return scene;
    }`,
    environment: 'vec3 environment(vec3 d) { return vec3(0.2, 0.3, 0.5) * (1.0 + d.y) + (dot(d, normalize(vec3(-1.0, 1.0, 1.0))) > 0.97 ? vec3(20.0) : vec3(0.0)); }',
    aovs: {kind: 'float kind(Hit hit) { return float(kindOf(hit)); }'},
    camera: {position: [0, 0.6, 8], lookAt: [0, 0.6, 0], orthoScale: 5, focalLength: 50, sensorHeight: 24, fStop: 0},
};
const drawnSun: Light = {type: 'sun', direction: [-1, 1, 1], angle: 28};
const lights: Record<string, Light[]> = {
    sky: [],
    'sphere and sun': [{type: 'sphere', position: [2, 2.6, 0], radius: 0.4, radiance: [20, 16, 12], visible: true}, {type: 'sun', direction: [1, 2, 1], angle: 5, radiance: [90, 80, 60]}],
    'panel, drawn sun': [{type: 'rect', center: [-1.5, 2.8, 1.5], u: [1, 0, 0], v: [0, 0.4, 0.8], radiance: [9, 8, 7]}, drawnSun],
    'feathered lamps': [
        {type: 'sphere', position: [0.5, 2.6, 0.5], radius: 0.6, feather: 1, radiance: [9, 8, 7], visible: true},
        {type: 'tube', from: [-2, -0.9, 2], to: [2, -0.9, 2], radius: 0.2, feather: 0.6, radiance: [6, 5, 4], visible: true},
    ],
    spot: [{type: 'spot', position: [1.5, 3.4, 3], radius: 0.3, direction: [-0.4, -1, -0.9], angle: 70, feather: 0.5, radiance: [60, 50, 40]}, drawnSun],
};
const fog = {density: 0.12, falloff: 0.2, ground: -1.6, forward: 0.4, maxScatters: 3};

type Changes = Partial<NonNullable<RenderOptions['scene']>>;

async function render(gl: WebGL2RenderingContext, changes: Changes = {}, options: Partial<RenderOptions> = {}) {
    const renderer = createRenderer(gl, {samples: 6, tileSize: 13, passes: ['beauty', ...LIGHT, 'alpha', 'kind'], ...options, scene: {...scene, ...changes}});
    try {
        await completeRender(renderer);
        return {...options.onTile ? undefined! : renderer.readPasses(), renders: renderer.renders};
    } finally {
        renderer.dispose();
    }
}

function expectNear(label: string, actual: number, expected: number, tolerance: number) {
    if (!(Math.abs(actual - expected) <= tolerance)) throw Error(`${label} is ${actual}, expected ${expected}`);
}

function expectSame(label: string, actual: Float32Array | undefined, expected: Float32Array | undefined, tolerance = 1e-4) {
    if (!actual || !expected || actual.length !== expected.length) throw Error(`${label}: received ${actual?.length} values, expected ${expected?.length}`);
    expected.forEach((value, i) => {
        if (actual[i] !== value) expectNear(`${label}: value ${i}`, actual[i], value, tolerance * Math.max(1, Math.abs(value)));
    });
}

function expectNoError(gl: WebGL2RenderingContext) {
    if (gl.getError() !== gl.NO_ERROR) throw Error('Light passes raised a WebGL error');
}

/** Check that the light passes add up to beauty, and that each is only where it belongs. Returns how much light each holds. */
function checkSum(label: string, passes: RenderPasses) {
    const held = Object.fromEntries(LIGHT.map(name => [name, 0])) as Record<LightName, number>;
    const count = passes.width * passes.height;
    for (let pixel = 0; pixel < count; pixel++) {
        const kind = passes.aovs.kind[pixel], alpha = passes.alpha![pixel];
        const allowed = alpha === 0 ? [] : alpha === 1 && Number.isInteger(kind) ? holds[kinds[kind]] : LIGHT;
        for (let c = 0; c < 3; c++) {
            let sum = 0;
            for (const name of LIGHT) {
                const value = passes[name]?.[pixel * 4 + c] ?? 0;
                if (!(value >= -1e-6)) throw Error(`${label}: ${name} is ${value} at pixel ${pixel}`);
                // Lamps in front of a surface are background, and fog is everywhere.
                if (value > 1e-5 && name !== 'volume' && name !== 'background' && !allowed.includes(name)) throw Error(`${label}: ${name} holds ${value} at pixel ${pixel}, on ${kinds[kind]}`);
                sum += value;
                held[name] += value / count;
            }
            const beauty = passes.beauty![pixel * 4 + c];
            expectNear(`${label}: the sum at pixel ${pixel}`, sum, beauty, 1e-4 * Math.max(1, beauty));
        }
        for (const name of LIGHT) if (passes[name]?.[pixel * 4 + 3]) throw Error(`${label}: ${name} has a fourth number`);
    }
    return held;
}

/** `foggy` picks the scenes with fog, which take the longest to compile. */
export async function testLightPasses(gl: WebGL2RenderingContext, foggy: boolean) {
    const cases: {light: string; air?: typeof fog; shown: Kind[]; compare?: boolean}[] = [
        {light: 'sky', shown: ['metal', 'coat', 'cloth', 'glass', 'wax', 'glow']},
        {light: 'sphere and sun', shown: ['metal', 'cloth', 'glass', 'glow'], compare: true},
        {light: 'feathered lamps', shown: ['wax', 'coat']},
        {light: 'panel, drawn sun', air: fog, shown: ['glow'], compare: true},
        {light: 'spot', air: fog, shown: ['glass']},
    ];
    for (const {light, air, shown, compare} of cases) {
        if (foggy !== Boolean(air)) continue;
        const changes = {...balls(shown), lights: lights[light], fog: air};
        const passes = await render(gl, changes);
        const held = checkSum(light, passes);
        const expected = new Set<LightName>([...holds.floor, ...shown.flatMap(kind => holds[kind]), air ? 'volume' : 'background']);
        for (const pass of expected) if (!(held[pass] > 0.001)) throw Error(`${light}: ${pass} holds no light`);
        if (passes.volume && !air) throw Error(`${light}: received volume without fog`);
        // Asking for passes doesn't change the picture.
        if (compare) expectSame(`${light}: beauty`, passes.beauty, (await render(gl, changes, {passes: ['beauty']})).beauty, 1e-5);
    }

    if (foggy) {
        expectNoError(gl);
        return 'With fog and lamps, the light passes add up to beauty and leave it unchanged.';
    }

    // A pass that the scene can't have is left out. alpha is the fourth number of albedo.
    const plain = await render(gl, {surfaceMaterial: 'Material getMaterial(Hit hit) { return newMaterial(hit.matID); }'}, {passes: [...LIGHT, 'albedo', 'alpha']});
    if (plain.emission || plain.transmission || plain.volume || !plain.diffuse || !plain.specular || !plain.background) throw Error('Wrong passes for a plain scene');
    expectSame('alpha', plain.alpha, plain.albedo!.filter((_, i) => i % 4 === 3), 0);
    expectNoError(gl);
    return 'The light passes add up to beauty, hold light only where it belongs, and leave beauty unchanged.';
}

/** A GPU that writes fewer images at once takes more renders, and gets the same passes. */
export async function testSplitRenders(gl: WebGL2RenderingContext) {
    const every = [...LIGHT, 'beauty', 'albedo', 'alpha', 'normal', 'averageDepth', 'kind'];
    const studio = {...balls(['glass', 'glow']), lights: lights['sphere and sun']};
    const read = gl.getParameter.bind(gl), most = Math.min(read(gl.MAX_DRAW_BUFFERS), read(gl.MAX_COLOR_ATTACHMENTS));
    const results: Awaited<ReturnType<typeof render>>[] = [];
    try {
        results.push(await render(gl, studio, {passes: every}));
        // Only this limit is in reach of the test. A framebuffer that turns out too large is found the same way.
        gl.getParameter = (name: number) => name === gl.MAX_DRAW_BUFFERS ? 4 : read(name);
        results.push(await render(gl, studio, {passes: every}));
        // Five light passes and beauty take two draws. A third, for the rest, stops at the first surface and doesn't count.
        expectNear('renders with four images at once', results[1].renders, 2, 0);
        if (most >= 8) expectNear('renders with eight images at once', results[0].renders, 1, 0);

        // Tiles handed over hold every pass, whichever draw it came from.
        let pixels = 0;
        await render(gl, studio, {passes: every, progressive: false, onTile: tile => {
            pixels += tile.width * tile.height;
            for (const name of ['background', 'transmission', 'normal'] as const) {
                const whole = results[1][name]!;
                expectSame(`tile ${name}`, tile[name], tile[name]!.map((_, i) =>
                    whole[((tile.y + Math.floor(i / 4 / tile.width)) * gl.drawingBufferWidth + tile.x + Math.floor(i / 4) % tile.width) * 4 + i % 4]));
            }
        }});
        expectNear('pixels handed over', pixels, gl.drawingBufferWidth * gl.drawingBufferHeight, 0);
    } finally {
        delete (gl as {getParameter?: unknown}).getParameter;
    }
    results.forEach(passes => checkSum(`${passes.renders} renders`, passes));
    for (const name of ['beauty', 'albedo', 'alpha', 'normal', 'averageDepth', ...LIGHT.filter(name => name !== 'volume')] as const) expectSame(name, results[1][name], results[0][name], 1e-3);
    expectSame('kind', results[1].aovs.kind, results[0].aovs.kind);
    expectNoError(gl);
    return `This device writes ${most} images at once, which takes ${results[0].renders} render. Limited to 4, it takes ${results[1].renders} and gets the same passes.`;
}

/**
 * Black plastic only reflects, so its light is what the specular pass of any other color should hold. This checks the
 * split of light checks and of aimed bounces, which cover matte and reflected light at once.
 */
export async function testSpecularPass(gl: WebGL2RenderingContext) {
    const plastic = (albedo: string, light: Light[]) => render(gl, {
        map: 'SDF map(vec3 p) { return SDF(sdSphere(p - vec3(0.0, 0.6, 0.0), 2.0), vec3(0)); }',
        surfaceMaterial: `Material getMaterial(Hit hit) {
            Material mat = newMaterial(hit.matID);
            mat.albedo = ${albedo}; mat.ior = 1.8; mat.roughness = 0.6; mat.clearcoat = 0.5; mat.clearcoatRoughness = 0.5;
            return mat;
        }`,
        lights: light,
    }, {samples: 512, tileSize: 64, progressive: false, passes: ['beauty', 'specular', 'background'], bounceLimits: {maxSurfaceHits: 2}});
    const mean = (values: Float32Array, c: number) => values.reduce((sum, value, i) => i % 4 === c ? sum + value * 4 / values.length : sum, 0);
    const errors: string[] = [];
    for (const [label, light] of Object.entries({'a lamp': [lights['sphere and sun'][0]], 'a drawn sun': [drawnSun], both: lights['panel, drawn sun']})) {
        const color = await plastic('vec3(0.9, 0.5, 0.1)', light), black = await plastic('vec3(0.0)', light);
        for (let c = 0; c < 3; c++) {
            const expected = mean(black.beauty!, c) - mean(black.background!, c), actual = mean(color.specular!, c);
            errors.push(`${((actual / expected - 1) * 100).toFixed(2)}%`);
            expectNear(`specular light from ${label}, channel ${c}`, actual, expected, 0.01 * expected);
        }
    }
    expectNoError(gl);
    return `The specular pass matches black plastic to within ${errors.join(', ')}.`;
}
