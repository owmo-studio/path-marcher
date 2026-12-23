import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

// Two random pairs in one pixel have to be independent, or that pixel settles on the wrong color. Both
// then fall in their lower half together a quarter of the time, in every pixel and not just on average.
export function testShuffledPairs(gl: WebGL2RenderingContext) {
    const {vert: {quad}, pass: {draw}} = makeShaders();
    const samples = 256, size = gl.drawingBufferWidth * gl.drawingBufferHeight;
    const pixels = readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
        void main() {
            startSobol(uvec2(gl_FragCoord.xy), uint(uSample));
            vec2 light = shuffledPair(LIGHT_POINT), distance = shuffledPair(SCATTER_DISTANCE);
            sobolBounce = 1u;
            vec2 nextLight = shuffledPair(LIGHT_POINT);
            out_rgba = vec4(light.x < 0.5 && distance.x < 0.5, light.x < 0.5 && nextLight.x < 0.5,
                light.y < 0.5 && distance.y < 0.5, light.x < 0.5 && light.y < 0.5);
        }`, samples);
    const errors = ['two uses', 'two bounces', 'second numbers', 'one pair'].map((name, c) => {
        let squares = 0;
        for (let pixel = 0; pixel < size; pixel++) {
            let together = 0;
            for (let sample = 0; sample < samples; sample++) together += pixels[4 * (sample * size + pixel) + c];
            squares += (together / samples - 0.25) ** 2;
        }
        return {name, error: Math.sqrt(squares / size)};
    });
    // Plain random numbers would miss by 0.027 here. Within one pair the spread is exact.
    const report = errors.map(({name, error}) => `${name} ${error.toFixed(4)}`).join(', ');
    if (errors.some(({name, error}) => !(error < (name === 'one pair' ? 1e-6 : 0.03)))) throw Error(`Shuffled pairs move together: ${report}`);
    return `Shuffled pairs are independent in every pixel. Typical error: ${report}.`;
}
