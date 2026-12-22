import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

// A black tilted wall under a white sky. A ray that slips through the wall collects sky light.
// Beyond 1,024 units, neighboring 32-bit floats are more than EPSILON apart.
export function testDistantSurfaces(gl: WebGL2RenderingContext) {
    const normal = 'normalize(vec3(0.31, 0.17, 1.0))';
    let worst = 0;
    const distances = [10, 100, 500, 900, 1100, 1500, 2100, 4000, 7000];
    for (const distance of distances) {
        const {vert: {quad}, pass: {draw}} = makeShaders({
            map: `SDF map(vec3 p) { return SDF(dot(p, ${normal}) + ${distance}.37, vec3(0)); }`,
            surfaceMaterial: `Material getMaterial(vec3 id, int steps, float facing, vec3 point, vec3 normal) {
                Material m = newMaterial(id);
                m.albedo = vec3(0.0);
                return m;
            }`,
            environment: 'vec3 environment(vec3 d) { return vec3(1.0); }',
        }, {maxDistance: 20000});
        const fragment = draw.replace('void main()', 'void originalMain()') + `
            void main() {
                vec3 origin = vec3(0.1, 0.2, 0.3);
                vec3 direction = normalize(vec3((vTexcoord - 0.5) * 0.4, -1.0));
                startSobol(uvec2(gl_FragCoord.xy), 0u);
                Ray ray = rayMarch(origin, direction);
                out_rgba = vec4(pathTrace(origin, direction).r, ray.hit ? 1.0 : 0.0, dot(ray.normal, ${normal}), 0.0);
            }`;
        const pixels = readMaterialSamples(gl, quad, fragment);
        let sky = 0, missed = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            if (pixels[i] !== 0) sky++;
            if (pixels[i + 1] !== 1) missed++;
            else worst = Math.max(worst, Math.acos(Math.min(1, pixels[i + 2])) * 180 / Math.PI);
        }
        if (sky || missed) throw Error(`Wall ${distance} units away: ${missed} rays missed it and ${sky} collected sky light`);
    }
    if (worst > 10) throw Error(`Distant wall normals are off by up to ${worst.toFixed(1)}°`);
    return `No ray slipped through a wall ${distances[0]} to ${distances[distances.length - 1]} units away; normals stayed within ${worst.toFixed(1)}°.`;
}
