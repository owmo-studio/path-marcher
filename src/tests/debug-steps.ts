import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

export function testDebugSteps(gl: WebGL2RenderingContext) {
    // The brightest pixel of the step view, for rays that pass, graze and hit the default sphere.
    const brightest = (setting: true | number) => {
        const {vert: {quad}, pass: {draw}} = makeShaders({}, {}, {}, '', {DEBUG_DRAW_STEPS: setting});
        const pixels = readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
            void main() {
                startSobol(uvec2(gl_FragCoord.xy), 0u);
                out_rgba = pathTrace(vec3(0, 0, 4), normalize(vec3(vTexcoord * 0.6 - 0.3, -1.0)));
            }`);
        let max = 0;
        for (let i = 0; i < pixels.length; i += 4) max = Math.max(max, pixels[i]);
        return max;
    };
    const byDefault = brightest(true), scaled = brightest(1024);
    if (!(byDefault > 0.02 && byDefault <= 1)) throw Error(`The step view is too dark to read: ${byDefault}`);
    if (byDefault < 1 && Math.abs(byDefault / scaled - 2) > 1e-3) throw Error(`Doubling full scale should halve brightness: ${byDefault}, ${scaled}`);
    if (brightest(1) !== 1) throw Error('A full scale of one step should saturate');

    // The thickness overload is visible. The bare unsigned distance is not.
    const hits = (thickness: string) => {
        const {vert: {quad}, pass: {draw}} = makeShaders({map: `SDF map(vec3 p) {
            return SDF(udQuad(vec3(-1, -1, 0), vec3(1, -1, 0), vec3(1, 1, 0), vec3(-1, 1, 0), p${thickness}), vec3(0));
        }`});
        const pixels = readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
            void main() {
                Ray ray = rayMarch(vec3(vTexcoord * 1.5 - 0.737, 3.17), normalize(vec3(0.02, 0.01, -1.0)));
                out_rgba = vec4(ray.hit ? 1.0 : 0.0);
            }`);
        return pixels.reduce((sum, v) => sum + v, 0) / pixels.length;
    };
    const solid = hits(', 0.01');
    if (solid !== 1) throw Error(`A quad with thickness should stop every ray, stopped ${100 * solid}%`);
    return `The step view reaches ${byDefault.toFixed(3)} by default and follows its scale; a quad with thickness stops every ray (${(100 * hits('')).toFixed(0)}% without).`;
}
