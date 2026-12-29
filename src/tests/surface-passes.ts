import {createRenderer, type RenderOptions, type RenderPasses} from '../path-marcher.js';
import {completeRender} from './complete-render';

const BALL = [-0.9, 0.2, 0];
// A unit ball beside a box, with sky between them. The scene's own passes are the place where
// rays land and which shape it is, which says what the angle and distance there must be.
const scene: NonNullable<RenderOptions['scene']> = {
    map: `SDF map(vec3 p) {
        SDF ball = SDF(sdSphere(p - vec3(${BALL.map(v => v.toFixed(2))}), 1.0), vec3(1));
        float box = sdBox(p - vec3(1.4, 0, -1), vec3(0.8));
        if (box < ball.dist) return SDF(box, vec3(2));
        return ball;
    }`,
    getMaterial: `Material getMaterial(Hit hit) {
        Material mat = newMaterial(); mat.ior = 1.0;
        mat.albedo = hit.matID.x == 1.0 ? vec3(0.8, 0.4, 0.2) : vec3(0.1, 0.3, 0.6);
        return mat;
    }`,
    environment: 'vec3 environment(vec3 d) { return vec3(1.0 + d.y); }',
    aovs: {
        place: 'vec3 place(Hit hit) { return hit.point; }',
        kind: '// float kind of thing\nfloat kind(Hit hit) { return hit.matID.x; }',
    },
    camera: {position: [0.6, 0.8, 5], lookAt: [0.1, 0, 0], focalLength: 40, sensorHeight: 24, fStop: 0},
};
const STANDARD = ['beauty', 'albedo', 'normal', 'averageDepth'] as const;
const EVERY = [...STANDARD, 'place', 'kind'] as const;
const NUMBERS = {beauty: 4, albedo: 4, normal: 4, averageDepth: 1, place: 3, kind: 1};
const pick = (passes: RenderPasses, name: typeof EVERY[number]) => name === 'place' || name === 'kind' ? passes.aovs[name] : passes[name];

function expectSame(label: string, actual: ArrayLike<number> | undefined, expected: ArrayLike<number> | undefined, tolerance = 0) {
    if (!actual || !expected || actual.length !== expected.length) throw Error(`${label}: received ${actual?.length} values, expected ${expected?.length}`);
    for (let i = 0; i < expected.length; i++) {
        if (actual[i] !== expected[i] && !(Math.abs(actual[i] - expected[i]) <= tolerance)) throw Error(`${label}: value ${i} is ${actual[i]}, expected ${expected[i]}`);
    }
}

export async function testSurfacePasses(gl: WebGL2RenderingContext) {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const settings: RenderOptions = {scene, maxSamples: 6, tileSize: 13, passes: [...EVERY]};
    async function render(options: Partial<RenderOptions> = {}) {
        const renderer = createRenderer(gl.canvas, {...settings, ...options});
        try {
            await completeRender(renderer);
            return options.onTile ? undefined! : renderer.readPasses();
        } finally {
            renderer.dispose();
        }
    }
    const withScene = (changes: Partial<typeof scene>, options: Partial<RenderOptions> = {}) =>
        render({...options, scene: {...scene, ...changes}});

    /** Compare color, angle and distance with the places where rays landed, and count the kinds of pixel. */
    function checkPlaces(label: string, {albedo, normal, averageDepth, aovs}: RenderPasses, camera = scene.camera!) {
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
                near('sky distance', averageDepth![pixel], Infinity);
                for (const image of [albedo!, normal!]) for (let c = 0; c < 3; c++) near('sky', image[at + c], 0, 0);
                near('sky kind', aovs.kind[pixel], 0, 0);
                continue;
            }
            // Samples that landed on nothing count as zero, so divide by the share that landed.
            const place = [0, 1, 2].map(c => aovs.place[pixel * 3 + c] / landed), kind = aovs.kind[pixel] / landed;
            near('distance', averageDepth![pixel], place.reduce((sum, v, i) => sum + (v - from[i]) * away[i] / length, 0));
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

    // The other passes leave beauty alone, and each is the same however the work is divided or combined.
    const beautyOnly = await render({passes: ['beauty']});
    expectSame('beauty beside other passes', whole.beauty, beautyOnly.beauty, 1e-5);
    if (EVERY.some(name => name !== 'beauty' && pick(beautyOnly, name))) throw Error('Received passes that nobody asked for');
    for (const name of EVERY) expectSame(`${name} alone`, pick(await render({passes: [name]}), name), pick(whole, name), 1e-5);
    for (const [label, options] of Object.entries({'one tile': {tileSize: 64}, serial: {progressive: false}})) {
        const other = await render(options);
        for (const name of EVERY) expectSame(`${label}, ${name}`, pick(other, name), pick(whole, name), 1e-5);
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
                    const count = NUMBERS[name];
                    expectSame(`tile ${name}`, pick(tile, name)!.subarray(i * count, (i + 1) * count), pick(whole, name)!.subarray(pixel * count, (pixel + 1) * count), 1e-5);
                }
            }
        }});
        if (tiles !== 9 || seenPixels.some(count => count !== 1)) throw Error(`${tiles} tiles didn't cover the image once`);
    }

    // Callbacks may stop the render, and nothing is kept once tiles are handed over.
    let handed = 0;
    const stopped = createRenderer(gl.canvas, {...settings, progressive: false, maxSamples: 1, onTile: () => { handed++; stopped.dispose(); }});
    stopped.step();
    if (handed !== 1) throw Error(`${handed} tiles after stopping at the first`);
    const handing = createRenderer(gl.canvas, {...settings, onTile: () => {}});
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
    expectError(() => handing.readPasses(), /onTile takes the passes/);
    handing.dispose();
    expectError(() => createRenderer(gl.canvas, {...settings, passes: undefined, onTile: () => {}}), /onTile needs passes/);
    const withLabels = (aovs: Record<string, string>, passes: string[] = []) => () => createRenderer(gl.canvas, {...settings, passes, scene: {...scene, aovs}}).dispose();
    const float = (name: string) => `float ${name}(Hit hit) { return 1.0; }`;
    expectError(withLabels({}, ['place']), /"place" is not available. Choose from beauty, albedo, alpha, normal, averageDepth, .*, transmission$/);
    expectError(withLabels({dust: float('dust')}, ['dusk']), /"dusk" is not available. Choose from .*, dust$/);
    expectError(withLabels({dust: float('grit')}), /aovs.dust: expected a function such as float dust\(Hit hit\)/);
    expectError(withLabels({'my-dust': float('dust')}), /"my-dust" is not a valid GLSL name/);
    for (const name of ['beauty', 'depth', 'alpha', 'diffuse', 'specular']) expectError(withLabels({[name]: float(name)}), /is the name of a standard pass/);
    const wide = {tint: 'vec3 tint(Hit hit) { return hit.matID; }', slope: 'vec2 slope(Hit hit) { return hit.normal.xy; }'};
    expectError(withLabels(wide, ['tint', 'slope']), /share four numbers a pixel, but these need 5: tint \(3\), slope \(2\)/);
    // Labels that aren't asked for don't count toward the four.
    withLabels(wide, ['slope'])();

    // Glass is described as itself, in white. Metal keeps its color, and light from below the surface counts.
    const material = (lines: string) => ({getMaterial: `Material getMaterial(Hit hit) { Material mat = newMaterial(); mat.ior = 1.0; mat.albedo = vec3(0.8, 0.4, 0.2); ${lines} return mat; }`});
    const middlePixel = (Math.floor(height / 2) * width + Math.floor(width * 0.35)), middle = middlePixel * 4;
    const kinds: [string, string, number[]][] = [
        ['glass', 'mat.transmission = 1.0; mat.ior = 1.5;', [1, 1, 1]],
        ['metal', 'mat.metallic = 1.0;', [0.8, 0.4, 0.2]],
        ['wax', 'mat.subsurface = 0.5; mat.subsurfaceColor = vec3(0.2, 0.6, 0.4); mat.subsurfaceRadius = vec3(0.1);', [0.5, 0.5, 0.3]],
    ];
    for (const [label, lines, color] of kinds) {
        const {albedo, normal, aovs} = await withScene(material(lines), {maxSamples: 2});
        expectSame(`${label} color`, albedo!.subarray(middle, middle + 4), [...color, 1], 1e-4);
        expectSame(`${label} angle`, normal!.subarray(middle, middle + 3), BALL.map((v, c) => aovs.place[middlePixel * 3 + c] - v), 4e-3);
    }

    // Reflections inside cloudy glass don't count as the first landing again.
    const glass = (cloudiness: number) => withScene({
        ...material(`mat.transmission = 1.0; mat.ior = 1.5; mat.cloudiness = ${cloudiness.toFixed(1)};`),
    });
    const clear = await glass(0), cloudy = await glass(4);
    for (const name of EVERY) if (name !== 'beauty') expectSame(`cloudy glass ${name}`, pick(cloudy, name), pick(clear, name), 1e-5);

    // The scene's own passes can read textures and shapes. Numbers that aren't finite count as zero.
    const textures = {tone: {data: new Uint8Array([51, 102, 153, 255]), width: 1, height: 1, format: 'rgba8' as const}};
    const {aovs} = await withScene({textures, aovs: {
        paint: 'vec2 paint(in Hit hit) { return texture(tone, vec2(0.5)).rg; }',
        gap: 'float gap(Hit hit) { return map(hit.point).dist + 0.5; }',
        broken: 'float broken(Hit hit) { return sqrt(-1.0 - hit.facing); }',
    }}, {passes: ['gap', 'broken', 'paint']});
    expectSame('texture in a pass', aovs.paint.subarray(middlePixel * 2, middlePixel * 2 + 2), [0.2, 0.4], 2e-3);
    expectSame('shape in a pass', aovs.gap.subarray(middlePixel, middlePixel + 1), [0.5], 2e-3);
    if (aovs.broken.some(v => v !== 0)) throw Error('A number that is not finite got through');

    // The images take texture units, which leaves fewer for the scene.
    const room = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) - 2;
    const fill = (count: number) => Object.fromEntries(Array.from({length: count}, (_, i) => [`t${i}`, textures.tone]));
    const {albedo} = await withScene({textures: fill(room - 3)}, {maxSamples: 1});
    if (albedo!.every(v => v === 0)) throw Error('Nothing landed beside a full set of textures');
    expectError(() => createRenderer(gl.canvas, {...settings, scene: {...scene, textures: fill(room - 2)}}), /room for \d+ in a scene with these passes/);
    if (gl.getError() !== gl.NO_ERROR) throw Error('Surface passes raised a WebGL error');
    return `Color, angle, distance and the scene's own passes match where rays landed (${JSON.stringify(seen)}), through a lens and in a flat view, and leave beauty unchanged. Tiles handed over add up to the whole image.`;
}
