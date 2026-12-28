// Render a scene with even or adaptive sampling, and hand its light, its samples and its time to run.mjs.
import {CONTEXT_ATTRIBUTES, createRenderer} from '../../src/path-marcher.ts';
import {tuning} from '../../src/ts/adaptive-sampling.ts';
import {artworks} from '../../stress/artworks.js';
import {film} from '../../docs/scenes/film.js';
import {images as heroes} from '../../docs/scenes/heroes.js';

const pictures = {...artworks, ...heroes};

/** Leave out the first samples, for a reference that shares none with the renders it judges. */
function startAfter(gl, skip) {
    const original = gl.shaderSource.bind(gl), first = 'uint(SAMPLE_NUMBER - 1)';
    gl.shaderSource = (shader, source) => {
        if (source.includes('sampleCameraPixel(') && !source.includes(first)) throw Error('The sample numbers have changed');
        original(shader, source.replace(first, `uint(SAMPLE_NUMBER - 1 + ${skip})`));
    };
}

/** Light as 16-bit floats, three to a pixel. */
function halves(light) {
    const out = new Uint16Array(light.length / 4 * 3), number = new Float32Array(1), bits = new Uint32Array(number.buffer);
    for (let i = 0, to = 0; i < light.length; i += 4) for (let c = 0; c < 3; c++) {
        number[0] = Math.max(light[i + c], 0) * (1 + 2 ** -12); // so that cutting off the rest rounds to the nearest
        const exponent = (bits[0] >>> 23 & 255) - 112, fraction = bits[0] >>> 13 & 1023;
        out[to++] = exponent <= 0 ? 0 : exponent >= 31 ? 31743 : exponent << 10 | fraction;
    }
    return out;
}

const base64 = async array => {
    const url = await new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(new Blob([array])); });
    return url.slice(url.indexOf(',') + 1);
};

window.names = Object.keys(pictures);
window.renderPicture = async ({name, scale = 0.5, samples, skip = 0, at = [], limitSeconds = Infinity, keepLight = true, frame = true, tune = {}, ...options}) => {
    Object.assign(tuning, tune);
    const picture = pictures[name], canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES);
    if (skip) startAfter(gl, skip);
    const wanted = new Set(at), frames = {}, marks = [], rounds = [];
    let start, last = 0, submissions = 0;
    const renderer = createRenderer(gl, {
        scene: picture.scene, samples, passes: ['beauty'], presentation: {displayTransform: film}, ...picture.options, ...options,
        onProgress: ({sample, tileIndex, tileCount, sweep}) => {
            last = sample;
            submissions++;
            if (options.noiseThreshold && rounds.length < sweep) rounds.push([sample, (performance.now() - start) / 1000]);
            if (!options.noiseThreshold && tileIndex === tileCount - 1 && wanted.delete(sample)) { frames[sample] = renderer.readPasses().beauty; marks.push([sample, (performance.now() - start) / 1000]); }
        },
    });
    try {
        // The first draw compiles the shader. Keep it out of the time.
        start = performance.now();
        while (!renderer.step()) {
            await new Promise(resolve => frame ? requestAnimationFrame(resolve) : setTimeout(resolve, 0));
            if ((performance.now() - start) / 1000 > limitSeconds) break;
        }
        const seconds = (performance.now() - start) / 1000;
        const light = renderer.readPasses().beauty;
        if (gl.isContextLost()) throw Error('WebGL context lost');
        const noise = options.noiseThreshold ? renderer.readNoise() : undefined;
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        return {
            width: canvas.width, height: canvas.height, seconds, last, marks, submissions, rounds,
            gpu: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
            light: keepLight ? await base64(halves(light)) : undefined,
            frames: Object.fromEntries(await Promise.all(Object.entries(frames).map(async ([sample, data]) => [sample, await base64(halves(data))]))),
            noise: noise && {...noise, samples: await base64(noise.samples), noise: await base64(noise.noise)},
            url: canvas.toDataURL('image/png'),
        };
    } finally {
        renderer.dispose();
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
};
window.ready = true;
