import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

// A ray that grazes a floor needs more than MAX_STEPS steps to reach it. It should hit
// near the true intersection instead of escaping. A ray far above the floor, or one that
// leaves it at a shallow angle and also runs out of steps, still misses.
export function testMarchBudget(gl: WebGL2RenderingContext) {
    const {vert: {quad}, pass: {draw}} = makeShaders({
        map: 'SDF map(vec3 p) { return SDF(p.y + 0.1, vec3(0)); }',
    });
    const grazing = Math.tan(0.1 * Math.PI / 180);
    const fragment = draw.replace('void main()', 'void originalMain()') + `
        void main() {
            int probe = int(gl_FragCoord.x) % 3;
            vec3 origin = vec3(0), direction = normalize(vec3(1, -${grazing.toFixed(9)}, 0));
            if (probe == 1) {
                origin.y = 1.0;
                direction = vec3(1, 0, 0);
            } else if (probe == 2) {
                origin.y = -0.1 + 1e-4;
                direction = normalize(vec3(1, ${(grazing / 20).toFixed(9)}, 0));
            }
            Ray ray = rayMarch(origin, direction);
            out_rgba = vec4(ray.hit ? 1.0 : 0.0, ray.dist, float(ray.steps), ray.normal.y);
        }`;
    const pixels = readMaterialSamples(gl, quad, fragment);
    const expected = 0.1 / Math.sin(0.1 * Math.PI / 180);
    let worst = 0;
    for (let i = 0; i < pixels.length; i += 4) {
        const probe = (i / 4 % gl.drawingBufferWidth) % 3;
        const [hit, dist, steps, normalY] = pixels.subarray(i, i + 4);
        if (probe === 1 && hit !== 0) throw Error('A ray parallel to the floor and one unit above it hit the floor');
        if (probe === 2 && (hit !== 0 || steps !== 2048)) throw Error(`A ray leaving the floor should exhaust its steps and miss: ${pixels.subarray(i, i + 4)}`);
        if (probe !== 0) continue;
        if (hit !== 1 || Math.abs(normalY - 1) > 1e-3) throw Error(`Grazing ray escaped the floor: ${pixels.subarray(i, i + 4)}`);
        worst = Math.max(worst, Math.abs(dist - expected) / expected);
    }
    if (worst > 0.05) throw Error(`Grazing hit distance off by ${(worst * 100).toFixed(2)}% of ${expected.toFixed(2)}`);
    return `A 0.1° grazing ray hit the floor within ${(worst * 100).toFixed(2)}% of ${expected.toFixed(2)} units; distant parallel and slowly receding rays missed.`;
}
