import type {MarchLimits} from '../ts/march-limits';
import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

interface Expectation {
    light: number;
    hit: number;
    exhausted: boolean;
}

// A glowing floor under a white sky, twice as bright. A ray that exhausts its step budget short of
// the march distance lands on the floor if it was about to. Otherwise it ends as absorbed and
// collects nothing, instead of escaping to the sky.
// Probe 0 grazes the floor at 0.1° and reaches it 57.3 units out, probe 1 crosses it at
// 2°, probe 2 runs parallel one unit above it, and probe 3 leaves it at 0.005°.
function marchProbes(gl: WebGL2RenderingContext, limits: MarchLimits, expected: Expectation[]) {
    const {maxSteps = 2048, maxDistance = 128} = limits;
    const {vert: {quad}, pass: {draw}} = makeShaders({
        map: 'SDF map(vec3 p) { return SDF(p.y + 0.1, vec3(0)); }',
        surfaceMaterial: `Material getMaterial(vec3 id, int steps, float facing, vec3 point, vec3 normal) {
            Material m = newMaterial(id);
            m.albedo = vec3(0.0);
            m.emission = vec3(0.5);
            return m;
        }`,
        environment: 'vec3 environment(vec3 d) { return vec3(1.0); }',
    }, {maxSurfaceHits: 1, ...limits});
    const slope = (degrees: number) => Math.tan(degrees * Math.PI / 180).toFixed(9);
    const fragment = draw.replace('void main()', 'void originalMain()') + `
        void main() {
            int probe = int(gl_FragCoord.x) % 4;
            vec3 origin = vec3(0), direction = normalize(vec3(1, -${slope(0.1)}, 0));
            if (probe == 1) direction = normalize(vec3(1, -${slope(2)}, 0));
            if (probe == 2) {
                origin.y = 1.0;
                direction = vec3(1, 0, 0);
            }
            if (probe == 3) {
                origin.y = -0.1 + 1e-4;
                direction = normalize(vec3(1, ${slope(0.005)}, 0));
            }
            startSobol(uvec2(gl_FragCoord.xy), 0u);
            Ray ray = rayMarch(origin, direction);
            out_rgba = vec4(pathTrace(origin, direction).r, ray.hit ? 1.0 : 0.0, float(ray.steps), ray.dist);
        }`;
    const pixels = readMaterialSamples(gl, quad, fragment);
    const labels = ['grazing ray', 'steep ray', 'parallel ray', 'receding ray'];
    for (let i = 0; i < pixels.length; i += 4) {
        const probe = (i / 4 % gl.drawingBufferWidth) % 4;
        const {light, hit, exhausted} = expected[probe];
        const [observedLight, observedHit, steps, dist] = pixels.subarray(i, i + 4);
        const observedExhausted = steps === maxSteps && dist < maxDistance;
        if (observedLight !== light || observedHit !== hit || observedExhausted !== exhausted ||
            (!hit && !exhausted && dist !== maxDistance)) {
            throw Error(`${JSON.stringify(limits)} ${labels[probe]}: expected light ${light}, hit ${hit}, exhausted ${exhausted}; received ${pixels.subarray(i, i + 4)}`);
        }
    }
}

export function testMarchBudget(gl: WebGL2RenderingContext) {
    const absorbed = {light: 0, hit: 0, exhausted: true};
    const floor = {light: 0.5, hit: 1, exhausted: false};
    const almost = {light: 0.5, hit: 1, exhausted: true};
    const sky = {light: 1, hit: 0, exhausted: false};
    // Defaults: the grazing march runs out of steps just above the floor and lands on it.
    marchProbes(gl, {}, [almost, floor, sky, absorbed]);
    // More steps let the grazing ray reach the floor. The receding ray still needs far more.
    marchProbes(gl, {maxSteps: 8192}, [floor, floor, sky, absorbed]);
    // A shorter march distance ends the grazing ray as a miss before the floor.
    marchProbes(gl, {maxDistance: 50}, [sky, floor, sky, absorbed]);
    // With this few steps the steep ray lands, while the grazing one is still too high above the floor.
    marchProbes(gl, {maxSteps: 192}, [absorbed, almost, sky, absorbed]);
    return 'Out of steps, a ray just above the floor landed on it and a receding one was absorbed; maxSteps 8192 reached the grazing floor; maxDistance 50 ended it as a miss.';
}
