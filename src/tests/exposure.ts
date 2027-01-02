import {createRenderer, type RenderOptions, type RenderPasses} from '../path-marcher.js';
import {createPassFile} from '../save-passes.js';

function same(label: string, actual: ArrayLike<number>, expected: ArrayLike<number>) {
    if (actual.length !== expected.length) throw Error(`${label}: expected ${expected.length} values, received ${actual.length}`);
    for (let i = 0; i < actual.length; i++) {
        if (!Object.is(actual[i], expected[i])) throw Error(`${label}: value ${i} is ${actual[i]}, expected ${expected[i]}`);
    }
}

async function exr(passes: RenderPasses) {
    const file = createPassFile({width: passes.width, height: passes.height});
    file.add(passes);
    return new Uint8Array(await (await file.finish()).arrayBuffer());
}

export async function testExposure(gl: WebGL2RenderingContext) {
    const {canvas} = gl;
    const settings: RenderOptions = {
        scene: {camera: {fStop: 1.4, sceneUnit: 0.05}}, passes: ['beauty', 'diffuse', 'normal'],
        tileSize: 16, maxSamples: 2, noiseThreshold: 0,
    };
    function picture() {
        const {width, height} = canvas, pixels = new Uint8Array(width * height * 4);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        if (gl.getError() || gl.isContextLost()) throw Error('Could not read the exposed picture');
        return pixels;
    }
    async function render(options: RenderOptions) {
        const renderer = createRenderer(canvas, {...settings, ...options});
        const passes = await renderer.render();
        return {renderer, passes, pixels: picture(), blocks: renderer.readNoise()};
    }

    // The default curve, with the light halved in GLSL instead of by the renderer.
    const half = `vec3 displayTransform(vec4 hdr) {
        vec3 light = max(hdr.rgb * 0.5, vec3(0.0));
        return displayLinearToSRGB(light / (1.0 + light));
    }`;
    for (const noiseThreshold of [0, 1]) {
        const sampling = {noiseThreshold, minSamples: 32, maxSamples: noiseThreshold ? 64 : 2};
        const original = await render(sampling), zero = await render({...sampling, exposure: 0});
        same('Zero stops', zero.pixels, original.pixels);
        const dark = await render({...sampling, exposure: -1}), manual = await render({...sampling, displayTransform: half});
        same('One stop down', dark.pixels, manual.pixels);
        if (dark.pixels.every((v, i) => v === original.pixels[i])) throw Error('Exposure did not change the picture');
        if (noiseThreshold) {
            same('Zero stops, noise', zero.blocks!.noise, original.blocks!.noise);
            same('Exposed noise', dark.blocks!.noise, manual.blocks!.noise);
            same('Samples per block', dark.blocks!.samples, manual.blocks!.samples);
            if (dark.blocks!.noise.every((v, i) => v === original.blocks!.noise[i])) throw Error('Exposure did not change the noise');
        } else {
            same('Unscaled beauty', dark.passes.beauty!, original.passes.beauty!);
            same('Unscaled passes in EXR', await exr(dark.passes), await exr(original.passes));
            dark.renderer.present(dark.passes.beauty!, {exposure: 0});
            same('Replace the exposure', picture(), original.pixels);
            dark.renderer.present(dark.passes.beauty!);
            same('Keep the original exposure', picture(), dark.pixels);
        }
    }

    // A region across both eyes. The custom curve shows the fourth channel in blue, which exposure must not scale.
    const curve = (factor: number) => `vec3 displayTransform(vec4 hdr) {
        return vec3(hdr.rg * ${factor.toExponential()}, hdr.a * 0.5);
    }`;
    const stereo = {layout: 'side-by-side', width: 64, height: 40} as const;
    const region = {x: 17, y: 3, width: 32, height: 32, fullWidth: 64, fullHeight: 40};
    const pair = {stereo, region, displayTransform: curve(1)};
    const bright = await render({...pair, exposure: 0.5});
    same('Half a stop up', bright.pixels, (await render({...pair, displayTransform: curve(Math.SQRT2)})).pixels);
    const plain = await render(pair);
    plain.renderer.present(plain.passes.beauty!, {exposure: 0.5});
    same('Present a stereo region', picture(), bright.pixels);

    // During a render, the override belongs to the supplied pixels, not the next sweep.
    const live = createRenderer(canvas, {...settings, ...pair, exportEvery: 1, onExport(passes) {
        if (passes.samples !== 1) return;
        live.present(plain.passes.beauty!, {...region, exposure: 0.5});
        same('Preview during a render', picture(), bright.pixels);
    }});
    await live.render();
    same('After a preview', picture(), plain.pixels);

    const debug = await render({debugView: 'normals', exposure: 2});
    same('Debug view', debug.pixels, (await render({debugView: 'normals'})).pixels);
    debug.renderer.present(debug.passes.beauty!, {exposure: -2});
    same('Present a debug view', picture(), debug.pixels);

    for (const value of [Infinity, -Infinity, NaN, '1', null, false]) {
        const exposure = value as number;
        for (const run of [() => createRenderer(canvas, {exposure}).dispose(), () => debug.renderer.present(debug.passes.beauty!, {exposure})]) {
            try { run(); } catch (error) {
                if (/exposure must be a finite number/.test(String(error))) continue;
                throw error;
            }
            throw Error(`Accepted exposure: ${value}`);
        }
    }
    return 'Exposure matches scaling light in GLSL, including noise, stereo regions and present(). Passes and debug colors stay unchanged.';
}
