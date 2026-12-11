import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

// A black floor under a white sky. A ray that exhausts MAX_STEPS short of MAX_DIST ends
// as absorbed and collects nothing, instead of escaping to the sky.
export function testMarchBudget(gl: WebGL2RenderingContext) {
    const {vert: {quad}, pass: {draw}} = makeShaders({
        map: 'SDF map(vec3 p) { return SDF(p.y + 0.1, vec3(0)); }',
        surfaceMaterial: `Material getMaterial(vec3 id, int steps, float facing, vec3 point, vec3 normal) {
            Material m = newMaterial(id);
            m.albedo = vec3(0.0);
            return m;
        }`,
        environment: 'vec3 environment(vec3 d) { return vec3(1.0); }',
    }, {maxSurfaceHits: 1});
    const slope = (degrees: number) => Math.tan(degrees * Math.PI / 180).toFixed(9);
    // Probe 0 grazes the floor at 0.1°, probe 1 crosses it at 2°, probe 2 runs parallel
    // one unit above it, and probe 3 leaves it at 0.005°.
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
    const expected = [
        {light: 0, hit: 0, exhausted: true, label: 'grazing ray'},
        {light: 0, hit: 1, exhausted: false, label: 'steep ray'},
        {light: 1, hit: 0, exhausted: false, label: 'distant parallel ray'},
        {light: 0, hit: 0, exhausted: true, label: 'receding ray'},
    ];
    for (let i = 0; i < pixels.length; i += 4) {
        const {light, hit, exhausted, label} = expected[(i / 4 % gl.drawingBufferWidth) % 4];
        const [observedLight, observedHit, steps, dist] = pixels.subarray(i, i + 4);
        if (observedLight !== light || observedHit !== hit || (steps === 2048 && dist < 128) !== exhausted) {
            throw Error(`${label}: expected light ${light}, hit ${hit}, exhausted ${exhausted}; received ${pixels.subarray(i, i + 4)}`);
        }
    }
    return 'Exhausted grazing and receding marches were absorbed; the steep hit and the distant miss were unchanged.';
}
