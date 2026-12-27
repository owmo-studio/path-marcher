import type {MarchLimits} from '../ts/march-limits';
import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

// A floor, a ball, a thin post and a box. Many rays pass close to them, which is where plain steps get short.
const map = `SDF map(vec3 p) {
    float d = min(p.y, sdSphere(p - vec3(0, 1, 0), 1.0));
    d = min(d, sdCappedCylinder(p - vec3(1.6, 1, 0.4), 0.02, 1.0));
    return SDF(min(d, sdBox(p - vec3(-2, 0.7, -1), vec3(0.7))), vec3(0));
}`;

function march(gl: WebGL2RenderingContext, limits: MarchLimits, probe: string, scene = map) {
    const {vert: {quad}, pass: {draw}} = makeShaders({map: scene}, {maxSteps: 8192, ...limits});
    return readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
        void main() {
            vec2 at = gl_FragCoord.xy / 32.0;
            vec3 origin = vec3(mix(-4.0, 4.0, at.x), 0.8 + 0.6 * sin(at.x * 40.0), 6.0);
            vec3 direction = normalize(vec3((at.x - 0.5) * -0.8, mix(-0.2, 0.15, at.y), -1.0));
            Ray ray = rayMarch(origin, direction, 60.0, true);
            bool blocked = rayMarch(origin, direction, 60.0, false).hit;
            out_rgba = ${probe};
        }`);
}

export function testLongerSteps(gl: WebGL2RenderingContext) {
    const found = 'vec4(ray.dist, float(ray.hit), float(blocked), dot(ray.normal, vec3(1.0, 2.0, 4.0)))', cost = 'vec4(float(ray.steps))';
    const total = (values: Float32Array) => values.reduce((a, b) => a + b);
    const shares: string[] = [];
    // Twice the true distance needs half steps, and longer steps build on those.
    for (const [scene, stepScale] of [[map, 1], [map.replace('return SDF(min(', 'return SDF(2.0 * min('), 0.5]] as const) {
        const plain = march(gl, {stepScale}, found, scene), longer = march(gl, {stepScale, longerSteps: true}, found, scene);
        let changed = 0;
        for (let i = 0; i < plain.length; i += 4) {
            if (plain[i + 1] !== longer[i + 1] || plain[i + 2] !== longer[i + 2] || Math.abs(plain[i] - longer[i]) > 0.02 || Math.abs(plain[i + 3] - longer[i + 3]) > 0.1) changed++;
        }
        // Rays that graze an edge within the hit tolerance can end up on either side of it.
        if (changed > 2) throw Error(`Longer steps changed ${changed} of ${plain.length / 4} rays at step scale ${stepScale}`);
        const share = total(march(gl, {stepScale, longerSteps: true}, cost, scene)) / total(march(gl, {stepScale}, cost, scene));
        if (!(share < 0.8)) throw Error(`Longer steps took ${share} of the steps at step scale ${stepScale}`);
        shares.push(`${(100 * share).toFixed(0)}%`);
    }
    return `Longer steps found the same surfaces in ${shares.join(' and ')} of the steps.`;
}
