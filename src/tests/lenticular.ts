import {createRenderer, CONTEXT_ATTRIBUTES, type CameraSettings, type PrintView} from '../path-marcher.js';
import {createPrintFile, lenticular, opticalPitch} from '../lenticular.js';
import {GLResources} from '../ts/gl-resources';
import {makeDrawPass} from '../ts/passes/draw';
import {renderBuckets} from '../ts/render-buckets';
import {makeShaders} from '../ts/shaders';
import {completeRender} from './complete-render';

const camera: CameraSettings = {position: [0, 1, 8], lookAt: [0, 1, 0], focalLength: 35, sensorHeight: 24, fStop: 2};
const near = (value: number, expected: number, name: string, tolerance = 1e-6) => {
    if (!(Math.abs(value - expected) <= tolerance * Math.max(1, Math.abs(expected)))) throw Error(`${name}: expected ${expected}, received ${value}`);
};

/** The settings follow the lens sheet, and the camera stands where the print is seen from. */
function testSettings() {
    const sheet = {lpi: 40, angle: 49, distance: 36};
    // Half a lens is 0.0125 inches, which a slant of 24.5 degrees reaches 0.02743 inches behind the lens.
    near(opticalPitch(sheet), 40 / (1 + 0.0274289 / 36), 'Strips per inch');

    const print = lenticular({...sheet, width: 11, height: 11, dpi: 720, camera});
    if (print.width !== 7920 || print.height !== 7920) throw Error(`Expected 7920 × 7920 pixels, received ${print.width} × ${print.height}`);
    const {lens, distance} = print.printView, frame = 8 * 24 / 35;
    near(lens!.columns, 720 / opticalPitch(sheet), 'Columns');
    // A pitch from a test print already includes the distance, so it's used as it is.
    const matched = lenticular({opticalPitch: 39.95, distance: 36, width: 11, height: 11, dpi: 720, camera});
    near(matched.printView.lens!.columns, 720 / 39.95, 'Columns from an optical pitch');
    // The paper keeps showing the same area of the scene, and it's as far away as the real one for its size.
    near(distance! * print.camera.sensorHeight / print.camera.focalLength, frame, 'Height of the scene on the paper');
    near(distance! / frame, 36 / 11, 'Distance to the paper');
    near(print.camera.position[2], distance!, 'Camera position');
    near(lens!.spread, distance! / 6, 'Spread');

    const kept = lenticular({...sheet, width: 11, height: 11, dpi: 720, camera, keepCamera: true, spread: 0.1, views: 12});
    if (kept.camera !== camera || kept.printView.lens!.views !== 12) throw Error('keepCamera changed the camera, or the views are missing');
    near(kept.printView.lens!.spread, 0.8, 'Spread with keepCamera');

    for (const [change, pattern] of [[{lpi: 0}, /lpi must be above 0/], [{opticalPitch: 0}, /opticalPitch must be above 0/], [{angle: 180}, /below 180/], [{camera: {...camera, orthoScale: 2}}, /perspective/]] as const) {
        let message = 'no error';
        try { lenticular({...sheet, width: 11, height: 11, dpi: 720, camera, ...change}); } catch (error) { message = String(error); }
        if (!pattern.test(message)) throw Error(`Expected ${pattern}, received "${message}"`);
    }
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
        for (const {columns, views, spread, start = 0} of [{columns: 18.0137, views: 12, spread: 1.2}, {columns: 6, views: 6, spread: 1}, {columns: 7.3, views: 16, spread: 0.7, start: 2.25}, {columns: 5.41, views: undefined, spread: 1}]) {
            const lens: PrintView['lens'] = {columns, spread, views, start}, seen = Array.from({length: width}, () => new Map<number, number>());
            draw.beginView(camera, {offset: 0.25, distance, lens});
            // The left edge of each strip, in columns from the left of the print, and the viewpoint it belongs to.
            const strips: {from: number; to: number; eye: number; lens: number}[] = [], count = views ?? 1;
            for (let i = -40; i < 40; i++) for (let strip = 0; strip < count; strip++) {
                const left = width / 2 + start + (i - 0.5) * columns, size = columns / count;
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
    const canvas = Object.assign(document.createElement('canvas'), {width: 36, height: 24}), gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES)!;
    const renderer = createRenderer(gl, {scene: {camera}, samples: 1, printView: {offset: 0, lens: {columns: 6, spread: 1}}});
    try {
        await completeRender(renderer);
    } finally {
        renderer.dispose();
    }
    const file = await createPrintFile(canvas, {dpi: 720}), bytes = new DataView(await file.arrayBuffer());
    const name = String.fromCharCode(...new Uint8Array(bytes.buffer, 37, 4));
    if (name !== 'pHYs' || bytes.getUint32(41) !== 28346 || bytes.getUint32(45) !== 28346 || bytes.getUint8(49) !== 1) throw Error('The file doesn’t say 720 pixels per inch');
    const read = (image: CanvasImageSource) => {
        const context = Object.assign(document.createElement('canvas'), {width: 36, height: 24}).getContext('2d')!;
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, 36, 24).data;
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
