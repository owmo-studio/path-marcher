import {createRenderer, listRegions, type Renderer, type RenderOptions, type RenderRegion} from '../path-marcher.js';
import {createPassFile} from '../save-passes.js';
import {CONTEXT_ATTRIBUTES} from '../ts/context';
import {completeRender} from './complete-render';

const settings: RenderOptions = {
    maxSamples: 4, tileSize: 16,
    passes: ['beauty', 'normal', 'averageDepth'],
    scene: {
        map: 'SDF map(vec3 p) { return opUnion(SDF(p.y, vec3(1)), SDF(sdSphere(p - vec3(-0.8, 1, 0), 1.0), vec3(2))); }',
        getMaterial: 'Material getMaterial(Hit hit) { Material m = newMaterial(); m.ior = 1.0; m.albedo = 0.5 + 0.4 * sin(hit.point * 9.0); return m; }',
        camera: {position: [0, 2, 8], lookAt: [0, 1, 0], focalLength: 35, sensorHeight: 24, fStop: 0.05},
    },
    // Both depend on the place in the whole picture.
    displayTransform: 'vec3 displayTransform(vec4 hdr) { return hdr.rgb / (1.0 + hdr.rgb) * (1.0 - length(placeInImage() - 0.5)); }',
    postShader: `layout(location = 0) out vec4 out_rgba;
    void main() {
        float line = step(0.5, fract(placeInImage().x * 8.0));
        out_rgba = texelFetch(uTexture, ivec2(gl_FragCoord.xy), 0) * vec4(1.0, line, 1.0, 1.0);
    }`,
};
// Neither size divides evenly, and the regions don't line up with the tiles.
const full = {width: 57, height: 41};
const whole: RenderRegion = {x: 0, y: 0, ...full, fullWidth: full.width, fullHeight: full.height};

// One canvas for all regions in turn, as a page would use it.
const canvas = document.createElement('canvas');

async function render({region, ...options}: Partial<RenderOptions>, use?: (renderer: Renderer) => void) {
    // A region sets the size of the canvas itself.
    if (!region) Object.assign(canvas, full);
    const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES)!;
    const shown = () => {
        const pixels = new Uint8Array(canvas.width * canvas.height * 4);
        gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return pixels;
    };
    const renderer = createRenderer(canvas, {...settings, ...options, region});
    try {
        await completeRender(renderer);
        const pixels = shown();
        use?.(renderer);
        return {pixels, after: shown()};
    } finally {
        renderer.dispose();
    }
}

/** Render these parts and join them, on the canvas and in one file. */
async function join(parts: (RenderRegion | undefined)[], options: Partial<RenderOptions>, byTile: boolean) {
    const picture = new Uint8Array(full.width * full.height * 4), file = createPassFile(full);
    for (const region of parts) {
        const {x, y, width, height} = region ?? whole;
        const {pixels} = await render({...options, region, ...byTile && {onTile: tile => file.add(tile)}}, renderer => { if (!byTile) file.add(renderer.readPasses()); });
        for (let row = 0; row < height; row++) picture.set(pixels.subarray(row * width * 4, (row + 1) * width * 4), ((y + row) * full.width + x) * 4);
    }
    return {picture, file: new Uint8Array(await (await file.finish()).arrayBuffer())};
}

function expectSame(label: string, actual: ArrayLike<number>, expected: ArrayLike<number>) {
    if (actual.length !== expected.length) throw Error(`${label}: received ${actual.length} values, expected ${expected.length}`);
    let differ = 0;
    for (let i = 0; i < expected.length; i++) if (!Object.is(actual[i], expected[i])) differ++;
    if (differ) throw Error(`${label}: ${differ} of ${expected.length} values differ`);
}

function expectError(run: () => unknown, pattern: RegExp) {
    let message = 'no error';
    try { run(); } catch (error) { message = String(error); }
    if (!pattern.test(message)) throw Error(`Expected ${pattern}, received "${message}"`);
}

/** Regions of a picture, joined, are exactly the picture: on the canvas, in every pass, and in one file. */
export async function testRegions() {
    const [, , , corner] = listRegions(full, 4, 2), regions = listRegions(full, 2, 2);
    if (JSON.stringify(corner) !== JSON.stringify({...whole, x: 43, width: 14, height: 21})) throw Error(`Unexpected region: ${JSON.stringify(corner)}`);

    const cases: [string, Partial<RenderOptions>, boolean][] = [
        ['progressive', {}, false],
        ['tile by tile', {progressive: false, maxSamples: 9}, true],
        ['lenticular', {stereo: {layout: 'lenticular', printWidth: 5.7, printHeight: 4.1, dpi: 10, viewingDistance: 20, mechanicalPitch: 1.5}}, false],
        ['quilt', {stereo: {layout: 'quilt', columns: 3, rows: 1, width: full.width, height: full.height, aspect: 0.9}}, false],
    ];
    for (const [label, options, byTile] of cases) {
        const one = await join([undefined], options, byTile), joined = await join(regions, options, byTile);
        expectSame(`${label}, canvas`, joined.picture, one.picture);
        expectSame(`${label}, file`, joined.file, one.file);
    }

    // A detail of its own choice, and parts of it that are read and shown again by their place in the whole picture.
    const detail: RenderRegion = {...whole, x: 11, y: 7, width: 30, height: 23};
    const {picture} = await join([undefined], {}, false);
    const crop = new Uint8Array(detail.width * detail.height * 4);
    for (let row = 0; row < detail.height; row++) {
        const start = ((detail.y + row) * full.width + detail.x) * 4;
        crop.set(picture.subarray(start, start + detail.width * 4), row * detail.width * 4);
    }
    const exported: string[] = [];
    const {pixels, after} = await render({region: detail, exportEvery: 2, onExport: ({x, y, samples}) => exported.push([x, y, samples].join())}, renderer => {
        const all = renderer.readPasses(), corner = renderer.readPasses({x: 30, y: 20});
        if (all.x !== 11 || all.y !== 7 || corner.width !== 11 || corner.height !== 10) throw Error('Wrong place or size');
        const tiles = corner.tiles.map(tile => [tile.x, tile.y, tile.width, tile.height].join()).join(' ');
        if (tiles !== '30,20,11,3 30,23,11,7') throw Error(`Wrong tiles: ${tiles}`);
        expectSame('corner', corner.beauty!.subarray(0, 4), all.beauty!.subarray((13 * 30 + 19) * 4, (13 * 30 + 19) * 4 + 4));
        renderer.present(new Float32Array(all.beauty!.length));
        renderer.present(all.beauty!.slice(0, 13 * 30 * 4), {height: 13});
        renderer.present(all.beauty!.slice(13 * 30 * 4), {y: 20});
        expectError(() => renderer.readPasses({x: 0}), /the region 41 × 23 at 0, 7 doesn't fit in the 30 × 23 image at 11, 7/);
    });
    if (exported.join(' ') !== '11,7,2 11,7,4') throw Error(`Wrong exports: ${exported}`);
    expectSame('detail', pixels, crop);
    expectSame('detail shown again', after, crop);

    canvas.width = canvas.height = 8;
    const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES)!, eight = {x: 0, y: 0, width: 8, height: 8, fullWidth: 10, fullHeight: 10};
    expectError(() => createRenderer(canvas, {maxSamples: 1, region: {...eight, x: 4}}), /8 × 8 pixels at 4, 0 don't fit in a picture of 10 × 10/);
    expectError(() => createRenderer(canvas, {maxSamples: 1, region: {...eight, y: 0.5}}), /whole numbers/);
    const size = () => `${canvas.width} × ${canvas.height}`;
    if (size() !== '8 × 8') throw Error('A region that does not fit changed the canvas');
    createRenderer(canvas, {maxSamples: 1, region: {...eight, width: 5}}).dispose();
    if (size() !== '5 × 8') throw Error(`The canvas of a region of 5 × 8 pixels has ${size()}`);
    expectError(() => listRegions({width: 2, height: 2}, 3, 1), /can't divide 2 × 2 pixels into 3 × 1/);
    if (gl.getError() !== gl.NO_ERROR) throw Error('Regions raised a WebGL error');
    return 'Four uneven regions joined into exactly the picture and the file of one full render, and so did a detail that was read and shown again.';
}
