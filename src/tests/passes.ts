import {createRenderer, type RenderOptions, type RenderPasses} from '../path-marcher.js';
import {completeRender} from './complete-render';

// A lit ball under a sky brighter than a display can show, so the light runs from 0 to well above 1.
const scene: RenderOptions['scene'] = {
    map: 'SDF map(vec3 p) { return SDF(sdSphere(p, 1.0), vec3(0)); }',
    environment: 'vec3 environment(vec3 d) { return d.y > 0.0 ? vec3(6.0, 3.0, 1.5) : vec3(0.0, 0.1, 0.4); }',
};
// The plain display clips at 1, so what it shows can be worked out from the light.
const plain = {displayTransform: 'vec3 displayTransform(vec4 hdr) { return vec3(hdr.rg, hdr.a); }'};
// A finish that uses the facing total, the pixel's place and its neighbors.
const finish = {
    displayTransform: 'vec3 displayTransform(vec4 hdr) { return hdr.rgb / (1.0 + hdr.rgb) * (0.6 + 0.4 * hdr.a) + 0.1 * fract(gl_FragCoord.xyx / 7.0); }',
    postShader: `layout(location = 0) out vec4 out_rgba;
    void main() {
        ivec2 pixel = ivec2(gl_FragCoord.xy);
        out_rgba = 0.5 * texelFetch(uTexture, pixel, 0) + 0.5 * texelFetch(uTexture, min(pixel + 5, textureSize(uTexture, 0) - 1), 0);
    }`,
};

function expectSame(label: string, actual: ArrayLike<number>, expected: ArrayLike<number>, tolerance = 0) {
    if (actual.length !== expected.length) throw Error(`${label}: received ${actual.length} values, expected ${expected.length}`);
    for (let i = 0; i < expected.length; i++) {
        if (!(Math.abs(actual[i] - expected[i]) <= tolerance)) throw Error(`${label}: value ${i} is ${actual[i]}, expected ${expected[i]}`);
    }
}

function expectError(run: () => unknown, pattern: RegExp) {
    let message = 'no error';
    try {
        run();
    } catch (error) {
        message = error instanceof Error ? error.message : String(error);
    }
    if (!pattern.test(message)) throw Error(`Expected ${pattern}, received "${message}"`);
}

export async function testPasses(gl: WebGL2RenderingContext) {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const settings: RenderOptions = {scene, maxSamples: 6, tileSize: 13, passes: ['beauty'], ...plain};
    const canvas = () => {
        const rgba = new Uint8Array(width * height * 4);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
        return rgba;
    };
    async function render(options: Partial<RenderOptions> = {}, use?: (renderer: ReturnType<typeof createRenderer>) => void) {
        const renderer = createRenderer(gl.canvas, {...settings, ...options});
        try {
            await completeRender(renderer);
            const image = canvas();
            use?.(renderer);
            return image;
        } finally {
            renderer.dispose();
        }
    }
    const crop = (light: Float32Array, area: {x: number; y: number; width: number; height: number}) => {
        const part = new Float32Array(area.width * area.height * 4);
        for (let row = 0; row < area.height; row++) {
            const start = ((area.y + row) * width + area.x) * 4;
            part.set(light.subarray(start, start + area.width * 4), row * area.width * 4);
        }
        return part;
    };

    // The light explains the canvas, and keeps what the canvas can't show.
    let whole!: RenderPasses;
    const image = await render({}, renderer => { whole = renderer.readPasses(); });
    const light = whole.beauty!;
    if (whole.width !== width || whole.height !== height || whole.samples !== 6) throw Error('Wrong size or sample count');
    expectSame('canvas', image, image.map((_, i) => i % 4 === 3 ? 255 : Math.min(1, Math.max(0, light[[0, 1, 3][i % 4] + i - i % 4])) * 255), 1);
    if (!light.some((v, i) => i % 4 === 0 && v === 6)) throw Error('Light above 1 was lost');
    if (!light.some((v, i) => i % 4 === 3 && v > 0.9)) throw Error('The facing total was lost');

    // Asking for the light doesn't change the picture, and the tiles don't change the light.
    expectSame('picture without passes', await render({passes: undefined}), image);
    for (const [label, options] of Object.entries({'one tile': {tileSize: 64}, serial: {progressive: false}, 'serial, one tile': {progressive: false, tileSize: 64}})) {
        await render(options, renderer => expectSame(label, renderer.readPasses().beauty!, light, 1e-5));
    }

    const areas = [{x: 0, y: 0, width, height: 9}, {x: 0, y: 9, width: 17, height: height - 9}, {x: 17, y: 9, width: width - 17, height: height - 9}];
    await render(finish, renderer => {
        const shown = canvas();
        // Regions match the whole image.
        for (const area of areas) expectSame('region', renderer.readPasses(area).beauty!, crop(light, area));
        expectSame('region to the far corner', renderer.readPasses({x: 20, y: 25}).beauty!, crop(light, {x: 20, y: 25, width: width - 20, height: height - 25}));

        // The same light gives the same picture, whole or in regions, and changed light changes it.
        renderer.present(new Float32Array(light.length));
        if (canvas().every((v, i) => v === shown[i])) throw Error('Presenting black changed nothing');
        renderer.present(light);
        expectSame('presented whole', canvas(), shown);
        renderer.present(new Float32Array(light.length));
        for (const area of areas) renderer.present(crop(light, area), area);
        expectSame('presented in regions', canvas(), shown);
        if (!renderer.step()) throw Error('Presenting light restarted the render');
        expectSame('after another step', canvas(), shown);

        expectError(() => renderer.readPasses({x: 1, width}), /readPasses: the region .* doesn't fit/);
        expectError(() => renderer.readPasses({y: 0.5}), /readPasses: the region/);
        expectError(() => renderer.present(light, {width: 2, height: 2}), /present: 2 × 2 pixels need a Float32Array of 16 values/);
    });

    // Partway through, each tile holds its last finished sweep and says how many samples that is.
    const after = new Map<number, Float32Array>([[0, new Float32Array(light.length)]]);
    for (const samples of [1, 2, 4]) await render({maxSamples: samples}, renderer => after.set(samples, renderer.readPasses().beauty!));
    const counts = new Set<string>();
    let queued = 0;
    const partial = createRenderer(gl.canvas, {...settings, onProgress: () => queued++});
    try {
        const deadline = performance.now() + 60_000;
        for (;;) {
            const done = partial.step();
            const passes = partial.readPasses();
            for (const {samples, ...area} of passes.tiles) {
                expectSame(`tile with ${samples} samples`, crop(passes.beauty!, area), crop(samples === 6 ? light : after.get(samples)!, area), 1e-5);
            }
            if (passes.samples !== Math.min(...passes.tiles.map(tile => tile.samples))) throw Error('Wrong fewest samples');
            counts.add([...new Set(passes.tiles.map(tile => tile.samples))].join());
            if (done) break;
            if (performance.now() > deadline) throw Error('Render did not complete');
            await new Promise(resolve => setTimeout(resolve));
        }
    } finally {
        partial.dispose();
    }
    if (queued !== 9 * 6) throw Error(`Reading changed the schedule: ${queued} samples`);
    for (const expected of ['1,0', '2,1', '4,2', '6,4', '6']) if (!counts.has(expected)) throw Error(`Never saw tiles with ${expected} samples: ${[...counts]}`);
    expectError(() => partial.readPasses(), /disposed/);
    expectError(() => partial.present(light), /disposed/);

    // Light can be shown without keeping any.
    await render({passes: undefined}, renderer => {
        expectError(() => renderer.readPasses(), /passes: \['beauty'\]/);
        renderer.present(light);
        expectSame('presented without passes', canvas(), image);
    });
    expectError(() => createRenderer(gl.canvas, {...settings, passes: ['noise']}), /passes: "noise" is not available. Choose from beauty, albedo, alpha, normal, averageDepth, .*, transmission$/);
    if (gl.getError() !== gl.NO_ERROR) throw Error('Passes raised a WebGL error');
    return 'The light matches the canvas, keeps values above 1 and the facing total, reads whole, in regions and partway, and comes back to the same picture.';
}
