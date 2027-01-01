import {createRenderer, type RenderOptions, type RenderProgress} from '../path-marcher.js';

const scene: RenderOptions['scene'] = {
    map: 'SDF map(vec3 p) { return SDF(sdSphere(p, 1.0), vec3(0)); }',
    environment: 'vec3 environment(vec3 d) { return d.y > 0.0 ? vec3(1.6, 0.8, 0.4) : vec3(0.0, 0.1, 0.4); }',
};
const makeCanvas = (width = 24, height = 16) => Object.assign(document.createElement('canvas'), {width, height});

/** The pixels of the canvas, as they are in a saved file. */
function look(canvas: HTMLCanvasElement) {
    const context = Object.assign(document.createElement('canvas'), {width: canvas.width, height: canvas.height}).getContext('2d')!;
    context.drawImage(canvas, 0, 0);
    return context.getImageData(0, 0, canvas.width, canvas.height).data;
}

async function expectError(run: () => unknown, pattern: RegExp) {
    let message = 'no error';
    try {
        await run();
    } catch (error) {
        message = error instanceof Error ? error.message : String(error);
    }
    if (!pattern.test(message)) throw Error(`Expected ${pattern}, received "${message}"`);
}

function expectSame(label: string, actual: ArrayLike<number>, expected: ArrayLike<number>, tolerance = 0) {
    if (actual.length !== expected.length) throw Error(`${label}: received ${actual.length} values, expected ${expected.length}`);
    for (let i = 0; i < expected.length; i++) if (!(Math.abs(actual[i] - expected[i]) <= tolerance)) throw Error(`${label}: value ${i} is ${actual[i]}, expected ${expected[i]}`);
}

/** render() draws everything, hands over the passes, cleans up, and leaves the picture on the canvas. */
async function testRender() {
    const canvas = makeCanvas(), renderer = createRenderer(canvas, {scene, maxSamples: 6, tileSize: 10, passes: ['beauty', 'normal']});
    const rendering = renderer.render();
    if (renderer.render() !== rendering) throw Error('A second render() started over');
    const passes = await rendering, picture = look(canvas);
    if (passes.width !== 24 || passes.height !== 16 || passes.samples !== 6 || !passes.beauty || !passes.normal) throw Error(`Wrong passes: ${Object.keys(passes)}, ${passes.samples} samples`);
    if (picture.every((value, i) => i < 4 || value === picture[i % 4])) throw Error('The canvas holds no picture');

    // The same as calling step() until it's done.
    const other = makeCanvas(), stepped = createRenderer(other, {scene, maxSamples: 6, tileSize: 10, passes: ['beauty', 'normal']});
    while (!stepped.step()) await new Promise(resolve => setTimeout(resolve));
    expectSame('beauty of render()', passes.beauty!, stepped.readPasses().beauty!);
    expectSame('canvas of render()', picture, look(other));
    stepped.dispose();

    // What needs the GPU's memory says why it can't work any more, but changed light can still be shown.
    await expectError(() => renderer.readPasses(), /render\(\) has finished and cleaned up. It returns the passes/);
    await expectError(() => renderer.step(), /render\(\) has finished/);
    renderer.present(new Float32Array(passes.beauty!.length));
    if (!look(canvas).every((value, i) => value === (i % 4 === 3 ? 255 : 0))) throw Error('Black light was not shown');
    renderer.present(passes.beauty!);
    expectSame('picture shown again', look(canvas), picture);
    await expectError(() => renderer.present(new Float32Array(4 * 24 * 8), {height: 8}), /after render\(\), pass the light of the whole canvas/);
    renderer.dispose();

    // Without any passes, there is still something to read: the size and the samples.
    const {samples, beauty} = await createRenderer(canvas, {scene, maxSamples: 3}).render();
    if (samples !== 3 || beauty) throw Error(`A render without passes gave ${samples} samples`);

    // It ends when something goes wrong, and frees the canvas for the next one.
    const stopped = createRenderer(canvas, {scene, maxSamples: 6, tileSize: 10});
    const ending = stopped.render();
    stopped.dispose();
    const reason: unknown = await ending.catch(error => error);
    // The name tells a render that was stopped on purpose from one that failed.
    if (!(reason instanceof Error && reason.name === 'AbortError' && /dispose\(\) stopped the render/.test(reason.message))) throw Error(`A render that dispose() stopped ended with ${reason}`);
    const failing = createRenderer(canvas, {scene, maxSamples: 6, passes: ['beauty'], exportEvery: 2, onExport() { throw Error('disk full'); }});
    await expectError(() => failing.render(), /^disk full$/);
    if ((await failing.render().catch(error => error)).name !== 'Error') throw Error('A render that failed has the name of one that was stopped');
    await expectError(() => failing.step(), /disposed/);
    await createRenderer(canvas, {scene, maxSamples: 6, tileSize: 10}).render();
    expectSame('picture after failures', look(canvas), picture);
}

/** `done` only grows and ends at 1. `sweeps` follows how often the picture as a whole was drawn, whatever the order. */
async function testProgress() {
    const canvas = makeCanvas(32, 32);
    // Half of the picture is an even sky, which is clean early.
    const halfClean = {...scene, camera: {position: [0, 1.2, 4] as [number, number, number], lookAt: [0, 1.2, 0] as [number, number, number]}};
    for (const [label, options, last] of [
        ['progressive', {maxSamples: 20}, 20], ['tile by tile', {maxSamples: 20, progressive: false}, 20],
        ['adaptive', {maxSamples: 200, minSamples: 16}, 200], ['adaptive, tile by tile', {maxSamples: 200, minSamples: 16, progressive: false}, 200],
    ] as [string, RenderOptions, number][]) {
        const seen: RenderProgress[] = [];
        await createRenderer(canvas, {scene: halfClean, tileSize: 16, ...options, onProgress: progress => seen.push(progress)}).render();
        for (const [i, {done, sweeps}] of seen.entries()) {
            const before = seen[i - 1] ?? {done: 0, sweeps: 0};
            if (!(done >= before.done && done <= 1 && Number.isInteger(sweeps) && sweeps >= before.sweeps)) throw Error(`${label}: progress went from ${JSON.stringify(before)} to ${JSON.stringify(seen[i])}`);
        }
        const end = seen[seen.length - 1];
        if (end.done !== 1 || (last === 20 ? end.sweeps !== 20 : end.sweeps < 16 || end.sweeps > last)) throw Error(`${label}: ended with ${JSON.stringify(end)}`);
        const middle = seen[seen.length >> 1];
        if (last === 20 && Math.abs(middle.sweeps - 10) > 2) throw Error(`${label}: ${middle.sweeps} of 20 sweeps halfway`);
    }
}

/** A hidden page gets no frames, and its timers come once a second at most. render() needs neither there, and gives the same picture. */
async function testHiddenPage() {
    const saved: unknown[] = [];
    const options: RenderOptions = {
        scene, maxSamples: 96, minSamples: 32, tileSize: 16, passes: ['beauty'], exportEvery: 32,
        onExport: ({samples}) => new Promise<void>(resolve => queueMicrotask(() => resolve(void saved.push(samples)))),
    };
    const canvas = makeCanvas(32, 32), shown = await createRenderer(canvas, options).render(), exports = saved.splice(0);
    const {setTimeout: timer, requestAnimationFrame: frame} = window;
    let frames = 0;
    Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'hidden'});
    window.requestAnimationFrame = () => ++frames;
    window.setTimeout = ((run: () => void, ms = 0) => timer(run, Math.max(ms, 1000))) as typeof setTimeout;
    try {
        // The wait for the GPU reads a pixel of its own, which is freed with everything else.
        const gl = canvas.getContext('webgl2')!, own = {made: 0, freed: 0};
        gl.createRenderbuffer = () => (own.made++, WebGL2RenderingContext.prototype.createRenderbuffer.call(gl));
        gl.deleteRenderbuffer = buffer => (own.freed++, WebGL2RenderingContext.prototype.deleteRenderbuffer.call(gl, buffer));
        const hidden = await createRenderer(canvas, options).render();
        delete (gl as Partial<WebGL2RenderingContext>).createRenderbuffer;
        delete (gl as Partial<WebGL2RenderingContext>).deleteRenderbuffer;
        if (own.made !== 1 || own.freed !== 1) throw Error(`A hidden render made ${own.made} pixels of its own to wait on, and freed ${own.freed}`);
        if (frames) throw Error(`render() asked for ${frames} frames in a hidden page, where none come`);
        expectSame('beauty in a hidden page', hidden.beauty!, shown.beauty!);
        expectSame('exports in a hidden page', saved as number[], exports as number[]);

        // dispose() stops it there as well, also while an export takes its time.
        let stuck!: ReturnType<typeof createRenderer>;
        stuck = createRenderer(canvas, {...options, onExport: () => new Promise(() => queueMicrotask(() => stuck.dispose()))});
        await expectError(() => stuck.render(), /dispose\(\) stopped the render/);
        const lost = makeCanvas(), ending = createRenderer(lost, {scene, maxSamples: 64, tileSize: 8}).render();
        lost.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
        await expectError(() => ending, /WebGL context lost during render/);
    } finally {
        delete (document as {visibilityState?: string}).visibilityState;
        Object.assign(window, {setTimeout: timer, requestAnimationFrame: frame});
    }
    if (document.visibilityState !== 'visible') throw Error('The page stayed hidden for the tests after this one');
}

/** step() beside render() only moves it along, and render() ends with the reason when an export fails later or the context is lost. */
async function testInterruptions() {
    const canvas = makeCanvas(), options: RenderOptions = {scene, maxSamples: 6, tileSize: 10, passes: ['beauty']};
    const alone = await createRenderer(canvas, options).render();
    const both = createRenderer(canvas, options), rendering = both.render();
    for (let done = false; !done;) {
        // render() may get to the end first, and then step() says so.
        try { done = both.step(); } catch (error) { if (!/render\(\) has finished/.test(String(error))) throw error; done = true; }
        await new Promise(resolve => setTimeout(resolve));
    }
    expectSame('beauty with step() beside render()', (await rendering).beauty!, alone.beauty!);

    const late = createRenderer(canvas, {...options, exportEvery: 2, onExport: async () => { await new Promise(resolve => setTimeout(resolve, 5)); throw Error('disk full'); }});
    await expectError(() => late.render(), /^disk full$/);
    await expectError(() => late.step(), /disposed/);

    // This canvas can't be used again.
    const lost = makeCanvas(), losing = createRenderer(lost, {scene, maxSamples: 64, tileSize: 8}), ending = losing.render();
    lost.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
    await expectError(() => ending, /WebGL context lost during render/);
    expectSame('beauty after another canvas lost its context', (await createRenderer(canvas, options).render()).beauty!, alone.beauty!);
}

/** The renderer makes the context and sets the size, so that a page only needs a canvas. */
async function testCanvas(gl: WebGL2RenderingContext) {
    await expectError(() => createRenderer(gl as unknown as HTMLCanvasElement), /needs a canvas/);
    const flat = makeCanvas();
    flat.getContext('2d');
    await expectError(() => createRenderer(flat), /a canvas without another kind of context/);
    const careless = makeCanvas();
    careless.getContext('webgl2');
    await expectError(() => createRenderer(careless), /without preserveDrawingBuffer/);

    const canvas = makeCanvas(5, 5);
    createRenderer(canvas, {stereo: {layout: 'side-by-side', width: 48, height: 20}}).dispose();
    if (canvas.width !== 48 || canvas.height !== 20) throw Error(`The canvas of a side-by-side image has ${canvas.width} × ${canvas.height} pixels`);
    const region = {x: 24, y: 0, width: 24, height: 20, fullWidth: 48, fullHeight: 20};
    createRenderer(canvas, {stereo: {layout: 'side-by-side', width: 48, height: 20}, region}).dispose();
    if (Number(canvas.width) !== 24) throw Error(`The canvas of a region is ${canvas.width} pixels wide`);
}

/** Names from version 0.6 and before stop the render and say what to use now. */
async function testOldNames(canvas: HTMLCanvasElement) {
    const material = (line: string) => ({scene: {getMaterial: `Material getMaterial(Hit hit) { Material m = newMaterial(); ${line} return m; }`}});
    const cases: [object, RegExp][] = [
        [{scene: {touchingGlass: false}}, /scene.touchingGlass.*disableContactTracing/],
        [{displayTransform: 'vec3 displayTransform(vec4 hdr) { return vec3(placeInImage(), 0.0); }'}, /is now imageUV/],
        [{samples: 8}, /^samples is now maxSamples/],
        [{bounceLimits: {rouletteDepth: 2}}, /bounceLimits.rouletteDepth is now minBounces/],
        [{marchLimits: {}}, /^marchLimits is now rayMarching/],
        [{rayMarching: {cutFaceReach: 8}}, /^rayMarching.cutFaceReach is now cellWallReach/],
        [{presentation: {}}, /^presentation is gone. Pass displayTransform/],
        [{printView: {}}, /^printView is gone. stereo/],
        [{samplesPerDraw: 8}, /^samplesPerDraw is gone/],
        [{defines: {DEBUG_DRAW_NORMALS: true}}, /^defines.DEBUG_DRAW_NORMALS is now debugView: 'normals'/],
        [{scene: {surfaceMaterial: ''}}, /surfaceMaterial is now getMaterial/],
        [{scene: {nextCutFace: ''}}, /nextCutFace is now nextCellWall/],
        [{scene: {map: 'SDF map(vec3 p) { return SDF(float(MAX_DIST), vec3(0)); }'}}, /MAX_DIST is now MAX_DISTANCE/],
        [material('m.specularTint = vec3(1.0);'), /specularTint is now specularColor/],
        [material('m.roughnessX = 0.5;'), /A Material has no roughnessX. roughness and anisotropy set it/],
        [material('m.absorptionCoefficient = 1.0;'), /absorptionCoefficient is now absorption. transmissionColor/],
        [material('m = newMaterial(hit.matID);'), /newMaterial\(\) takes no material ID/],
        [material('m.albedo = m.matID;'), /Use hit.matID/],
        [{scene: {getMaterial: 'Material getMaterial(vec3 id, int steps, float facing, vec3 point, vec3 normal) { return newMaterial(); }'}}, /needs the form Material getMaterial\(Hit hit\)/],
        [{scene: {nextCellWall: 'float nextCutFace(vec3 p, vec3 d) { return 1.0; }'}}, /nextCutFace is now nextCellWall/],
        [{displayTransform: 'vec3 displayTransform(vec4 hdr) { return vec3((gl_FragCoord.xy + uRegionCorner) / uFullSize, 0.0); }'}, /imageUV\(\)/],
    ];
    for (const [options, pattern] of cases) await expectError(() => createRenderer(canvas, options).dispose(), pattern);
    return cases.length;
}

/** A name that isn't a setting, such as a misspelled one, stops the render and says which names there are. */
async function testUnknownNames(canvas: HTMLCanvasElement) {
    const region = {x: 0, y: 0, width: 8, height: 8, fullWidth: 16, fullHeight: 8};
    const cases: [object, RegExp][] = [
        [{maxSample: 8}, /^maxSample is not a setting. Did you mean maxSamples\? createRenderer takes scene, maxSamples, /],
        [{scene: {mapp: ''}}, /^scene.mapp is not a setting. Did you mean map\? scene takes map, /],
        [{scene: {camera: {fstop: 2}}}, /^camera.fstop is not a setting. Did you mean fStop\? camera takes position, /],
        [{scene: {lights: [{type: 'sun', direction: [0, 1, 0], radus: 1}]}}, /^lights\[0\].radus is not a setting. A sun light takes type, direction, angle, emission, feather, visible$/],
        [{scene: {lights: [{type: 'sun', direction: [0, 1, 0], emission: [1, 1, 1]}, {type: 'sphere', position: [0, 2, 0], radus: 1}]}}, /^lights\[1\].radus is not a setting. Did you mean radius\? A sphere light takes /],
        [{scene: {fog: {density: 1, fallof: 1}}}, /^fog.fallof is not a setting. Did you mean falloff\? fog takes density, /],
        [{scene: {bounds: {maximum: [1, 1, 1]}}}, /^bounds.maximum is not a setting. bounds takes min, max$/],
        [{scene: {textures: {paint: {data: new Uint8Array(4), width: 1, height: 1, format: 'rgba8', wraps: 'repeat'}}}}, /^textures.paint.wraps is not a setting. Did you mean wrap\? textures.paint takes data, /],
        [{rayMarching: {maxStep: 8}}, /^rayMarching.maxStep is not a setting. Did you mean maxSteps\? rayMarching takes maxSteps, /],
        [{stereo: {layout: 'side-by-side', interAxial: 1}}, /^stereo.interAxial is not a setting. Did you mean interaxial\? A side-by-side image takes layout, /],
        [{stereo: {layout: 'quilt', display: 'go', squeeze: true}}, /^stereo.squeeze is not a setting. A quilt image takes layout, /],
        [{stereo: {layout: 'sidebyside'}}, /^stereo.layout must be lenticular, quilt or side-by-side, received sidebyside/],
        [{region: {...region, fullwidth: 16}}, /^region.fullwidth is not a setting. Did you mean fullWidth\? region takes x, /],
        // An old name still says what to use now.
        [{stereo: {layout: 'lenticular', width: 6}}, /^stereo.width is now printWidth/],
        [{rayMarching: {cutFaceReach: 8, maxStep: 8}}, /^rayMarching.cutFaceReach is now cellWallReach/],
    ];
    for (const [options, pattern] of cases) await expectError(() => createRenderer(canvas, options).dispose(), pattern);
    // A setting that is left undefined counts as left out.
    createRenderer(canvas, {maxSample: undefined, scene: {camera: {fstop: undefined}}} as object).dispose();
    return cases.length - 3;
}

export async function testRendering(gl: WebGL2RenderingContext) {
    await testRender();
    await testProgress();
    await testHiddenPage();
    await testInterruptions();
    await testCanvas(gl);
    const names = await testOldNames(gl.canvas as HTMLCanvasElement), unknown = await testUnknownNames(gl.canvas as HTMLCanvasElement);
    if (gl.getError() !== gl.NO_ERROR) throw Error('render() raised a WebGL error');
    return `render() gives the passes and the same picture as step(), cleans up, reports its progress, goes on in a hidden page, and ends with the reason when it's stopped. The canvas needs no setup, ${names} old names say what to use now, and ${unknown} misspelled names say which names there are.`;
}
