import {GLResources} from '../ts/gl-resources';
import type {CameraSettings} from '../path-marcher.js';
import {makeShaders} from '../ts/shaders';
import {makeDrawPass} from '../ts/passes/draw';
import {renderBuckets} from '../ts/render-buckets';

// Read generated camera rays for a camera looking down -Z from z = 10.
function readRays(gl: WebGL2RenderingContext, camera: CameraSettings, probe: string, size: number) {
    const shaders = makeShaders();
    shaders.pass.draw = shaders.pass.draw.replace('vec4 result = pathTrace(rayOrigin, rayDirection);', probe);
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
    const pinhole: CameraSettings = {position: [0, 0, 10], lookAt: [0, 0, 0], focalLength: 12, sensorHeight: 24, fStop: 0};
    const slopes = readRays(gl, pinhole, `
        vec4 result = vec4(rayDirection.x / -rayDirection.z, rayDirection.y / -rayDirection.z, uv);`, size);
    let slopeError = 0;
    for (let i = 0; i < slopes.length; i += 4) {
        slopeError = Math.max(slopeError, Math.abs(slopes[i] - 2 * slopes[i + 2]), Math.abs(slopes[i + 1] - 2 * slopes[i + 3]));
    }
    if (slopeError > 1e-5) throw Error(`Pinhole slope differs from sensorHeight / focalLength by ${slopeError}`);

    // 50 mm at f/2 has a 12.5 mm pupil radius. With centimetre scene units that is 1.25 units.
    const lens: CameraSettings = {position: [0, 0, 10], lookAt: [0, 0, 0], focalLength: 50, sensorHeight: 24, fStop: 2, sceneUnit: 0.01};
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
    // Every lens sample for a pixel must cross the look-at plane at that pixel's pinhole point,
    // including at the corners. Both the plane and the camera axis are along Z here.
    const wide: CameraSettings = {...lens, focalLength: 24};
    const crossings = readRays(gl, wide, `
        vec3 onPlane = rayOrigin - rayDirection * (rayOrigin.z / rayDirection.z);
        vec4 result = vec4(onPlane.xy - uv * 10.0, uv);`, size);
    let focusError = 0;
    for (let i = 0; i < crossings.length; i += 4) focusError = Math.max(focusError, Math.hypot(crossings[i], crossings[i + 1]));
    if (focusError > 1e-4) throw Error(`The focal surface is not flat: rays miss their look-at plane point by ${focusError}`);

    return `The focal plane is flat to ${focusError.toExponential(1)} units. Pinhole slopes match sensorHeight / focalLength; ${count} lens samples fill a ${radius}-unit hexagon (mean r² ${meanSquare.toFixed(3)} R², expected ${(5 / 12).toFixed(3)}).`;
}
