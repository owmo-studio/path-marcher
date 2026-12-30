import {GLResources} from '../ts/gl-resources';
import type {Camera} from '../ts/camera';
import {makeShaders} from '../ts/shaders';
import {makeDrawPass} from '../ts/passes/draw';
import {renderBuckets} from '../ts/render-buckets';

// Read generated camera rays for a camera looking down -Z from z = 10.
function readRays(gl: WebGL2RenderingContext, camera: Camera, probe: string, size: number) {
    const shaders = makeShaders();
    shaders.pass.draw = shaders.pass.draw.replace('out_rgba = render(history);', `
        vec2 uv;
        vec3 rayOrigin, rayDirection;
        startSample(uv, rayOrigin, rayDirection);
        ${probe}
        out_rgba = result;`);
    const resolution = {width: size, height: size, aspectRatio: 1, devicePixelRatio: 1};
    const [bucket] = renderBuckets(resolution, size);
    const resources = new GLResources(gl);
    try {
        const draw = makeDrawPass({resources, SHADERS: shaders, resolution, camera, tileSize: size, keepSweepHistory: false});
        const tex = draw.execute({bucket, sample: 1, restoreHistory: false, saveHistory: false});
        const fb = resources.framebuffer();
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.readBuffer(gl.COLOR_ATTACHMENT0);
        const data = new Float32Array(size * size * 4);
        gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, data);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        if (gl.getError() || gl.isContextLost() || !data.every(Number.isFinite)) throw Error('Invalid camera readback');
        return data;
    } finally {
        resources.dispose();
    }
}

export function testCameraLens(gl: WebGL2RenderingContext, size = 32) {
    // A 12 mm lens on a 24 mm sensor: the image-plane slope at the top edge is 1 (90° vertical view).
    const pinhole: Camera = {position: [0, 0, 10], lookAt: [0, 0, 0], focalLength: 12, sensorHeight: 24, fStop: 0};
    const slopes = readRays(gl, pinhole, `
        vec4 result = vec4(rayDirection.x / -rayDirection.z, rayDirection.y / -rayDirection.z, uv);`, size);
    let slopeError = 0;
    for (let i = 0; i < slopes.length; i += 4) {
        slopeError = Math.max(slopeError, Math.abs(slopes[i] - 2 * slopes[i + 2]), Math.abs(slopes[i + 1] - 2 * slopes[i + 3]));
    }
    if (slopeError > 1e-5) throw Error(`Pinhole slope differs from sensorHeight / focalLength by ${slopeError}`);

    // A camera that looks straight up or down shows the picture the same way round as one that tilts there from the front.
    const turns = [-1, 1].map(side => {
        const [straight, tilted] = [0, 1e-4].map(z => readRays(gl, {...pinhole, position: [0, -10 * side, z]}, 'vec4 result = vec4(rayDirection, 0.0);', size));
        const apart = straight.reduce((most, value, i) => Math.max(most, Math.abs(value - tilted[i])), 0);
        if (!(apart < 1e-4)) throw Error(`A camera straight ${side < 0 ? 'down' : 'up'} is turned against one that tilts there: rays differ by ${apart}`);
        // x goes to the right in both.
        const right = straight[4 * (size * size / 2 + size - 1)] - straight[4 * size * size / 2];
        if (!(right > 0.5)) throw Error(`A camera straight ${side < 0 ? 'down' : 'up'} has x to the ${right < 0 ? 'left' : 'side'}`);
        return apart;
    });

    // 50 mm at f/2 has a 12.5 mm pupil radius. With centimetre scene units that is 1.25 units.
    const lens: Camera = {position: [0, 0, 10], lookAt: [0, 0, 0], focalLength: 50, sensorHeight: 24, fStop: 2, sceneUnit: 0.01};
    const radius = 1.25;
    const points = readRays(gl, lens, `vec4 result = vec4(rayOrigin.xy, 0.0, 0.0);`, size);
    const apothem = radius * Math.sqrt(3) / 2;
    let outside = 0, sumSquares = 0, maxRadius = 0;
    const count = points.length / 4;
    for (let i = 0; i < points.length; i += 4) {
        const x = points[i], y = points[i + 1];
        // Inside a hexagon with corners at multiples of 60° means inside all six edges.
        for (let k = 0; k < 6; k++) {
            const angle = (k + 0.5) * Math.PI / 3;
            if (x * Math.cos(angle) + y * Math.sin(angle) > apothem * (1 + 1e-5)) outside++;
        }
        sumSquares += x * x + y * y;
        maxRadius = Math.max(maxRadius, Math.hypot(x, y));
    }
    // A uniform regular hexagon with circumradius R has mean squared radius 5R²/12.
    const meanSquare = sumSquares / count / (radius * radius);
    if (outside || maxRadius > radius * (1 + 1e-5)) throw Error(`Lens samples leave the hexagon (${outside}, max radius ${maxRadius})`);
    if (Math.abs(meanSquare - 5 / 12) > 0.03) throw Error(`Lens samples are not uniform: mean squared radius ${meanSquare}`);
    if (maxRadius < 0.9 * radius) throw Error(`Lens samples do not reach the corners: ${maxRadius}`);
    // The samples of one pixel must cover the lens evenly, or blurred lamps break up into dots. Undo the mapping
    // from the square to the hexagon: 256 samples should land in all 256 cells of a 16 by 16 grid.
    const lensPoints = readRays(gl, lens, `
        startSobol(uvec2(123, 456), uint(int(gl_FragCoord.y) * 16 + int(gl_FragCoord.x)));
        vec4 result = vec4(sampleHexagonalLens(), 0.0, 0.0);`, 16);
    const cells = new Set<number>();
    for (let i = 0; i < lensPoints.length; i += 4) {
        const turn = (Math.atan2(lensPoints[i + 1], lensPoints[i]) / (Math.PI / 3) + 6) % 6, sector = Math.floor(turn);
        const middle = (sector + 0.5) * Math.PI / 3;
        const outward = lensPoints[i] * Math.cos(middle) + lensPoints[i + 1] * Math.sin(middle);
        const along = lensPoints[i + 1] * Math.cos(middle) - lensPoints[i] * Math.sin(middle);
        const s = outward / (Math.sqrt(3) / 2), t = along / s + 0.5;
        cells.add(Math.floor((sector + t) / 6 * 16) * 16 + Math.floor(Math.min(s * s, 0.999999) * 16));
    }
    if (cells.size < 250) throw Error(`Lens samples cover only ${cells.size} of 256 cells`);
    // Every lens sample for a pixel must cross the look-at plane at that pixel's pinhole point,
    // including at the corners. Both the plane and the camera axis are along Z here.
    const wide: Camera = {...lens, focalLength: 24};
    const crossings = readRays(gl, wide, `
        vec3 onPlane = rayOrigin - rayDirection * (rayOrigin.z / rayDirection.z);
        vec4 result = vec4(onPlane.xy - uv * 10.0, uv);`, size);
    let focusError = 0;
    for (let i = 0; i < crossings.length; i += 4) focusError = Math.max(focusError, Math.hypot(crossings[i], crossings[i + 1]));
    if (focusError > 1e-4) throw Error(`The focal surface is not flat: rays miss their look-at plane point by ${focusError}`);

    // focusAt moves that plane to its own depth, 6 units away here, and the picture stays centered on lookAt.
    const aside = readRays(gl, {...wide, focusAt: [3, -2, 4]}, `
        vec3 onPlane = rayOrigin - rayDirection * ((rayOrigin.z - 4.0) / rayDirection.z);
        vec4 result = vec4(onPlane.xy - uv * 6.0, uv);`, size);
    let asideError = 0;
    for (let i = 0; i < aside.length; i += 4) asideError = Math.max(asideError, Math.hypot(aside[i], aside[i + 1]));
    if (asideError > 1e-4) throw Error(`focusAt does not set the plane in focus: rays miss their point on it by ${asideError}`);
    const rays = `vec4 result = vec4(rayOrigin.xy, rayDirection.xy);`;
    const same = readRays(gl, {...wide, focusAt: wide.lookAt}, rays, size);
    if (readRays(gl, wide, rays, size).some((value, i) => value !== same[i])) throw Error('focusAt at lookAt changes the rays');
    for (const focusAt of [[0, 0, 10], [0, 0, 12], [NaN, 0, 0]] as [number, number, number][]) {
        let message = '';
        try { readRays(gl, {...wide, focusAt}, rays, size); } catch (error) { message = String(error); }
        if (!message.includes('focusAt')) throw Error(`focusAt ${focusAt} is not in front of the camera, but gave ${message || 'no error'}`);
    }

    return `The focal plane is flat to ${focusError.toExponential(1)} units, and to ${asideError.toExponential(1)} at focusAt. Pinhole slopes match sensorHeight / focalLength; ${count} lens samples fill a ${radius}-unit hexagon (mean r² ${meanSquare.toFixed(3)} R², expected ${(5 / 12).toFixed(3)}), and 256 samples of one pixel cover ${cells.size} of 256 cells. Cameras straight down and up match tilted ones to ${Math.max(...turns).toExponential(1)}.`;
}
