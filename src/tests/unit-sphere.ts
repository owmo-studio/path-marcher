import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

export function testUnitSphere(gl: WebGL2RenderingContext) {
    const {vert: {quad}, pass: {draw}} = makeShaders({
        map: 'SDF map(vec3 p) { return SDF(length(p) - 1.0, vec3(0)); }',
    });
    const fragment = draw.replace('void main()', 'void originalMain()') + `
        void main() {
            int probe = int(gl_FragCoord.x) % 4;
            vec3 origin = vec3(0, 0, 2), direction = vec3(0, 0, -1);
            if (probe == 1) {
                origin = vec3(0, 0, 0.5);
                direction.z = 1.0;
            }
            if (probe == 2) origin.x = 0.999;
            if (probe == 3) origin.x = 1.001;
            Ray ray = rayMarch(origin, direction);
            out_rgba = vec4(ray.normal, ray.hit ? ray.dist : -1.0);
        }`;
    const pixels = readMaterialSamples(gl, quad, fragment);
    const z = Math.sqrt(1 - 0.999 ** 2);
    const expected = [[0, 0, 1, 1], [0, 0, 1, 0.5], [0.999, 0, z, 2 - z]];
    for (let i = 0; i < pixels.length; i += 4) {
        const probe = (i / 4 % gl.drawingBufferWidth) % 4;
        if (probe === 3) {
            if (pixels[i + 3] !== -1) throw Error('Near-tangent ray falsely hit the sphere');
        } else if (!expected[probe].every((v, c) => Math.abs(pixels[i + c] - v) <= 0.001)) {
            throw Error(`Sphere probe ${probe} expected normal and distance ${expected[probe]}, received ${pixels.subarray(i, i + 4)}`);
        }
    }
    return 'Unit sphere entry, inside exit, grazing hit and near miss passed.';
}
