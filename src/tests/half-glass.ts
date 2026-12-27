import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

/** White balls that are partly glass, under a white sky. Whatever enters has to come out again, so they can't be told from the sky. */
export function testHalfGlass(gl: WebGL2RenderingContext) {
    const balls = [
        {name: 'polished, a fifth glass', set: 'm.transmission = 0.2; m.roughness = 0.0;'},
        {name: 'satin, half glass', set: 'm.transmission = 0.5; m.roughness = 0.6;'},
        {name: 'half glass, half metal', set: 'm.transmission = 0.5; m.roughness = 0.3; m.metallic = 0.5;'},
        {name: 'half glass under sheen and a coat', set: 'm.transmission = 0.5; m.roughness = 0.3; m.sheen = 1.0; m.sheenRoughness = 0.5; m.clearcoat = 0.5;'},
    ];
    const {vert: {quad}, pass: {draw}} = makeShaders({
        map: 'SDF map(vec3 p) { return SDF(sdSphere(p, 1.0), vec3(1.0)); }',
        surfaceMaterial: `Material getMaterial(Hit hit) {
            Material m = newMaterial(hit.matID);
            m.albedo = vec3(1.0);
            m.ior = 1.5;
            int ball = int(gl_FragCoord.x) % ${balls.length};
            ${balls.map(({set}, i) => `if (ball == ${i}) { ${set} }`).join('\n            ')}
            return m;
        }`,
        environment: 'vec3 environment(vec3 d) { return vec3(1.0); }',
    }, {maxSurfaceHits: 256});
    const pixels = readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
        void main() {
            startSobol(uvec2(gl_FragCoord.xy), uint(uSample));
            vec2 place = 2.0 * shuffledPair(LENS_POINT) - 1.0;
            place *= 0.95 / max(1.0, length(place));
            out_rgba = pathTrace(vec3(place, 3.0), vec3(0.0, 0.0, -1.0));
        }`, 32);
    const sums = balls.map(() => ({light: 0, count: 0}));
    for (let i = 0; i < pixels.length; i += 4) {
        if (!(pixels[i] >= 0 && Number.isFinite(pixels[i]))) throw Error(`Invalid light ${pixels[i]}`);
        const sum = sums[i / 4 % gl.drawingBufferWidth % balls.length];
        sum.light += pixels[i];
        sum.count++;
    }
    const means = sums.map(({light, count}) => light / count);
    const wrong = balls.flatMap(({name}, i) => Math.abs(means[i] - 1) < 0.01 ? [] : [`${name} returns ${(100 * means[i]).toFixed(1)}% of its light`]);
    if (wrong.length) throw Error(wrong.join(', '));
    return `White balls that are partly glass return ${means.map(mean => `${(100 * mean).toFixed(1)}%`).join(', ')} of their light.`;
}
