import {createRenderer} from '../path-marcher.js';
import * as sdf from '../sdf.js';
import {completeRender} from './complete-render.js';

// Light can reach the camera either directly from the panel or through a glass
// tile touching it. Losing the buried contact cannot be caught by primary IDs alone.
export async function testSdfOptimization(gl: WebGL2RenderingContext) {
    const tiles = Array.from({length:64}, (_,i) => sdf.shape.box({
        position:[(i%8-3.5)*0.5, (Math.floor(i/8)-3.5)*0.5, 0.125],
        halfSize:[0.1875,0.1875,0.125], matID:[1,i/63,0.73]
    }));
    const panel = sdf.shape.box({position:[0,0,-0.125], halfSize:[2.25,2.25,0.125], matID:[2,0,0]});
    const geometry = sdf.union(...tiles, panel);
    const passes = ['beauty','albedo','normal','averageDepth','alpha','emission','transmission'] as const;
    async function render(optimizeMap: boolean, tileSize: number) {
        const scene = sdf.compile({
            geometry, optimizeMap,
            camera:{position:[0,0,4],lookAt:[0,0,0],orthoScale:4},
            bounds:{min:[-2.3,-2.3,-0.3],max:[2.3,2.3,0.3]},
            environment:'vec3 environment(vec3 d) { return vec3(0.0); }',
            getMaterial:`Material getMaterial(Hit hit) {
                Material m = newMaterial();
                if (hit.matID.x == 1.0) {
                    m.transmission = 1.0; m.ior = 1.5; m.roughness = 0.0;
                    m.transmissionColor = vec3(0.2 + 0.7 * hit.matID.y, hit.matID.z, 0.9);
                } else {
                    m.albedo = vec3(0.0); m.emission = vec3(1.5, 1.0, 0.8);
                }
                return m;
            }`,
            aovs:{code:'vec3 code(Hit hit) { return hit.matID; }'},
            onOptimizationReport(rows) {
                const expected = optimizeMap ? 'Spatial grid' : 'Direct';
                if (rows.length !== 1 || rows[0].method !== expected || rows[0].instances !== tiles.length + 1)
                    throw Error(`Expected a single ${expected} run, got ${JSON.stringify(rows)}`);
            }
        });
        const renderer = createRenderer(gl.canvas, {scene, tileSize, maxSamples:2, maxBounces:4,
            noiseThreshold:0, passes:[...passes,'code']});
        try {
            await completeRender(renderer);
            const display = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
            gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, display);
            const result = renderer.readPasses();
            if (result.samples !== 2 || !result.transmission?.some(v => v > 0) || !result.emission?.some(v => v > 0))
                throw Error('Expected both transmitted light and direct emission');
            return {display, result};
        } finally {
            renderer.dispose();
        }
    }
    function same(label: string, a: ArrayLike<number>, b: ArrayLike<number>) {
        if (!a || !b || a.length !== b.length) throw Error(`Missing or incomplete ${label}`);
        for (let i = 0; i < a.length; i++) {
            if (!Number.isFinite(a[i]) || a[i] !== b[i]) throw Error(`${label}[${i}]: ${a[i]} vs ${b[i]}`);
        }
    }
    const full = await render(false, 16);
    for (const size of [16,11]) {
        const auto = await render(true, size);
        same('display', full.display, auto.display);
        same('material', full.result.aovs.code, auto.result.aovs.code);
        for (const p of passes) same(p, full.result[p]!, auto.result[p]!);
    }
    return 'Touching glass tiles matched exhaustive evaluation on the canvas and in all passes at two tile sizes.';
}
