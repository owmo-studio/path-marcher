import {GLResources} from '../ts/gl-resources';
import type {Camera} from '../ts/camera';
import {makeShaders} from '../ts/shaders';
import {makeDrawPass} from '../ts/passes/draw';
import {renderBuckets} from '../ts/render-buckets';

// Two views of a camera that looks down at an angle. Follow its rays to three planes across the viewing axis.
export function testCameraRegistration(gl: WebGL2RenderingContext, size = 32) {
    const camera: Camera = {
        position: [50, 50, 50], lookAt: [0, 0, 0], focalLength: 160, sensorHeight: 24, fStop: 96,
        // The registration plane stays at lookAt.
        focusAt: [10, 20, 30],
    };
    const shaders = makeShaders();
    const probe = `
        vec3 forward = normalize(vec3(-1));
        vec3 right = normalize(vec3(1, 0, -1));
        vec3 up = normalize(vec3(-1, 2, -1));
        vec3 eye = rayOrigin - vec3(50);
        float z = dot(eye, forward);
        vec3 slope = rayDirection / dot(rayDirection, forward);
        float depth = length(vec3(50));
        vec3 plane = eye + (depth - z) * slope;
        vec3 near = eye + (0.5 * depth - z) * slope;
        vec3 far = eye + (2.0 * depth - z) * slope;
        vec4 result = vec4(dot(right, plane), dot(up, plane), dot(right, near), dot(right, far));`;
    shaders.pass.draw = shaders.pass.draw.replace('out_rgba = render(history);', `
        vec2 uv;
        vec3 rayOrigin, rayDirection;
        startSample(uv, rayOrigin, rayDirection);
        ${probe}
        out_rgba = result;`);
    const resolution = {width: size, height: size}, distance = Math.sqrt(7500), spread = 6;
    const [bucket] = renderBuckets(resolution, size);
    const resources = new GLResources(gl);
    try {
        const draw = makeDrawPass({resources, SHADERS: shaders, resolution, camera, stereo: {distance, spread, grid: {columns: 2, rows: 1, aspect: 1}}, tileSize: size, keepSweepHistory: false});
        const tex = draw.execute({bucket, sample: 1, restoreHistory: false, saveHistory: false}), fb = resources.framebuffer();
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.readBuffer(gl.COLOR_ATTACHMENT0);
        const data = new Float32Array(size * size * 4);
        gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, data);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        if (gl.getError() || gl.isContextLost() || !data.every(Number.isFinite)) throw Error('Invalid camera-plane readback');
        // Both views show the same part of the plane at lookAt, squeezed to half of the width.
        const frame = distance * camera.sensorHeight / camera.focalLength, half = size / 2;
        let placement = 0, disparity = 0;
        for (let i = 0; i < size * size; i++) {
            const x = i % size, y = Math.floor(i / size), eye = x < half ? -spread / 2 : spread / 2;
            const [across, up, near, far] = data.subarray(i * 4);
            // How far a ray lands outside of its own pixel.
            const right = (across / frame + 0.5) * half - x % half, top = (up / frame + 0.5) * size - y;
            placement = Math.max(placement, -right, right - 1, -top, top - 1);
            // Halfway to the plane, a view is shifted by half of its place in the row. Twice as far, it's shifted the other way.
            disparity = Math.max(disparity, Math.abs(near - across / 2 - eye / 2) * 2, Math.abs(far - across * 2 + eye) / 2);
        }
        // The small lens blurs both a little, because the focus is elsewhere.
        if (placement > 0.003 || disparity / frame * size > 0.01) throw Error(`Rays land ${placement} pixels outside of their own, and views are ${disparity} units apart from where they belong`);
        return {size, placement, disparity};
    } finally {
        resources.dispose();
    }
}
