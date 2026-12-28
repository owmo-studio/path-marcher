import {createPrintFile, createRenderer, CONTEXT_ATTRIBUTES, printSize, type CameraSettings, type LenticularSettings} from '../path-marcher.js';
import {estimateOpticalPitch, placeLenticular, type InterlacedView} from '../ts/lenticular';
import {GLResources} from '../ts/gl-resources';
import {makeDrawPass} from '../ts/passes/draw';
import {renderBuckets} from '../ts/render-buckets';
import {makeShaders} from '../ts/shaders';
import {completeRender} from './complete-render';

const camera: CameraSettings = {position: [0, 1, 8], lookAt: [0, 1, 0], focalLength: 35, sensorHeight: 24, fStop: 2};
const near = (value: number, expected: number, name: string, tolerance = 1e-6) => {
    if (!(Math.abs(value - expected) <= tolerance * Math.max(1, Math.abs(expected)))) throw Error(`${name}: expected ${expected}, received ${value}`);
};

const print: LenticularSettings = {width: 11, height: 11, dpi: 720, mechanicalPitch: 40, viewingDistance: 36};

function expectError(run: () => unknown, pattern: RegExp) {
    let message = 'no error';
    try { run(); } catch (error) { message = String(error); }
    if (!pattern.test(message)) throw Error(`Expected ${pattern}, received "${message}"`);
}

/** The settings follow the lens sheet, and the camera stands where the print is seen from. */
function testSettings() {
    const size = printSize(print);
    if (size.width !== 7920 || size.height !== 7920) throw Error(`Expected 7920 × 7920 pixels, received ${size.width} × ${size.height}`);
    const {camera: moved, printView: {distance, lens}} = placeLenticular(print, camera, size), frame = 8 * 24 / 35;
    // Half a lens is 0.0125 inches, which a slant of 25 degrees reaches 0.0268063 inches behind the lens.
    near(estimateOpticalPitch(40, 36), 40 / (1 + 0.0268063 / 36), 'Optical pitch');
    near(lens!.columns, 720 / estimateOpticalPitch(40, 36), 'Columns');
    // At 27 degrees, half a lens of 0.01 inches is reached 0.0196261 inches behind it.
    near(placeLenticular({...print, mechanicalPitch: 50, viewingDistance: 24, viewingAngle: 54}, camera, size).printView.lens!.columns, 720 / 50 * (1 + 0.0196261 / 24), 'Columns with a viewing angle');
    // A pitch test already includes the viewing distance, so its result is used as it is.
    for (const sheet of [{}, {mechanicalPitch: undefined}, {viewingAngle: 30}]) near(placeLenticular({...print, ...sheet, opticalPitch: 39.95}, camera, size).printView.lens!.columns, 720 / 39.95, 'Columns from a pitch test');
    // The paper keeps showing the same area of the scene, and it's as far away as the real one for its size.
    near(distance! * moved.sensorHeight / moved.focalLength, frame, 'Height of the scene on the paper');
    near(distance! / frame, 36 / 11, 'Distance to the paper');
    near(moved.position[2], distance!, 'Camera position');
    near(lens!.spread, distance! / 6, 'Spread');

    const kept = placeLenticular({...print, keepCamera: true, depthAdjustment: -0.4, views: 12}, camera, size);
    if (kept.camera !== camera || kept.printView.lens!.views !== 12) throw Error('keepCamera changed the camera, or the views are missing');
    near(kept.printView.lens!.spread, 0.8, 'Spread with keepCamera');

    near(placeLenticular({...print, depthAdjustment: -1}, camera, size).printView.lens!.spread, 0, 'Spread of a flat picture');

    for (const [change, pattern] of [
        [{mechanicalPitch: 0}, /mechanicalPitch must be above 0/], [{mechanicalPitch: undefined}, /needs a mechanicalPitch/], [{opticalPitch: 399.5}, /within 10%/], [{viewingAngle: 180}, /between 0 and 180/], [{views: 1.5}, /whole number/], [{depthAdjustment: 1.5}, /from -1 to 1/],
    ] as const) expectError(() => printSize({...print, ...change}), pattern);
    expectError(() => placeLenticular(print, camera, {width: 7919, height: 7920}), /needs a canvas of 7920×7920/);
    expectError(() => placeLenticular(print, {...camera, orthoScale: 2}, size), /perspective/);
}

/**
 * Follow the camera rays of every column. Each must start at the viewpoints of the strips that the column covers, in proportion, and
 * meet the paper within the lens. The strips are worked out here from their place on the print, without the shader's arithmetic.
 */
function testColumns(gl: WebGL2RenderingContext) {
    const width = 128, height = 1, samples = 64, distance = 8, paperWidth = width / height * distance * 24 / 35;
    const shaders = makeShaders();
    shaders.pass.draw = shaders.pass.draw.replace('out_rgba = render(history);', `
        vec2 uv;
        vec3 rayOrigin, rayDirection;
        startSample(uv, rayOrigin, rayDirection);
        vec3 paper = rayOrigin + rayDirection * (rayOrigin.z / -rayDirection.z);
        out_rgba = vec4(rayOrigin, paper.x);`);
    const resolution = {width, height, aspectRatio: width / height, devicePixelRatio: 1};
    const [bucket] = renderBuckets(resolution, width), resources = new GLResources(gl), data = new Float32Array(width * height * 4);
    let worst = 0;
    try {
        const draw = makeDrawPass({resources, SHADERS: shaders, resolution, camera, tileSize: width, keepSweepHistory: false}), buffer = resources.framebuffer();
        for (const {columns, views, spread} of [{columns: 18.0137, views: 12, spread: 1.2}, {columns: 6, views: 6, spread: 1}, {columns: 7.3, views: 16, spread: 0.7}, {columns: 5.41, views: undefined, spread: 1}]) {
            const lens: InterlacedView['lens'] = {columns, spread, views}, seen = Array.from({length: width}, () => new Map<number, number>());
            draw.beginView(camera, {offset: 0.25, distance, lens});
            // The left edge of each strip, in columns from the left of the print, and the viewpoint it belongs to.
            const strips: {from: number; to: number; eye: number; lens: number}[] = [], count = views ?? 1;
            for (let i = -40; i < 40; i++) for (let strip = 0; strip < count; strip++) {
                const left = width / 2 + (i - 0.5) * columns, size = columns / count;
                // The leftmost strip belongs to the viewpoint furthest to the right.
                strips.push({from: left + strip * size, to: left + (strip + 1) * size, eye: views ? spread * (0.5 - strip / (views - 1)) : NaN, lens: left});
            }
            for (let sample = 1; sample <= samples; sample++) {
                const image = draw.execute({bucket, sample, restoreHistory: false, saveHistory: false});
                gl.bindFramebuffer(gl.READ_FRAMEBUFFER, buffer);
                gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
                gl.readBuffer(gl.COLOR_ATTACHMENT0);
                gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, data);
                gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
                for (let column = 0; column < width; column++) {
                    const [x, y, z, paper] = data.subarray(column * 4), place = (paper / paperWidth + 0.5) * width;
                    near(y, 1, 'Height of a viewpoint');
                    near(z, distance, 'Distance of a viewpoint');
                    const strip = strips.findIndex(({from, to, eye, lens: left}) => {
                        const start = Math.max(from, column), end = Math.min(to, column + 1);
                        if (end - start < 1e-4 || place < left - 1e-2 || place > left + columns + 1e-2) return false;
                        // Without a number of views, a column looks from the middle of its own part of the lens.
                        const expected = views ? eye : (0.5 - ((start + end) / 2 - left) / columns) * spread / (1 - 1 / columns);
                        return Math.abs(x - 0.25 - expected) < 1e-3;
                    });
                    if (strip < 0) throw Error(`Column ${column} with ${JSON.stringify(lens)}: no strip it covers has the viewpoint ${x - 0.25} and reaches ${place}`);
                    seen[column].set(strip, (seen[column].get(strip) ?? 0) + 1 / samples);
                }
            }
            seen.forEach((shares, column) => strips.forEach(({from, to}, i) => {
                const covered = Math.max(0, Math.min(to, column + 1) - Math.max(from, column)), off = Math.abs((shares.get(i) ?? 0) - covered);
                worst = Math.max(worst, off);
                if (off > 1.5 / samples) throw Error(`Column ${column} with ${JSON.stringify(lens)}: strip ${i} covers ${covered}, but got ${shares.get(i) ?? 0} of the samples`);
            }));
        }
    } finally {
        resources.dispose();
    }
    return worst;
}

/** The file holds the same picture, and says how large it is. */
async function testFile() {
    const small = {...print, width: 0.5, height: 0.25, dpi: 80}, canvas = Object.assign(document.createElement('canvas'), printSize(small)), gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES)!;
    expectError(() => createRenderer(gl, {samples: 1, lenticular: small, printView: {offset: 0}}), /either lenticular or printView/);
    const renderer = createRenderer(gl, {scene: {camera}, samples: 1, lenticular: small});
    try {
        await completeRender(renderer);
    } finally {
        renderer.dispose();
    }
    const file = await createPrintFile(canvas, small), bytes = new DataView(await file.arrayBuffer());
    const name = String.fromCharCode(...new Uint8Array(bytes.buffer, 37, 4));
    if (name !== 'pHYs' || bytes.getUint32(41) !== 3150 || bytes.getUint32(45) !== 3150 || bytes.getUint8(49) !== 1) throw Error('The file doesn’t say 80 pixels per inch');
    const read = (image: CanvasImageSource) => {
        const context = Object.assign(document.createElement('canvas'), {width: 40, height: 20}).getContext('2d')!;
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, 40, 20).data;
    };
    const saved = read(await createImageBitmap(file));
    if (read(canvas).some((value, i) => value !== saved[i])) throw Error('The file holds a different picture');
}

export async function testLenticular(gl: WebGL2RenderingContext) {
    testSettings();
    const worst = testColumns(gl);
    await testFile();
    return `Every column looks from the viewpoints of the strips it covers, with shares within ${(worst * 100).toFixed(1)}%.`;
}
