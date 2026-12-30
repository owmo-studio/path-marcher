import {createRenderer, type RenderOptions} from '../path-marcher.js';
import {completeRender} from './complete-render';

export async function testPresentation(gl: WebGL2RenderingContext) {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const tileSize = 13;
    const scene = {
        map: 'SDF map(vec3 p) { return SDF(float(MAX_DISTANCE), vec3(0)); }',
        environment: 'vec3 environment(vec3 d) { return vec3(0.25, 1.0, 4.0); }',
    };

    async function capture(display: Pick<RenderOptions, 'displayTransform' | 'postShader'> = {}) {
        const renderer = createRenderer(gl.canvas, {scene, maxSamples: 1, tileSize, ...display});
        try {
            // One sample per tile completes the sweep and its final presentation.
            await completeRender(renderer);
            const rgba = new Uint8Array(width * height * 4);
            gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
            if (gl.getError() || gl.isContextLost()) throw Error('Invalid presentation readback');
            return rgba;
        } finally {
            renderer.dispose();
        }
    }

    // Reinhard maps the fixture to 0.2, 0.5 and 0.8 before sRGB encoding.
    const neutral = await capture();
    const expectedNeutral = [124, 188, 231, 255];
    if (!neutral.every((value, i) => Math.abs(value - expectedNeutral[i % 4]) <= 1)) {
        throw Error('Default display transform or pass-through post changed');
    }

    const shifted = await capture({
        displayTransform: `vec3 displayTransform(vec4 hdr) {
            return vec3(floor(gl_FragCoord.xy), 16.0 * hdr.b) / 255.0;
        }`,
        postShader: `layout(location = 0) out vec4 out_rgba;
        void main() {
            ivec2 neighbor = min(ivec2(gl_FragCoord.xy) + ivec2(1), textureSize(uTexture, 0) - 1);
            out_rgba = texelFetch(uTexture, neighbor, 0);
        }`,
    });
    for (let y = 0; y < height; ++y) {
        for (let x = 0; x < width; ++x) {
            const i = 4 * (y * width + x);
            if (shifted[i] !== Math.min(x + 1, width - 1) || shifted[i + 1] !== Math.min(y + 1, height - 1)
                || shifted[i + 2] !== 64 || shifted[i + 3] !== 255) {
                throw Error(`Incorrect neighboring pixel at (${x}, ${y})`);
            }
        }
    }

    // Colors between two canvas steps mix the nearest two, so gradients show no lines. Black stays black, and greys stay grey.
    const between = await capture({displayTransform: 'vec3 displayTransform(vec4 hdr) { return vec3(100.25, 100.25, 100.8) / 255.0; }'});
    const mean = [0, 1, 2].map(channel => between.reduce((sum, value, i) => i % 4 === channel ? sum + value : sum, 0) / (width * height));
    if (mean.some((value, i) => Math.abs(value - [100.25, 100.25, 100.8][i]) > 0.03)) throw Error(`Steps don't blend: ${mean.map(v => v.toFixed(3))}`);
    if (!between.every((value, i) => i % 4 === 3 || value === 100 || value === 101)) throw Error('Blending moved a color by more than one step');
    if (!between.every((value, i) => i % 4 !== 1 || value === between[i - 1])) throw Error('Blending tinted a grey');
    const black = await capture({displayTransform: 'vec3 displayTransform(vec4 hdr) { return vec3(0.0); }'});
    if (!black.every((value, i) => value === (i % 4 === 3 ? 255 : 0))) throw Error('Black got grain');
    return `Smooth colors between canvas steps, neutral HDR display and diagonal post across ${tileSize}-pixel tiles passed (${width} × ${height}).`;
}
