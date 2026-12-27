import {bindSobolDirections} from '../sobol';
import type {GLResources} from '../gl-resources';
import type {RenderSize, RenderTile} from '../render-buckets.js';
import type {CameraSettings, PrintView} from '../camera.js';
import type {Shaders} from '../shaders.js';
import {FIRST_FREE_UNIT, type LoadedTextures} from '../textures.js';
import type {ImageName, PassRegion} from '../render-passes.js';
import {makeFrameBuffer, makeProgram, makeFloatTexture, makeTileHistory} from '../webgl.js';

interface Params {
    resources: GLResources;
    SHADERS: Shaders;
    resolution: RenderSize;
    tileSize: number;
    keepSweepHistory: boolean;
    /** The images to average, beauty first. */
    images?: ImageName[];
    /** Those to keep whole, so that they can be read back. */
    keep?: ImageName[];
    camera: CameraSettings;
    printView?: PrintView;
    textures?: LoadedTextures;
}

interface DrawSample {
    bucket: RenderTile;
    /** The last sample that this draw takes, and how many it takes. */
    sample: number;
    count?: number;
    restoreHistory: boolean;
    saveHistory: boolean;
}

export const makeDrawPass = ({resources, SHADERS, resolution, tileSize, keepSweepHistory, images = ['beauty'], keep = [], camera, printView, textures}: Params) => {
    const GL = resources.gl;
    const frameBuffer = makeFrameBuffer(resources, []);
    const program = makeProgram(
        resources,
        SHADERS.vert.quad,
        SHADERS.pass.draw,
        ['uSobolDirections', 'uSample', 'uSampleCount', 'uResolution', 'uTexture', 'uCanvasResolution', 'uvOffset', 'uvScale',
            'uSurfaceHistory', 'uAngleHistory', 'uAovsHistory', 'uCameraPosition', 'uCameraLookAt', 'uFocalLength', 'uSensorHeight', 'uApertureRadius', 'uFocusDistance', 'uOrthoScale', 'uViewOffset', 'uFilmShift'],
        images.map((_, i) => GL.COLOR_ATTACHMENT0 + i),
        frameBuffer,
    );

    program.prep();
    bindSobolDirections(resources, program.uSobolDirections);
    textures?.bind();
    const historyUniforms = {beauty: program.uTexture, surface: program.uSurfaceHistory, angle: program.uAngleHistory, aovs: program.uAovsHistory};
    const units = images.map((_, i) => i ? FIRST_FREE_UNIT + i - 1 : 0);
    images.forEach((name, i) => GL.uniform1i(historyUniforms[name], units[i]));
    program.post();

    const tileResolution = {width: tileSize, height: tileSize};
    const histories = images.map(() => makeTileHistory(resources, tileResolution));

    // Keep exact running averages between visits. A single tile stays in the ping-pong pair.
    // The same textures hold the passes for reading back.
    const whole = images.map(name => keepSweepHistory || keep.includes(name) ? makeFloatTexture(resources, resolution) : null);
    // Copies go through a framebuffer of their own, with one texture at a time.
    const copyBuffer = makeFrameBuffer(resources, []);
    const copyFrom = (texture: WebGLTexture) => {
        GL.bindFramebuffer(GL.FRAMEBUFFER, copyBuffer);
        GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0, GL.TEXTURE_2D, texture, 0);
    };
    for (const texture of whole) {
        if (!texture) continue;
        copyFrom(texture);
        if (GL.checkFramebufferStatus(GL.FRAMEBUFFER) !== GL.FRAMEBUFFER_COMPLETE) {
            throw Error(`Could not allocate ${keepSweepHistory ? 'progressive preview history' : 'the passes'}`);
        }
        GL.bindFramebuffer(GL.FRAMEBUFFER, null);
    }
    const readTexture = (texture: WebGLTexture, {x, y, width, height}: PassRegion) => {
        const pixels = new Float32Array(width * height * 4);
        copyFrom(texture);
        GL.readPixels(x, y, width, height, GL.RGBA, GL.FLOAT, pixels);
        GL.bindFramebuffer(GL.FRAMEBUFFER, null);
        return pixels;
    };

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
        /** Read a kept image, bottom row first. Tiles without a finished sweep are zero. */
        readKept: (image: ImageName, region: PassRegion) => readTexture(whole[images.indexOf(image)]!, region),
        /** Read the tile that was drawn last, from its lower left corner. */
        readTile: (image: ImageName, width: number, height: number) =>
            readTexture(histories[images.indexOf(image)].input, {x: 0, y: 0, width, height}),
        execute: ({bucket, sample, count = 1, restoreHistory, saveHistory}: DrawSample) => {
            const {x: xmin, y: ymin} = bucket;
            const width = Math.min(tileSize, resolution.width - xmin);
            const height = Math.min(tileSize, resolution.height - ymin);
            program.prep();

            if (restoreHistory) {
                GL.activeTexture(GL.TEXTURE0);
                whole.forEach((texture, i) => {
                    if (!texture) return;
                    copyFrom(texture);
                    GL.bindTexture(GL.TEXTURE_2D, histories[i].input);
                    GL.copyTexSubImage2D(GL.TEXTURE_2D, 0, 0, 0, xmin, ymin, width, height);
                });
                GL.bindFramebuffer(GL.FRAMEBUFFER, frameBuffer);
            }
            histories.forEach(({input, output}, i) => {
                GL.activeTexture(GL.TEXTURE0 + units[i]);
                GL.bindTexture(GL.TEXTURE_2D, input);
                GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0 + i, GL.TEXTURE_2D, output, 0);
            });
            GL.activeTexture(GL.TEXTURE0);

            GL.uniform2fv(program.uvOffset, bucket.uvOffset);
            GL.uniform2fv(program.uvScale, bucket.uvScale);

            GL.uniform1i(program.uSample, sample - count + 1);
            GL.uniform1i(program.uSampleCount, count);
            GL.uniform2fv(program.uResolution, [bucket.size, bucket.size]);
            GL.uniform2fv(program.uCanvasResolution, [resolution.width, resolution.height]);

            // Clip in tile-local pixels while keeping the full viewport for history sampling.
            const isPartialTile = width < tileSize || height < tileSize;
            if (isPartialTile) {
                GL.scissor(0, 0, width, height);
                GL.enable(GL.SCISSOR_TEST);
            }
            try {
                program.draw({resolution: tileResolution});
                if (saveHistory) whole.forEach((texture, i) => {
                    if (!texture) return;
                    copyFrom(histories[i].output);
                    GL.bindTexture(GL.TEXTURE_2D, texture);
                    GL.copyTexSubImage2D(GL.TEXTURE_2D, 0, xmin, ymin, 0, 0, width, height);
                });
            } finally {
                if (isPartialTile) GL.disable(GL.SCISSOR_TEST);
                program.post();
            }

            for (const history of histories) history.swap();
            return histories[0].input;
        },
    };
};
