import {createRenderer} from '../path-marcher.js';
import {completeRender} from './complete-render';

// A host library reaches the draw, view and post passes once each, after the header.
export async function testGlslLibrary(gl: WebGL2RenderingContext) {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const glslLibrary = `
        #define HALF(x) ((x) * 0.5)
        #define LIB_ONE 1.0
        vec3 libReinhard(vec3 radiance) { return radiance / (1.0 + radiance); }
    `;
    const renderer = createRenderer(gl, {
        samples: 1,
        tileSize: Math.max(width, height),
        glslLibrary,
        scene: {
            map: 'SDF map(vec3 p) { return SDF(float(MAX_DIST), vec3(0)); }',
            // The environment also reaches the SDF toolkit, which comes before every scene function.
            environment: 'vec3 environment(vec3 d) { return HALF(vec3(0.5, 2.0, 8.0)) + 0.0 * sdSphere(rotateX(1.0) * d, 1.0); }',
        },
        presentation: {
            displayTransform: `vec3 displayTransform(vec4 hdr) {
                return displayLinearToSRGB(libReinhard(max(hdr.rgb, vec3(0.0))));
            }`,
            postShader: `layout(location = 0) out vec4 out_rgba;
            void main() { out_rgba = LIB_ONE * texelFetch(uTexture, ivec2(gl_FragCoord.xy), 0); }`,
        },
    });
    try {
        await completeRender(renderer);
        const rgba = new Uint8Array(width * height * 4);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
        if (gl.getError() || gl.isContextLost()) throw Error('Invalid library readback');
        // Matches the neutral presentation fixture: Reinhard maps it to 0.2, 0.5 and 0.8.
        const expected = [124, 188, 231, 255];
        if (!rgba.every((value, i) => Math.abs(value - expected[i % 4]) <= 1)) {
            throw Error(`Library output ${Array.from(rgba.slice(0, 4))} differs from ${expected}`);
        }
    } finally {
        renderer.dispose();
    }
    return 'A host library macro and function compiled and ran in the draw, view and post passes; the environment reached the SDF toolkit.';
}
