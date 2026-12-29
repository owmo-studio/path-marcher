import type {RayMarching} from '../ts/ray-marching';
import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

// March one ray and return [hit, distance, hit x, steps].
function march(gl: WebGL2RenderingContext, scene: {map: string; nextCellWall?: string}, ray: string, limits: RayMarching) {
    const {vert: {quad}, pass: {draw}} = makeShaders(scene, limits);
    const fragment = draw.replace('void main()', 'void originalMain()') + `
        void main() {
            vec3 origin, direction;
            ${ray}
            Ray r = rayMarch(origin, direction);
            out_rgba = vec4(r.hit ? 1.0 : 0.0, r.dist, r.point.x, float(r.steps));
        }`;
    return Array.from(readMaterialSamples(gl, quad, fragment).slice(0, 4));
}

export function testMarchSettings(gl: WebGL2RenderingContext) {
    // This field claims twice the true distance to a thin wall at z = 0, so full steps jump
    // from z = 3 to z = -3. Half steps recover the true distance and stop on the wall.
    const wall = {map: 'SDF map(vec3 p) { return SDF(2.0 * (abs(p.z) - 0.05), vec3(0)); }'};
    const down = 'origin = vec3(0, 0, 3); direction = vec3(0, 0, -1);';
    const full = march(gl, wall, down, {});
    const half = march(gl, wall, down, {stepScale: 0.5});
    if (full[0] !== 0) throw Error(`Full steps should overshoot the wall: ${full}`);
    if (half[0] !== 1 || Math.abs(half[1] - 2.95) > 1e-3) throw Error(`Half steps should hit the wall at 2.95: ${half}`);

    // A tall column fills the cells with x > 2. The field on the near side only measures its own
    // floor, one unit below, so nothing warns the ray before it crosses the cell plane at x = 2.
    const cells = {
        map: 'SDF map(vec3 p) { return SDF(p.x > 2.0 && p.x < 2.5 ? p.y - 5.0 : p.y + 1.0, vec3(0)); }',
        nextCellWall: `vec4 nextCellWall(vec3 p, vec3 d) {
            float t = d.x > 0.0 && p.x < 2.0 ? (2.0 - p.x) / d.x : 1e9;
            return vec4(-1, 0, 0, t);
        }`,
    };
    const across = 'origin = vec3(1.6, 0, 0); direction = vec3(1, 0, 0);';
    const wide = march(gl, cells, across, {});
    const narrow = march(gl, cells, across, {cellWallReach: 0.5});
    if (wide[0] !== 1 || Math.abs(wide[2] - 2) > 1e-3) throw Error(`The default reach should stop at the cell plane: ${wide}`);
    // One unit of clearance is outside a 0.5 reach, so the ray steps from 1.6 to 2.6, past the column.
    if (narrow[0] !== 0) throw Error(`A 0.5 reach should skip the column: ${narrow}`);
    return 'stepScale 0.5 caught a wall that full steps jumped; cellWallReach moved the cell-plane check as documented.';
}
