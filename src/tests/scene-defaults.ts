import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

export function testSceneDefaults(gl: WebGL2RenderingContext) {
    // Override only the sky. Primary hits must still see the fallback grey sphere.
    const shaders = makeShaders({environment: 'vec3 environment(vec3 direction) { return vec3(2, 3, 4); }'});
    const fragment = shaders.pass.draw.replace('void main()', 'void originalMain()') + `
        void main() {
            vec3 origin = vec3(0, 0, 4);
            if (vTexcoord.x < 0.5) {
                Ray hit = rayMarch(origin, vec3(0, 0, -1));
                Material m = getMaterial(Hit(hit.matID, hit.point, hit.normal, vec3(0, 0, -1), 1.0, 1.0, 0, hit.steps, false));
                out_rgba = vec4(m.albedo, hit.hit ? hit.dist : -1.0);
            } else {
                startSobol(uvec2(gl_FragCoord.xy), 0u);
                out_rgba = pathTrace(origin, vec3(0, 0, 1));
            }
        }`;
    const pixels = readMaterialSamples(gl, shaders.vert.quad, fragment);
    const width = gl.drawingBufferWidth;
    const sphere = [0.5, 0.5, 0.5, 3];
    const background = [2, 3, 4, 0];
    for (let i = 0; i < pixels.length; i += 4) {
        const pixelCentreX = (i / 4) % width + 0.5;
        const expected = pixelCentreX < width / 2 ? sphere : background;
        if (!pixels.subarray(i, i + 4).every((v, c) => v === expected[c])) {
            throw Error(`Unexpected fallback hit or scene environment at pixel ${i / 4}`);
        }
    }
    return 'Fallback grey sphere and custom HDR environment passed.';
}
