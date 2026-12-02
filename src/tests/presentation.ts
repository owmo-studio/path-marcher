import {createRenderer, type PresentationOptions} from '../path-marcher.js';

export function testPresentation(gl: WebGL2RenderingContext) {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const tileSize = 13;
    const scene = {
        map: 'SDF map(vec3 p) { return SDF(float(MAX_DIST), vec3(0)); }',
        environment: 'vec3 environment(vec3 d) { return vec3(0.25, 1.0, 4.0); }',
    };

    function capture(presentation?: PresentationOptions) {
        const renderer = createRenderer(gl, {scene, samples: 1, tileSize, presentation});
        try {
            // One sample per tile completes the sweep. readPixels waits for its final presentation.
            const tiles = Math.ceil(width / tileSize) * Math.ceil(height / tileSize);
            for (let i = 0; i < tiles; ++i) renderer.step(0);
            const rgba = new Uint8Array(width * height * 4);
            gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
            if (gl.getError() || gl.isContextLost()) throw Error('Invalid presentation readback');
            return rgba;
        } finally {
            renderer.dispose();
        }
    }

    // Reinhard maps the fixture to 0.2, 0.5 and 0.8 before sRGB encoding.
    const neutral = capture();
    const expectedNeutral = [124, 188, 231, 255];
    if (!neutral.every((value, i) => Math.abs(value - expectedNeutral[i % 4]) <= 1)) {
        throw Error('Default display transform or pass-through post changed');
    }

    const shifted = capture({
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
    return `Neutral HDR display and diagonal post across ${tileSize}-pixel tiles passed (${width} × ${height}).`;
}
