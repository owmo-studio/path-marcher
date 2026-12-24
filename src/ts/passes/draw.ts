import {bindSobolDirections} from '../sobol';
import type {GLResources} from '../gl-resources';
import type {RenderSize, RenderTile} from '../render-buckets.js';
import type {CameraSettings, PrintView} from '../camera.js';
import type {Shaders} from '../shaders.js';
import type {LoadedTextures} from '../textures.js';
import type {OutputRegion} from '../outputs.js';
import {makeFrameBuffer, makeProgram, makeFloatTexture, makeTileHistory} from '../webgl.js';

interface Params {
    resources: GLResources;
    SHADERS: Shaders;
    resolution: RenderSize;
    tileSize: number;
    keepSweepHistory: boolean;
    /** Keep each tile's finished light as well, so that it can be read back. */
    keepLight?: boolean;
    camera: CameraSettings;
    printView?: PrintView;
    textures?: LoadedTextures;
}

interface DrawSample {
    bucket: RenderTile;
    sample: number;
    restoreHistory: boolean;
    saveHistory: boolean;
}

export const makeDrawPass = ({resources, SHADERS, resolution, tileSize, keepSweepHistory, keepLight = false, camera, printView, textures}: Params) => {
    const GL = resources.gl;
    const frameBuffer = makeFrameBuffer(resources, []);
    const program = makeProgram(
        resources,
        SHADERS.vert.quad,
        SHADERS.pass.draw,
        ['uSobolDirections', 'uSample', 'uResolution', 'uTexture', 'uCanvasResolution', 'uvOffset', 'uvScale',
            'uCameraPosition', 'uCameraLookAt', 'uFocalLength', 'uSensorHeight', 'uApertureRadius', 'uFocusDistance', 'uOrthoScale', 'uViewOffset', 'uFilmShift'],
        [GL.COLOR_ATTACHMENT0],
        frameBuffer,
    );

    program.prep();
    bindSobolDirections(resources, program.uSobolDirections);
    textures?.bind();
    program.post();

    const tileResolution = {width: tileSize, height: tileSize};
    const history = makeTileHistory(resources, tileResolution);

    // Keep exact running averages between visits. A single tile stays in the ping-pong pair.
    // The same image holds the light for reading back.
    const keepsImage = keepSweepHistory || keepLight;
    const sweepHistory = keepsImage ? makeFloatTexture(resources, resolution) : null;
    if (keepsImage) {
        GL.bindFramebuffer(GL.FRAMEBUFFER, frameBuffer);
        GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0, GL.TEXTURE_2D, sweepHistory, 0);
        if (!sweepHistory || GL.checkFramebufferStatus(GL.FRAMEBUFFER) !== GL.FRAMEBUFFER_COMPLETE) {
            throw Error(`Could not allocate ${keepSweepHistory ? 'progressive preview history' : 'the light output'}`);
        }
        GL.bindFramebuffer(GL.FRAMEBUFFER, null);
    }

    // Start each view with a fresh sample schedule. Sample one ignores previous tile history.
    function beginView(settings: CameraSettings, view?: PrintView) {
        const offset = view?.offset ?? 0;
        const [x, y, z] = settings.position;
        const focusDistance = Math.hypot(x - settings.lookAt[0], y - settings.lookAt[1], z - settings.lookAt[2]);
        const distance = view?.distance ?? focusDistance;
        if (!Number.isFinite(focusDistance) || focusDistance <= 0 ||
            !(Number.isFinite(settings.sensorHeight) && settings.sensorHeight > 0) ||
            !(Number.isFinite(settings.focalLength) && settings.focalLength > 0) || !Number.isFinite(settings.fStop)) {
            throw new Error('Camera requires a finite lens and distinct position and look-at points');
        }
        const sceneUnit = settings.sceneUnit ?? 1;
        if (!(Number.isFinite(sceneUnit) && sceneUnit > 0)) throw new Error('sceneUnit must be a positive length in metres');
        const orthoScale = settings.orthoScale ?? 0;
        if (!Number.isFinite(orthoScale) || orthoScale < 0) throw new Error('Invalid orthographic scale');
        if (view && (!Number.isFinite(offset) || !(distance > 0 && Number.isFinite(distance)) || orthoScale > 0)) {
            throw new Error('Print views require a perspective camera, finite offset and positive registration distance');
        }
        program.prep();
        GL.uniform3fv(program.uCameraPosition, settings.position);
        GL.uniform3fv(program.uCameraLookAt, settings.lookAt);
        GL.uniform1f(program.uFocalLength, settings.focalLength);
        GL.uniform1f(program.uSensorHeight, settings.sensorHeight);
        // The entrance pupil has diameter focalLength / fStop in millimetres. Convert its radius to scene units.
        const apertureRadius = settings.focalLength / (2 * settings.fStop) / (1000 * sceneUnit);
        GL.uniform1f(program.uApertureRadius, view || settings.fStop <= 0 ? 0 : apertureRadius);
        GL.uniform1f(program.uFocusDistance, focusDistance);
        GL.uniform1f(program.uOrthoScale, orthoScale);
        GL.uniform1f(program.uViewOffset, offset);
        // Keep the optical axes parallel. Aim each pixel at its centre-view point on the plane.
        GL.uniform1f(program.uFilmShift, offset === 0 ? 0 : -offset / distance);
        program.post();
    }
    beginView(camera, printView);

    return {
        beginView,
        /** Read finished light, bottom row first. Tiles without any are zero. */
        readLight({x, y, width, height}: OutputRegion) {
            const light = new Float32Array(width * height * 4);
            GL.bindFramebuffer(GL.FRAMEBUFFER, frameBuffer);
            GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0, GL.TEXTURE_2D, sweepHistory, 0);
            GL.readPixels(x, y, width, height, GL.RGBA, GL.FLOAT, light);
            GL.bindFramebuffer(GL.FRAMEBUFFER, null);
            return light;
        },
        execute: ({bucket, sample, restoreHistory, saveHistory}: DrawSample) => {
            const {x: xmin, y: ymin} = bucket;
            const width = Math.min(tileSize, resolution.width - xmin);
            const height = Math.min(tileSize, resolution.height - ymin);
            const inputTexture = history.input;
            const outTexture = history.output;
            program.prep();

            GL.activeTexture(GL.TEXTURE0);
            GL.bindTexture(GL.TEXTURE_2D, inputTexture);
            if (sweepHistory && restoreHistory) {
                GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0, GL.TEXTURE_2D, sweepHistory, 0);
                GL.copyTexSubImage2D(GL.TEXTURE_2D, 0, 0, 0, xmin, ymin, width, height);
            }
            GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0, GL.TEXTURE_2D, outTexture, 0);
            GL.drawBuffers([GL.COLOR_ATTACHMENT0]);

            GL.uniform2fv(program.uvOffset, bucket.uvOffset);
            GL.uniform2fv(program.uvScale, bucket.uvScale);

            GL.uniform1i(program.uSample, sample);
            GL.uniform2fv(program.uResolution, [bucket.size, bucket.size]);
            GL.uniform2fv(program.uCanvasResolution, [resolution.width, resolution.height]);
            GL.uniform1i(program.uTexture, 0);

            // Clip in tile-local pixels while keeping the full viewport for history sampling.
            const isPartialTile = width < tileSize || height < tileSize;
            if (isPartialTile) {
                GL.scissor(0, 0, width, height);
                GL.enable(GL.SCISSOR_TEST);
            }
            try {
                program.draw({resolution: tileResolution});
                if (sweepHistory && saveHistory) {
                    GL.bindTexture(GL.TEXTURE_2D, sweepHistory);
                    GL.copyTexSubImage2D(GL.TEXTURE_2D, 0, xmin, ymin, 0, 0, width, height);
                }
            } finally {
                if (isPartialTile) GL.disable(GL.SCISSOR_TEST);
                program.post();
            }

            history.swap();
            return outTexture;
        },
    };
};
