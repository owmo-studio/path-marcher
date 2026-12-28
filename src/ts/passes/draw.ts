import {bindSobolDirections, SOBOL_UNIT} from '../sobol';
import type {GLResources} from '../gl-resources';
import type {RenderSize, RenderTile} from '../render-buckets.js';
import type {CameraSettings, PrintView} from '../camera.js';
import type {StereoView} from '../stereo.js';
import type {Shaders} from '../shaders.js';
import {FIRST_FREE_UNIT, type LoadedTextures} from '../textures.js';
import {historyUniform, type ImageName, type PassRegion} from '../render-passes.js';
import {makeFrameBuffer, makeProgram, makeFloatTexture, makeTileHistory} from '../webgl.js';

interface Params {
    resources: GLResources;
    SHADERS: Shaders;
    resolution: RenderSize;
    /** Size of the whole picture, where the canvas shows a region of it. */
    fullResolution?: RenderSize;
    tileSize: number;
    keepSweepHistory: boolean;
    /** The images that each draw averages. The first has beauty in front. */
    draws?: ImageName[][];
    /** Those to keep whole, so that they can be read back. */
    keep?: ImageName[];
    camera: CameraSettings;
    printView?: PrintView | StereoView;
    textures?: LoadedTextures;
    /** Draw chosen blocks of pixels instead of whole tiles. */
    blocks?: boolean;
}

interface DrawSample {
    bucket: RenderTile;
    /** The last sample that this draw takes, and how many it takes. */
    sample: number;
    count?: number;
    restoreHistory: boolean;
    saveHistory: boolean;
}

export const makeDrawPass = ({resources, SHADERS, resolution, fullResolution = resolution, tileSize, keepSweepHistory, draws = [['beauty']], keep = [], camera, printView, textures, blocks = false}: Params) => {
    const GL = resources.gl;
    const tileResolution = {width: tileSize, height: tileSize};
    const passes = [SHADERS.pass.draw, ...SHADERS.pass.moreDraws].map((shader, draw) => {
        const frameBuffer = makeFrameBuffer(resources, []);
        const program = makeProgram(
            resources,
            blocks ? SHADERS.vert.blocks : SHADERS.vert.quad,
            shader,
            ['uRoundSamples', 'uSobolDirections', 'uSample', 'uSampleCount', 'uResolution', 'uCanvasResolution', 'uvOffset', 'uvScale', ...draws[draw].map(historyUniform),
                'uCameraPosition', 'uCameraLookAt', 'uFocalLength', 'uSensorHeight', 'uApertureRadius', 'uFocusDistance', 'uOrthoScale', 'uViewOffset', 'uFilmShift', 'uViewDistance', 'uLens', 'uLensViews', 'uGrid'],
            draws[draw].map((_, i) => GL.COLOR_ATTACHMENT0 + i),
            frameBuffer,
        );

        program.prep();
        // The table stays on its unit for every draw.
        if (draw) GL.uniform1i(program.uSobolDirections, SOBOL_UNIT);
        else bindSobolDirections(resources, program.uSobolDirections);
        textures?.bind();
        const images = draws[draw].map((name, i) => {
            const unit = i ? FIRST_FREE_UNIT + i - 1 : 0;
            GL.uniform1i(program[historyUniform(name)], unit);
            return {
                name, unit, history: makeTileHistory(resources, tileResolution),
                // Keep exact running averages between visits. A single tile stays in the ping-pong pair.
                // The same textures hold the passes for reading back.
                whole: keepSweepHistory || keep.includes(name) ? makeFloatTexture(resources, resolution) : null,
            };
        });
        program.post();
        return {program, frameBuffer, images};
    });
    const images = passes.flatMap(pass => pass.images);
    const find = (name: ImageName) => images.find(image => image.name === name)!;
    // Copies go through a framebuffer of their own, with one texture at a time.
    const copyBuffer = makeFrameBuffer(resources, []);
    const copyFrom = (texture: WebGLTexture) => {
        GL.bindFramebuffer(GL.FRAMEBUFFER, copyBuffer);
        GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0, GL.TEXTURE_2D, texture, 0);
    };
    for (const {whole: texture} of images) {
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
    function beginView(settings: CameraSettings, view?: PrintView | StereoView) {
        const offset = view?.offset ?? 0;
        const [x, y, z] = settings.position;
        const lookDistance = Math.hypot(x - settings.lookAt[0], y - settings.lookAt[1], z - settings.lookAt[2]);
        const distance = view?.distance ?? lookDistance;
        if (!Number.isFinite(lookDistance) || lookDistance <= 0 ||
            !(Number.isFinite(settings.sensorHeight) && settings.sensorHeight > 0) ||
            !(Number.isFinite(settings.focalLength) && settings.focalLength > 0) || !Number.isFinite(settings.fStop)) {
            throw new Error('Camera requires a finite lens and distinct position and look-at points');
        }
        const {spread = 0, lens, grid}: Partial<StereoView> = view ?? {}, {columns = 2, views = 0} = lens ?? {};
        if (!(columns >= 2)) throw new Error(`A lenticular print needs at least two columns of pixels for each lens, received ${columns}`);
        // The outermost views are the whole spread apart, and a lens is one view wider than that.
        const lensSpread = views === 1 ? 0 : spread / (1 - 1 / (views || columns));
        const sceneUnit = settings.sceneUnit ?? 1;
        if (!(Number.isFinite(sceneUnit) && sceneUnit > 0)) throw new Error('sceneUnit must be a positive length in metres');
        const orthoScale = settings.orthoScale ?? 0;
        if (!Number.isFinite(orthoScale) || orthoScale < 0) throw new Error('Invalid orthographic scale');
        if (view && (!Number.isFinite(offset) || !(distance > 0 && Number.isFinite(distance)) || orthoScale > 0 && !lens && !grid)) {
            throw new Error('Print views require a perspective camera, finite offset and positive registration distance');
        }
        // The entrance pupil has diameter focalLength / fStop in millimetres. Convert its radius to scene units.
        const apertureRadius = settings.focalLength / (2 * settings.fStop) / (1000 * sceneUnit);
        // The plane in focus is parallel to the sensor, so only the depth of focusAt along the line of sight counts.
        const {focusAt} = settings;
        const focusDistance = focusAt
            ? focusAt.reduce((sum, value, i) => sum + (value - settings.position[i]) * (settings.lookAt[i] - settings.position[i]), 0) / lookDistance
            : lookDistance;
        if (!(focusDistance > 0 && Number.isFinite(focusDistance))) throw new Error('focusAt must be a point in front of the camera');
        for (const {program} of passes) {
            program.prep();
            GL.uniform3fv(program.uCameraPosition, settings.position);
            GL.uniform3fv(program.uCameraLookAt, settings.lookAt);
            GL.uniform1f(program.uFocalLength, settings.focalLength);
            GL.uniform1f(program.uSensorHeight, settings.sensorHeight);
            GL.uniform1f(program.uApertureRadius, view && !lens && !grid || settings.fStop <= 0 ? 0 : apertureRadius);
            GL.uniform1f(program.uFocusDistance, focusDistance);
            GL.uniform1f(program.uOrthoScale, orthoScale);
            GL.uniform1f(program.uViewDistance, distance);
            GL.uniform3f(program.uLens, lens ? columns : 0, (fullResolution.width - columns) / 2, lensSpread);
            GL.uniform1f(program.uLensViews, views);
            GL.uniform4f(program.uGrid, grid?.columns ?? 0, grid?.rows ?? 0, grid?.aspect ?? 0, grid && grid.columns * grid.rows > 1 ? 2 * Math.atan(spread / (2 * distance)) : 0);
            GL.uniform1f(program.uViewOffset, offset);
            // Keep the optical axes parallel. Aim each pixel at its centre-view point on the plane.
            GL.uniform1f(program.uFilmShift, offset === 0 ? 0 : -offset / distance);
            program.post();
        }
    }
    beginView(camera, printView);

    /** The part of a tile that lies on the canvas. */
    const partOnCanvas = ({x, y}: RenderTile) => ({x, y, width: Math.min(tileSize, resolution.width - x), height: Math.min(tileSize, resolution.height - y)});

    return {
        /**
         * Start a round of samples for some blocks of a tile, four numbers each as in blocks.vert.glsl. Every block has to
         * take part in an even number of draws, always the first ones of the round, so that its last average ends up
         * in the same texture as those of all other blocks.
         */
        beginRound(bucket: RenderTile, list: Float32Array) {
            const {x, y, width, height} = partOnCanvas(bucket);
            for (const {program, images} of passes) {
                GL.activeTexture(GL.TEXTURE0);
                for (const {whole, history} of images) {
                    copyFrom(whole!);
                    // Blocks that stop early, or don't take part, must be the same in both.
                    for (const texture of [history.input, history.output]) {
                        GL.bindTexture(GL.TEXTURE_2D, texture);
                        GL.copyTexSubImage2D(GL.TEXTURE_2D, 0, 0, 0, x, y, width, height);
                    }
                }
                program.prep();
                GL.uniform2fv(program.uvOffset, bucket.uvOffset);
                GL.uniform2fv(program.uvScale, bucket.uvScale);
                GL.uniform2fv(program.uResolution, [bucket.size, bucket.size]);
                GL.uniform2fv(program.uCanvasResolution, [fullResolution.width, fullResolution.height]);
                program.setBlocks(list);
                program.post();
            }
        },
        /** Take `samples` more in the first `count` blocks, after `taken` in this round. */
        drawBlocks(bucket: RenderTile, count: number, taken: number, samples: number) {
            const {width, height} = partOnCanvas(bucket);
            GL.enable(GL.SCISSOR_TEST);
            GL.scissor(0, 0, width, height);
            for (const {program, images} of passes) {
                program.prep();
                images.forEach(({unit, history}, i) => {
                    GL.activeTexture(GL.TEXTURE0 + unit);
                    GL.bindTexture(GL.TEXTURE_2D, history.input);
                    GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0 + i, GL.TEXTURE_2D, history.output, 0);
                });
                GL.activeTexture(GL.TEXTURE0);
                GL.uniform1i(program.uRoundSamples, taken);
                GL.uniform1i(program.uSampleCount, samples);
                program.drawBlocks({resolution: tileResolution}, count);
                program.post();
                for (const {history} of images) history.swap();
            }
            GL.disable(GL.SCISSOR_TEST);
        },
        /** Keep the averages of a tile after its round. Returns the light, for the tile and for the whole canvas. */
        endRound(bucket: RenderTile) {
            const {x, y, width, height} = partOnCanvas(bucket);
            GL.activeTexture(GL.TEXTURE0);
            for (const {whole, history} of images) {
                copyFrom(history.input);
                GL.bindTexture(GL.TEXTURE_2D, whole);
                GL.copyTexSubImage2D(GL.TEXTURE_2D, 0, x, y, 0, 0, width, height);
            }
            GL.bindFramebuffer(GL.FRAMEBUFFER, null);
            return {tile: images[0].history.input, whole: images[0].whole!};
        },
        beginView,
        /** Read a kept image, bottom row first. Tiles without a finished sweep are zero. */
        readKept: (image: ImageName, region: PassRegion) => readTexture(find(image).whole!, region),
        /** Read the tile that was drawn last, from its lower left corner. */
        readTile: (image: ImageName, width: number, height: number) =>
            readTexture(find(image).history.input, {x: 0, y: 0, width, height}),
        execute: ({bucket, sample, count = 1, restoreHistory, saveHistory}: DrawSample) => {
            const {x: xmin, y: ymin} = bucket;
            const width = Math.min(tileSize, resolution.width - xmin);
            const height = Math.min(tileSize, resolution.height - ymin);
            // Clip in tile-local pixels while keeping the full viewport for history sampling.
            const isPartialTile = width < tileSize || height < tileSize;

            for (const {program, frameBuffer, images} of passes) {
                program.prep();

                if (restoreHistory) {
                    GL.activeTexture(GL.TEXTURE0);
                    for (const {whole, history} of images) {
                        if (!whole) continue;
                        copyFrom(whole);
                        GL.bindTexture(GL.TEXTURE_2D, history.input);
                        GL.copyTexSubImage2D(GL.TEXTURE_2D, 0, 0, 0, xmin, ymin, width, height);
                    }
                    GL.bindFramebuffer(GL.FRAMEBUFFER, frameBuffer);
                }
                images.forEach(({unit, history}, i) => {
                    GL.activeTexture(GL.TEXTURE0 + unit);
                    GL.bindTexture(GL.TEXTURE_2D, history.input);
                    GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0 + i, GL.TEXTURE_2D, history.output, 0);
                });
                GL.activeTexture(GL.TEXTURE0);

                GL.uniform2fv(program.uvOffset, bucket.uvOffset);
                GL.uniform2fv(program.uvScale, bucket.uvScale);

                GL.uniform1i(program.uSample, sample - count + 1);
                GL.uniform1i(program.uSampleCount, count);
                GL.uniform2fv(program.uResolution, [bucket.size, bucket.size]);
                GL.uniform2fv(program.uCanvasResolution, [fullResolution.width, fullResolution.height]);

                if (isPartialTile) {
                    GL.scissor(0, 0, width, height);
                    GL.enable(GL.SCISSOR_TEST);
                }
                try {
                    program.draw({resolution: tileResolution});
                    if (saveHistory) for (const {whole, history} of images) {
                        if (!whole) continue;
                        copyFrom(history.output);
                        GL.bindTexture(GL.TEXTURE_2D, whole);
                        GL.copyTexSubImage2D(GL.TEXTURE_2D, 0, xmin, ymin, 0, 0, width, height);
                    }
                } finally {
                    if (isPartialTile) GL.disable(GL.SCISSOR_TEST);
                    program.post();
                }
                for (const {history} of images) history.swap();
            }
            return images[0].history.input;
        },
    };
};
