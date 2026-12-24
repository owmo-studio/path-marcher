import {createRenderer, type RenderOptions, type RenderOutputs} from '../path-marcher.js';
import {completeRender} from './complete-render';

const BALL = [-0.9, 0.2, 0];
// A unit ball beside a box, with sky between them. The custom output is the place where rays land,
// which says what the angle and distance there must be.
const scene: NonNullable<RenderOptions['scene']> = {
    map: `SDF map(vec3 p) {
        SDF ball = SDF(sdSphere(p - vec3(${BALL.map(v => v.toFixed(2))}), 1.0), vec3(1));
        float box = sdBox(p - vec3(1.4, 0, -1), vec3(0.8));
        if (box < ball.dist) return SDF(box, vec3(2));
        return ball;
    }`,
    surfaceMaterial: `Material getMaterial(Hit hit) {
        Material mat = newMaterial(hit.matID);
        mat.albedo = hit.matID.x == 1.0 ? vec3(0.8, 0.4, 0.2) : vec3(0.1, 0.3, 0.6);
        return mat;
    }`,
    environment: 'vec3 environment(vec3 d) { return vec3(1.0 + d.y); }',
    customOutput: 'vec4 customOutput(Hit hit) { return vec4(hit.point, hit.matID.x); }',
    camera: {position: [0.6, 0.8, 5], lookAt: [0.1, 0, 0], focalLength: 40, sensorHeight: 24, fStop: 0},
};
const EVERY = ['light', 'albedo', 'normal', 'depth', 'custom'] as const;

function expectSame(label: string, actual: ArrayLike<number> | undefined, expected: ArrayLike<number> | undefined, tolerance = 0) {
    if (!actual || !expected || actual.length !== expected.length) throw Error(`${label}: received ${actual?.length} values, expected ${expected?.length}`);
    for (let i = 0; i < expected.length; i++) {
        if (actual[i] !== expected[i] && !(Math.abs(actual[i] - expected[i]) <= tolerance)) throw Error(`${label}: value ${i} is ${actual[i]}, expected ${expected[i]}`);
    }
}

export async function testSurfaceOutputs(gl: WebGL2RenderingContext) {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const settings: RenderOptions = {scene, samples: 6, tileSize: 13, outputs: [...EVERY]};
    async function render(options: Partial<RenderOptions> = {}) {
        const renderer = createRenderer(gl, {...settings, ...options});
        try {
            await completeRender(renderer);
            return options.onTile ? undefined! : renderer.readOutputs();
        } finally {
            renderer.dispose();
        }
    }
    const withScene = (changes: Partial<typeof scene>, options: Partial<RenderOptions> = {}) =>
        render({...options, scene: {...scene, ...changes}});

    /** Compare color, angle and distance with the places where rays landed, and count the kinds of pixel. */
    function checkPlaces(label: string, {albedo, normal, depth, custom}: RenderOutputs, camera = scene.camera!) {
        const from = camera.position!, to = camera.lookAt!;
        const away = to.map((v, i) => v - from[i]), length = Math.hypot(...away);
        const seen = {ball: 0, box: 0, sky: 0, edge: 0};
        for (let pixel = 0; pixel < width * height; pixel++) {
            const at = pixel * 4, landed = albedo![at + 3];
            const near = (what: string, actual: number, expected: number, tolerance = 2e-3) => {
                if (!(actual === expected || Math.abs(actual - expected) <= tolerance)) throw Error(`${label}: ${what} at pixel ${pixel} is ${actual}, expected ${expected}`);
            };
            near('angle, last number', normal![at + 3], 0, 0);
            if (landed === 0) {
                seen.sky++;
                near('sky distance', depth![pixel], Infinity);
                for (const image of [albedo!, normal!, custom!]) for (let c = 0; c < 3; c++) near('sky', image[at + c], 0, 0);
                continue;
            }
            // Samples that landed on nothing count as zero, so divide by the share that landed.
            const place = [0, 1, 2].map(c => custom![at + c] / landed), kind = custom![at + 3] / landed;
            near('distance', depth![pixel], place.reduce((sum, v, i) => sum + (v - from[i]) * away[i] / length, 0));
            if (landed < 0.999) seen.edge++;
            if (Math.abs(kind - 1) < 1e-3) {
                seen.ball++;
                [0.8, 0.4, 0.2].forEach((v, c) => near('ball color', albedo![at + c], v * landed, 1e-4));
                place.forEach((v, c) => near('ball angle', normal![at + c], (v - BALL[c]) * landed, 4e-3));
            } else if (Math.abs(kind - 2) < 1e-3) {
                seen.box++;
                [0.1, 0.3, 0.6].forEach((v, c) => near('box color', albedo![at + c], v * landed, 1e-4));
            }
        }
        for (const [kind, count] of Object.entries(seen)) if (count < 10) throw Error(`${label}: only ${count} ${kind} pixels`);
        return seen;
    }

    const whole = await render();
    const seen = checkPlaces('pinhole', whole);
    const views: Record<string, Partial<NonNullable<typeof scene.camera>>> = {lens: {fStop: 0.5, sceneUnit: 0.1}, 'flat view': {orthoScale: 4}};
    for (const [label, change] of Object.entries(views)) {
        const camera = {...scene.camera!, ...change};
        checkPlaces(label, await withScene({camera}), camera);
    }

    // The other outputs leave the light alone, and each is the same however the work is divided or combined.
    const lightOnly = await render({outputs: ['light']});
    expectSame('light beside other outputs', whole.light, lightOnly.light, 1e-5);
    if (Object.keys(lightOnly).some(key => ['albedo', 'normal', 'depth', 'custom'].includes(key))) throw Error('Received outputs that nobody asked for');
    for (const name of EVERY) expectSame(`${name} alone`, (await render({outputs: [name]}))[name], whole[name], 1e-5);
    for (const [label, options] of Object.entries({'one tile': {tileSize: 64}, serial: {progressive: false}})) {
        const other = await render(options);
        for (const name of EVERY) expectSame(`${label}, ${name}`, other[name], whole[name], 1e-5);
    }

    // Tiles handed over as they finish add up to the same images.
    for (const progressive of [true, false]) {
        const seenPixels = new Uint8Array(width * height);
        let tiles = 0;
        await render({progressive, onTile: tile => {
            tiles++;
            if (tile.samples !== 6 || tile.tiles.length !== 1) throw Error('A tile came before it was finished');
            for (let i = 0; i < tile.width * tile.height; i++) {
                const pixel = (tile.y + Math.floor(i / tile.width)) * width + tile.x + i % tile.width;
                seenPixels[pixel]++;
                for (const name of EVERY) {
                    const count = name === 'depth' ? 1 : 4;
                    expectSame(`tile ${name}`, tile[name]!.subarray(i * count, (i + 1) * count), whole[name]!.subarray(pixel * count, (pixel + 1) * count), 1e-5);
                }
            }
        }});
        if (tiles !== 9 || seenPixels.some(count => count !== 1)) throw Error(`${tiles} tiles didn't cover the image once`);
    }

    // Callbacks may stop the render, and nothing is kept once tiles are handed over.
    let handed = 0;
    const stopped = createRenderer(gl, {...settings, progressive: false, samples: 1, onTile: () => { handed++; stopped.dispose(); }});
    stopped.step();
    if (handed !== 1) throw Error(`${handed} tiles after stopping at the first`);
    const handing = createRenderer(gl, {...settings, onTile: () => {}});
    const messageOf = (run: () => unknown) => {
        try {
            run();
        } catch (error) {
            return (error as Error).message;
        }
        return 'no error';
    };
    const expectError = (run: () => unknown, pattern: RegExp) => {
        const message = messageOf(run);
        if (!pattern.test(message)) throw Error(`Expected ${pattern}, received "${message}"`);
    };
    expectError(() => handing.readOutputs(), /onTile takes the outputs/);
    handing.dispose();
    expectError(() => createRenderer(gl, {...settings, outputs: undefined, onTile: () => {}}), /onTile needs outputs/);
    expectError(() => createRenderer(gl, {...settings, scene: {...scene, customOutput: undefined}}), /needs a customOutput function/);

    // Glass is described as itself, in white. Metal keeps its color, and light from below the surface counts.
    const material = (lines: string) => ({surfaceMaterial: `Material getMaterial(Hit hit) { Material mat = newMaterial(hit.matID); mat.albedo = vec3(0.8, 0.4, 0.2); ${lines} return mat; }`});
    const middle = (Math.floor(height / 2) * width + Math.floor(width * 0.35)) * 4;
    const kinds: [string, string, number[]][] = [
        ['glass', 'mat.transmission = 1.0; mat.ior = 1.5;', [1, 1, 1]],
        ['metal', 'mat.metallic = 1.0;', [0.8, 0.4, 0.2]],
        ['wax', 'mat.subsurface = 0.5; mat.subsurfaceColor = vec3(0.2, 0.6, 0.4); mat.subsurfaceRadius = vec3(0.1);', [0.5, 0.5, 0.3]],
    ];
    for (const [label, lines, color] of kinds) {
        const {albedo, normal, custom} = await withScene(material(lines), {samples: 2});
        expectSame(`${label} color`, albedo!.subarray(middle, middle + 4), [...color, 1], 1e-4);
        expectSame(`${label} angle`, normal!.subarray(middle, middle + 3), BALL.map((v, c) => custom![middle + c] - v), 4e-3);
    }

    // Reflections inside cloudy glass don't count as the first landing again.
    const glass = (cloudiness: number) => withScene({
        ...material(`mat.transmission = 1.0; mat.ior = 1.5; mat.cloudiness = ${cloudiness.toFixed(1)};`),
    });
    const clear = await glass(0), cloudy = await glass(4);
    for (const name of ['albedo', 'normal', 'depth', 'custom'] as const) expectSame(`cloudy glass ${name}`, cloudy[name], clear[name], 1e-5);

    // The custom output can read textures and the scene's own shapes. Numbers that aren't finite count as zero.
    const textures = {tone: {data: new Uint8Array([51, 102, 153, 255]), width: 1, height: 1, format: 'rgba8' as const}};
    const {custom} = await withScene({textures, customOutput: 'vec4 customOutput(Hit hit) { return vec4(texture(tone, vec2(0.5)).rg, map(hit.point).dist + 0.5, sqrt(-1.0 - hit.facing)); }'});
    expectSame('custom output with a texture', custom!.subarray(middle, middle + 4), [0.2, 0.4, 0.5, 0], 2e-3);

    // The images take texture units, which leaves fewer for the scene.
    const room = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) - 2;
    const fill = (count: number) => Object.fromEntries(Array.from({length: count}, (_, i) => [`t${i}`, textures.tone]));
    const {albedo} = await withScene({textures: fill(room - 3)}, {samples: 1});
    if (albedo!.every(v => v === 0)) throw Error('Nothing landed beside a full set of textures');
    expectError(() => createRenderer(gl, {...settings, scene: {...scene, textures: fill(room - 2)}}), /room for \d+ in a scene with these outputs/);
    if (gl.getError() !== gl.NO_ERROR) throw Error('Surface outputs raised a WebGL error');
    return `Color, angle, distance and custom values match where rays landed (${JSON.stringify(seen)}), through a lens and in a flat view, and leave the light unchanged. Tiles handed over add up to the whole image.`;
}
