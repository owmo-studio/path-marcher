import {createRenderer, type ShaderDefines} from '../path-marcher.js';
import {completeRender} from './complete-render';

// Defines reach every pass right after #version, so the header and scene code can test them.
export async function testShaderDefines(gl: WebGL2RenderingContext) {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const scene = {
        map: 'SDF map(vec3 p) { return SDF(float(MAX_DIST), vec3(0)); }',
        environment: `vec3 environment(vec3 d) {
            #if defined(SKY) && !defined(UNSET)
            return vec3(SKY);
            #else
            return vec3(0.0);
            #endif
        }`,
    };
    const renderer = createRenderer(gl, {samples: 1, tileSize: Math.max(width, height), scene, defines: {SKY: 0.25, UNSET: false}});
    try {
        await completeRender(renderer);
        const rgba = new Uint8Array(4);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
        // Reinhard maps 0.25 to 0.2, which sRGB encodes as 124.
        if (Math.abs(rgba[0] - 124) > 1) throw Error(`Define did not reach the environment: ${Array.from(rgba)}`);
    } finally {
        renderer.dispose();
    }

    const debugViews = ['DEBUG_DRAW_NORMALS', 'DEBUG_DRAW_MATIDS', 'DEBUG_DRAW_FACING', 'DEBUG_DRAW_STEPS', 'DEBUG_DRAW_STITCH', 'DEBUG_DRAW_EXHAUSTED'];
    for (const name of debugViews) {
        const debug = createRenderer(gl, {samples: 1, tileSize: Math.max(width, height), defines: {[name]: true}});
        try {
            await completeRender(debug);
        } finally {
            debug.dispose();
        }
    }

    const invalid: ShaderDefines[] = [{'BAD NAME': true}, {MULTI: 'a\nb'}];
    for (const defines of invalid) {
        let error;
        try { createRenderer(gl, {samples: 1, defines}); } catch (cause) { error = cause; }
        if (!(error instanceof Error) || !/^defines/.test(error.message)) throw Error(`Accepted invalid defines ${JSON.stringify(defines)}`);
    }
    return `A numeric define reached the scene, false left a macro undefined, all ${debugViews.length} debug views rendered, and invalid defines were rejected.`;
}
