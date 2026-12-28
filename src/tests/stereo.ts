import {createRenderer, createStereoFile, CONTEXT_ATTRIBUTES, stereoSize, type CameraSettings, type LenticularSettings, type StereoSettings} from '../path-marcher.js';
import {estimateOpticalPitch, placeStereo, type StereoView} from '../ts/stereo';
import {GLResources} from '../ts/gl-resources';
import {makeDrawPass} from '../ts/passes/draw';
import {renderBuckets} from '../ts/render-buckets';
import {makeShaders} from '../ts/shaders';
import {completeRender} from './complete-render';

const camera: CameraSettings = {position: [0, 1, 8], lookAt: [0, 1, 0], focalLength: 35, sensorHeight: 24, fStop: 0};
const near = (value: number, expected: number, name: string, tolerance = 1e-6) => {
    if (!(Math.abs(value - expected) <= tolerance * Math.max(1, Math.abs(expected)))) throw Error(`${name}: expected ${expected}, received ${value}`);
};

const print: LenticularSettings = {layout: 'lenticular', width: 11, height: 11, dpi: 720, mechanicalPitch: 40, viewingDistance: 36};

function expectError(run: () => unknown, pattern: RegExp) {
    let message = 'no error';
    try { run(); } catch (error) { message = String(error); }
    if (!pattern.test(message)) throw Error(`Expected ${pattern}, received "${message}"`);
}

/** The settings follow the lens sheet, and the camera stands where the print is seen from. */
function testSettings() {
    const size = stereoSize(print);
    if (size.width !== 7920 || size.height !== 7920) throw Error(`Expected 7920 × 7920 pixels, received ${size.width} × ${size.height}`);
    const {camera: moved, printView: {distance, spread, lens}} = placeStereo(print, camera, size), frame = 8 * 24 / 35;
    // Half a lens is 0.0125 inches, which a slant of 25 degrees reaches 0.0268063 inches behind the lens.
    near(estimateOpticalPitch(40, 36), 40 / (1 + 0.0268063 / 36), 'Optical pitch');
    near(lens!.columns, 720 / estimateOpticalPitch(40, 36), 'Columns');
    // At 27 degrees, half a lens of 0.01 inches is reached 0.0196261 inches behind it.
    near(placeStereo({...print, mechanicalPitch: 50, viewingDistance: 24, viewingAngle: 54}, camera, size).printView.lens!.columns, 720 / 50 * (1 + 0.0196261 / 24), 'Columns with a viewing angle');
    // A pitch test already includes the viewing distance, so its result is used as it is.
    for (const sheet of [{}, {mechanicalPitch: undefined}, {viewingAngle: 30}]) near(placeStereo({...print, ...sheet, opticalPitch: 39.95}, camera, size).printView.lens!.columns, 720 / 39.95, 'Columns from a pitch test');
    // The paper keeps showing the same area of the scene, and it's as far away as the real one for its size.
    near(distance! * moved.sensorHeight / moved.focalLength, frame, 'Height of the scene on the paper');
    near(distance! / frame, 36 / 11, 'Distance to the paper');
    near(moved.position[2], distance!, 'Camera position');
    near(spread, distance! / 6, 'Spread');

    const kept = placeStereo({...print, optics: 'camera', depthAdjustment: -0.4, views: 12}, camera, size);
    if (kept.camera !== camera || kept.printView.lens!.views !== 12) throw Error('The camera changed, or the views are missing');
    near(kept.printView.spread, 0.8, 'Spread with the optics of the camera');

    near(placeStereo({...print, depthAdjustment: -1}, camera, size).printView.spread, 0, 'Spread of a flat picture');

    for (const [change, pattern] of [
        [{mechanicalPitch: 0}, /mechanicalPitch must be above 0/], [{mechanicalPitch: undefined}, /needs a mechanicalPitch/], [{opticalPitch: 399.5}, /within 10%/], [{viewingAngle: 180}, /between 0 and 180/], [{views: 1.5}, /whole number/], [{depthAdjustment: 1.5}, /from -1 to 1/], [{convergeAt: [0, 1, 9] as [number, number, number]}, /in front of the camera/],
    ] as const) expectError(() => placeStereo({...print, ...change}, camera, size), pattern);
    expectError(() => placeStereo(print, camera, {width: 7919, height: 7920}), /needs 7920×7920 pixels, received 7919×7920/);
    // Another point on the paper: 2 behind lookAt, where the camera shows more of the scene.
    const further = placeStereo({...print, convergeAt: [3, 5, -2]}, camera, size), wider = 10 * 24 / 35;
    near(further.printView.distance!, wider * 36 / 11, 'Distance to convergeAt');
    near(further.camera.position[2], wider * 36 / 11 - 2, 'Camera position for convergeAt');
    // An orthographic camera stays where it is.
    const flat = {...camera, orthoScale: 2};
    if (placeStereo(print, flat, size).camera !== flat) throw Error('The orthographic camera changed');

    const place = (settings: StereoSettings) => placeStereo(settings, camera, stereoSize(settings));
    // A Go shows the picture 14 degrees tall, from viewpoints up to 17.5 degrees to each side.
    const go = place({layout: 'quilt', display: 'go'});
    near(go.camera.position[2], frame / 2 / Math.tan(7 * Math.PI / 180), 'Camera position for a quilt');
    near(go.printView.spread, 2 * go.camera.position[2] * Math.tan(17.5 * Math.PI / 180), 'Spread of a quilt');
    const own = place({layout: 'quilt', display: 'portrait', columns: 5, rows: 7, width: 1000, height: 1400, aspect: 1.5, optics: 'camera'});
    if (own.camera !== camera || JSON.stringify(own.printView.grid) !== '{"columns":5,"rows":7,"aspect":1.5}') throw Error('A quilt ignored its own settings');
    // Behind a TV, everything stays within 1/30 of the width of the picture.
    const tv = place({layout: 'side-by-side'});
    if (tv.camera !== camera) throw Error('A side-by-side image changed the camera');
    near(tv.printView.spread, frame * 16 / 9 / 30, 'Spread for a TV');
    near(place({layout: 'side-by-side', interaxial: 0.1, depthAdjustment: 1}).printView.spread, 0.2, 'Interaxial distance');
    near(place({layout: 'quilt', display: 'go', viewCone: 60, optics: 'camera'}).printView.spread, 16 * Math.tan(Math.PI / 6), 'View cone');
    near(place({layout: 'side-by-side', optics: 'human'}).camera.focalLength, 3.2 * 24, 'Focal length for a TV');
    if (stereoSize({layout: 'side-by-side'}).width !== 1920 || stereoSize({layout: 'side-by-side', squeeze: false}).width !== 3840) throw Error('Wrong width for a TV');
    for (const [settings, pattern] of [
        [{layout: 'quilt'}, /needs a display/], [{layout: 'quilt', display: 'cube'}, /go or portrait/], [{layout: 'quilt', display: 'go', columns: 7}, /fit evenly/],
        [{layout: 'cross-eyed'}, /layout must be/], [{layout: 'side-by-side', optics: 'fly'}, /human or camera/],
    ] as const) expectError(() => placeStereo(settings as StereoSettings, camera, {width: 1920, height: 1080}), pattern);
}

/** Where the camera rays of every pixel start and where they cross the paper, or another plane at this z, one sample at a time. */
function* traceRays(gl: WebGL2RenderingContext, {width, height}: {width: number; height: number}, samples: number, settings: CameraSettings, view: StereoView, z = 0) {
    const shaders = makeShaders();
    shaders.pass.draw = shaders.pass.draw.replace('out_rgba = render(history);', `
        vec2 uv;
        vec3 rayOrigin, rayDirection;
        startSample(uv, rayOrigin, rayDirection);
        out_rgba = vec4(rayOrigin.xy, (rayOrigin + rayDirection * ((rayOrigin.z - ${z.toFixed(1)}) / -rayDirection.z)).xy);`);
    const [bucket] = renderBuckets({width, height}, Math.max(width, height)), resources = new GLResources(gl);
    try {
        const draw = makeDrawPass({resources, SHADERS: shaders, resolution: {width, height}, camera: settings, printView: view, tileSize: bucket.size, keepSweepHistory: false});
        for (let sample = 1; sample <= samples; sample++) {
            draw.execute({bucket, sample, restoreHistory: false, saveHistory: false});
            yield draw.readTile('beauty', width, height);
        }
    } finally {
        resources.dispose();
    }
}

/** In a quilt, every view is a picture of its own: the same part of the paper, from the next viewpoint. */
function testGrid(gl: WebGL2RenderingContext, orthoScale = 0) {
    const columns = 4, rows = 3, aspect = 1.6, size = {width: columns * 6, height: rows * 5}, distance = 8, spread = 5, paper = orthoScale || distance * 24 / 35;
    const angle = Math.atan(spread / 2 / distance);
    for (const data of traceRays(gl, size, 8, {...camera, orthoScale}, {offset: 0, distance, spread, grid: {columns, rows, aspect}})) {
        for (let y = 0; y < size.height; y++) for (let x = 0; x < size.width; x++) {
            const [startX, startY, atX, atY] = data.subarray((y * size.width + x) * 4), view = Math.floor(y / 5) * columns + Math.floor(x / 6);
            // The rays of an orthographic camera are parallel, so they start as far apart as they arrive.
            const [eye, height] = orthoScale ? [startX - atX, startY - atY + 1] : [startX, startY];
            near(eye, Math.tan((view / 11 * 2 - 1) * angle) * distance, `Viewpoint of view ${view}`, 1e-4);
            near(height, 1, 'Height of a viewpoint');
            const right = (atX / paper / aspect + 0.5) * 6 - x % 6, up = ((atY - 1) / paper + 0.5) * 5 - y % 5;
            if (!(Math.min(right, up) > -1e-4 && Math.max(right, up) < 1.0001)) throw Error(`Pixel ${x}, ${y} of a quilt shows another place: ${right}, ${up}`);
        }
    }
}

/** With depth of field, the rays of a pixel start all over the lens around its viewpoint, and meet where the camera is focused. */
function testBlur(gl: WebGL2RenderingContext) {
    const size = {width: 24, height: 4}, distance = 8, fStop = 0.05, radius = 0.035 / fStop / 2, spread = 3, samples = 32;
    for (const layout of [{grid: {columns: 3, rows: 1, aspect: 2}}, {lens: {columns: 6, views: 6}}]) {
        // On the paper, and on something behind it that is out of the middle.
        for (const [z, focus] of [[0, {}], [-3, {focusAt: [2, 0, -3]}]] as [number, Partial<CameraSettings>][]) {
            const view = {offset: 0, distance, spread, ...layout}, sharp = [...traceRays(gl, size, samples, camera, view, z)];
            let widest = 0;
            [...traceRays(gl, size, samples, {...camera, fStop, ...focus}, view, z)].forEach((data, sample) => {
                for (let i = 0; i < data.length; i += 4) {
                    widest = Math.max(widest, Math.hypot(data[i] - sharp[sample][i], data[i + 1] - sharp[sample][i + 1]));
                    near(data[i + 2], sharp[sample][i + 2], 'Focused place', 1e-4);
                    near(data[i + 3], sharp[sample][i + 3], 'Focused height', 1e-4);
                }
            });
            if (!(widest > 0.8 * radius && widest <= radius * 1.0001)) throw Error(`Rays start up to ${widest} from their viewpoint, but the lens reaches ${radius}`);
        }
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
    const [bucket] = renderBuckets(resolution, width), resources = new GLResources(gl);
    let worst = 0;
    try {
        const draw = makeDrawPass({resources, SHADERS: shaders, resolution, camera, tileSize: width, keepSweepHistory: false});
        for (const {columns, views, spread} of [{columns: 18.0137, views: 12, spread: 1.2}, {columns: 6, views: 6, spread: 1}, {columns: 7.3, views: 16, spread: 0.7}, {columns: 5.41, views: undefined, spread: 1}]) {
            const lens: StereoView['lens'] = {columns, views}, seen = Array.from({length: width}, () => new Map<number, number>());
            draw.beginView(camera, {offset: 0.25, distance, spread, lens});
            // The left edge of each strip, in columns from the left of the print, and the viewpoint it belongs to.
            const strips: {from: number; to: number; eye: number; lens: number}[] = [], count = views ?? 1;
            for (let i = -40; i < 40; i++) for (let strip = 0; strip < count; strip++) {
                const left = width / 2 + (i - 0.5) * columns, size = columns / count;
                // The leftmost strip belongs to the viewpoint furthest to the right.
                strips.push({from: left + strip * size, to: left + (strip + 1) * size, eye: views ? spread * (0.5 - strip / (views - 1)) : NaN, lens: left});
            }
            for (let sample = 1; sample <= samples; sample++) {
                draw.execute({bucket, sample, restoreHistory: false, saveHistory: false});
                const data = draw.readTile('beauty', width, height);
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
    const small = {...print, width: 0.5, height: 0.25, dpi: 80}, canvas = Object.assign(document.createElement('canvas'), stereoSize(small)), gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES)!;
    expectError(() => createRenderer(gl, {samples: 1, stereo: small, printView: {offset: 0}}), /either stereo or printView/);
    const renderer = createRenderer(gl, {scene: {camera}, samples: 1, stereo: small});
    try {
        await completeRender(renderer);
    } finally {
        renderer.dispose();
    }
    const file = await createStereoFile(canvas, small, 'waves'), bytes = new DataView(await file.arrayBuffer());
    const name = String.fromCharCode(...new Uint8Array(bytes.buffer, 37, 4));
    if (name !== 'pHYs' || bytes.getUint32(41) !== 3150 || bytes.getUint32(45) !== 3150 || bytes.getUint8(49) !== 1) throw Error('The file doesn’t say 80 pixels per inch');
    const quilt = await createStereoFile(canvas, {layout: 'quilt', display: 'go'}, 'waves');
    if (file.name !== 'waves.png' || quilt.name !== 'waves_qs11x6a0.5625.png') throw Error(`Wrong file names: ${file.name} and ${quilt.name}`);
    const read = (image: CanvasImageSource) => {
        const context = Object.assign(document.createElement('canvas'), {width: 40, height: 20}).getContext('2d')!;
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, 40, 20).data;
    };
    const saved = read(await createImageBitmap(file));
    if (read(canvas).some((value, i) => value !== saved[i])) throw Error('The file holds a different picture');
}

export async function testStereo(gl: WebGL2RenderingContext) {
    testSettings();
    testGrid(gl);
    testGrid(gl, 3);
    testBlur(gl);
    const worst = testColumns(gl);
    await testFile();
    return `Every column looks from the viewpoints of the strips it covers, with shares within ${(worst * 100).toFixed(1)}%. The views of quilts, and rays with depth of field, start from the right place.`;
}
