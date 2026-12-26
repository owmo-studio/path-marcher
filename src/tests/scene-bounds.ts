import type {Bounds} from '../ts/bounds';
import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

// A floor with a ball on it. Rays start above, inside and below the box that holds them, in all directions.
function march(gl: WebGL2RenderingContext, bounds: Bounds | undefined, probe: string) {
    const {vert: {quad}, pass: {draw}} = makeShaders({
        map: 'SDF map(vec3 p) { return SDF(min(p.y, sdSphere(p - vec3(0, 1, 0), 1.0)), vec3(0)); }', bounds,
    }, {maxSteps: 8192});
    return readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
        void main() {
            ivec2 pixel = ivec2(gl_FragCoord.xy);
            vec3 origin = vec3(-3.0, float(pixel.x % 4) * 2.5 + 0.5, 0.3);
            float turn = TAU * (float(pixel.y) + 0.5) / 32.0, rise = (float(pixel.x / 4) - 3.5) / 4.0;
            vec3 direction = normalize(vec3(cos(turn), rise, sin(turn)));
            Ray ray = rayMarch(origin, direction, 40.0, true);
            bool blocked = rayMarch(origin, direction, 40.0, false).hit;
            out_rgba = ${probe};
        }`);
}

export function testSceneBounds(gl: WebGL2RenderingContext) {
    const boxes: Bounds[] = [{max: [Infinity, 2, Infinity]}, {min: [-Infinity, -0.5, -Infinity], max: [Infinity, 2, Infinity]}];
    const found = 'vec4(ray.dist, float(ray.hit), float(blocked), ray.normal.y)', cost = 'vec4(float(ray.steps))';
    const expected = march(gl, undefined, found), steps = march(gl, undefined, cost).reduce((a, b) => a + b);
    let kept = 1;
    for (const bounds of boxes) {
        march(gl, bounds, found).forEach((value, i) => {
            // The two marches stop at different points within the hit tolerance.
            if (!(Math.abs(value - expected[i]) <= 2e-2)) throw Error(`Bounds changed ray ${i >> 2}, value ${i % 4}: ${expected[i]} became ${value}`);
        });
        kept = march(gl, bounds, cost).reduce((a, b) => a + b) / steps;
        if (!(kept < 0.8)) throw Error(`Bounds kept ${kept} of the steps`);
    }
    for (const bad of [{max: [0, 1]}, {min: [0, NaN, 0]}, {min: [0, 2, 0], max: [1, 1, 1]}] as unknown as Bounds[]) {
        let refused = false;
        try { makeShaders({bounds: bad}); } catch { refused = true; }
        if (!refused) throw Error(`Accepted bounds ${JSON.stringify(bad)}`);
    }
    return `Rays found the same surfaces with bounds, in ${(100 * kept).toFixed(0)}% of the steps.`;
}
