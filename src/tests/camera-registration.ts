import {GLResources} from '../ts/gl-resources';
import type {CameraSettings} from '../path-marcher.js';
import {makeShaders} from '../ts/shaders';
import {makeDrawPass} from '../ts/passes/draw';
import {renderBuckets} from '../ts/render-buckets';

// Use the generated camera rays to intersect three planes perpendicular to the original viewing axis.
export function testCameraRegistration(gl: WebGL2RenderingContext, size = 32) {
    const camera: CameraSettings = {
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
    const resolution = {width: size, height: size, aspectRatio: 1, devicePixelRatio: 1};
    const [bucket] = renderBuckets(resolution, size);
    const resources = new GLResources(gl);
    try {
        const draw = makeDrawPass({resources, SHADERS: shaders, resolution, camera, tileSize: size, keepSweepHistory: false});
        const fb = resources.framebuffer();
        const distance = Math.sqrt(7500), scale = 24 / 160;
        const toPixels = size / (scale * distance);
        function capture(offset: number) {
            draw.beginView(camera, {offset});
            const tex = draw.execute({bucket, sample: 1, restoreHistory: false, saveHistory: false});
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
            gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
            gl.readBuffer(gl.COLOR_ATTACHMENT0);
            const data = new Float32Array(size * size * 4);
            gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, data);
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
            if (gl.getError() || gl.isContextLost() || !data.every(Number.isFinite)) throw Error('Invalid camera-plane readback');
            return data;
        }
        const centre = capture(0);
        let horizontal = 0, vertical = 0, disparityError = 0;
        for (const offset of [-3, 3]) {
            const view = capture(offset);
            for (let i = 0; i < centre.length; i += 4) {
                horizontal = Math.max(horizontal, Math.abs(view[i] - centre[i]) * toPixels);
                vertical = Math.max(vertical, Math.abs(view[i + 1] - centre[i + 1]) * toPixels);
                // At the same pixel, near and far intersections should shift by +offset/2 and -offset.
                disparityError = Math.max(disparityError,
                    Math.abs((view[i + 2] - centre[i + 2]) - offset / 2) * toPixels * 2,
                    Math.abs((view[i + 3] - centre[i + 3]) + offset) * toPixels / 2);
            }
        }
        if (Math.max(horizontal, vertical, disparityError) > 0.001) {
            throw Error(`Registration drift in pixels: ${horizontal}, ${vertical}, near/far error ${disparityError}`);
        }
        return {size, horizontal, vertical, disparityError};
    } finally {
        resources.dispose();
    }
}
