import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

export function testSeamNormals(gl: WebGL2RenderingContext) {
    // At the touching faces the central-difference gradient vanishes.
    const shaders = makeShaders({map: `SDF map(vec3 p) {
        float above = sdBox(p - vec3(0, 1, 0), vec3(1));
        float below = sdBox(p + vec3(0, 1, 0), vec3(1));
        return SDF(min(above, below), vec3(0));
    }`});
    const seam = shaders.pass.draw.replace('void main()', 'void originalMain()') + `
        void main() {
            vec3 p = vec3(0);
            vec3 direction = vec3(0.0, vTexcoord.x < 0.5 ? -1.0 : 1.0, 0.0);
            Ray ray;
            if (vTexcoord.y < 0.5) {
                ray = rayMarch(p, direction);
            } else {
                vec3 origin = p - direction * 0.25;
                float clearance = -map(origin).dist;
                int queries = SSS_MAX_QUERIES;
                float flight = interiorMarch(origin, direction, 0.25, clearance, queries, ray.hit);
                ray.normal = calcNormal(origin + direction * flight, direction, -1.0);
            }
            out_rgba = vec4(ray.normal - direction, float(ray.hit));
        }`;
    const normals = readMaterialSamples(gl, shaders.vert.quad, seam);
    for (let i = 0; i < normals.length; i += 4) {
        if (normals[i + 3] !== 1 || !normals.subarray(i, i + 3).every(v => Math.abs(v) < 1e-5)) {
            throw Error(`Invalid Touching-box seam normal at test pixel ${i / 4}: ${normals.subarray(i, i + 4)}`);
        }
    }
    return 'Touching-box seam normals passed from both sides.';
}
