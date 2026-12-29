import {createRenderer, type DebugView, type ShaderDefines} from '../path-marcher.js';
import {completeRender} from './complete-render';

// Defines reach every pass right after #version, so the header and scene code can test them.
export async function testShaderDefines(gl: WebGL2RenderingContext) {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const scene = {
        map: 'SDF map(vec3 p) { return SDF(float(MAX_DISTANCE), vec3(0)); }',
        environment: `vec3 environment(vec3 d) {
            #if defined(SKY) && !defined(UNSET)
            return vec3(SKY);
            #else
            return vec3(0.0);
            #endif
        }`,
    };
    const renderer = createRenderer(gl.canvas, {maxSamples: 1, tileSize: Math.max(width, height), scene, defines: {SKY: 0.25, UNSET: false}});
    try {
        await completeRender(renderer);
        const rgba = new Uint8Array(4);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
        // Reinhard maps 0.25 to 0.2, which sRGB encodes as 124.
        if (Math.abs(rgba[0] - 124) > 1) throw Error(`Define did not reach the environment: ${Array.from(rgba)}`);
    } finally {
        renderer.dispose();
    }

    // Each view looks different from the picture and from the others, on a ball whose rays run out of steps near its outline.
    const debugViews: DebugView[] = ['normals', 'matIDs', 'facing', 'steps', 'exhausted', 'tiles'], looks = new Map<string, string>();
    for (const debugView of [undefined, ...debugViews]) {
        const debug = createRenderer(gl.canvas, {
            maxSamples: 1, tileSize: 16, debugView, rayMarching: {maxSteps: 12},
            scene: {map: 'SDF map(vec3 p) { return SDF(sdSphere(p, 1.0), vec3(0.2, 0.6, 0.4)); }'},
        });
        try {
            await completeRender(debug);
            const picture = new Uint8Array(width * height * 4);
            gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, picture);
            const look = picture.join();
            if (looks.has(look)) throw Error(`debugView ${debugView} looks like ${looks.get(look)}`);
            looks.set(look, String(debugView));
        } finally {
            debug.dispose();
        }
    }

    const invalid: ShaderDefines[] = [{'BAD NAME': true}, {MULTI: 'a\nb'}];
    for (const defines of invalid) {
        let error;
        try { createRenderer(gl.canvas, {maxSamples: 1, defines}); } catch (cause) { error = cause; }
        if (!(error instanceof Error) || !/^defines/.test(error.message)) throw Error(`Accepted invalid defines ${JSON.stringify(defines)}`);
    }
    let unknown;
    try { createRenderer(gl.canvas, {debugView: 'depth' as DebugView}); } catch (cause) { unknown = String(cause); }
    if (!/debugView must be normals, .*, received depth/.test(unknown ?? '')) throw Error(`Accepted an unknown debugView: ${unknown}`);
    return `A numeric define reached the scene, false left a macro undefined, all ${debugViews.length} debug views rendered, and invalid defines were rejected.`;
}
