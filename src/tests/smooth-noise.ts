import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

// snoise blends four corners of a cell, and picks other corners in the next cell. A corner's part has to fade to
// zero before the cell ends, or the noise jumps there and draws thin lines on surfaces that use it.
export function testSmoothNoise(gl: WebGL2RenderingContext) {
    const {vert: {quad}, pass: {draw}} = makeShaders({map: 'SDF map(vec3 p) { return SDF(p.y, vec3(0)); }'});
    const fragment = draw.replace('void main()', 'void originalMain()') + `
        void main() {
            // Two points on each side of a border between cells, which lie where two coordinates are equal.
            vec3 p = vec3(gl_FragCoord.xy * vec2(0.137, 0.071), 1.0) + float(uSample) * vec3(0.31, 0.17, 0.0);
            p.z = p.x;
            const vec3 STEP = vec3(2e-5, 0.0, -2e-5);
            out_rgba = vec4(snoise(p - 2.0 * STEP), snoise(p - STEP), snoise(p + STEP), snoise(p + 2.0 * STEP));
        }`;
    const pixels = readMaterialSamples(gl, quad, fragment, 16);
    let jump = 0, most = 0;
    for (let i = 0; i < pixels.length; i += 4) {
        const [before, near, far, after] = pixels.subarray(i, i + 4);
        // Leave out the slope on both sides.
        jump = Math.max(jump, Math.abs(far - near - ((near - before) + (after - far))));
        most = Math.max(most, Math.abs(near));
    }
    if (!(most > 0.7 && most <= 1)) throw Error(`Noise reaches ${most}, but should come close to 1 and stay below it`);
    if (!(jump < 5e-4)) throw Error(`Noise jumps by ${jump} between two cells`);
    return `Noise reaches ${most.toFixed(3)}, and changes by at most ${jump.toExponential(1)} across a border between cells.`;
}
