import {readMaterialSamples} from './read-material-samples';
import type {Shaders} from '../ts/shaders';

export function testCameraJitter(gl: WebGL2RenderingContext, shaders: Shaders) {
    const sampleCount = 16384;
    const batchSize = gl.drawingBufferWidth * gl.drawingBufferHeight;
    function replay(x: number, y: number) {
        const fragment = shaders.pass.draw.replace('void main()', 'void originalMain()') + `
            void main() {
                uint index = uint(1 + uSample * ${batchSize} + int(gl_FragCoord.y) * ${gl.drawingBufferWidth} + int(gl_FragCoord.x));
                uint state;
                vec2 jitter = sampleCameraPixel(uvec2(${x}, ${y}), index, state);
                out_rgba = vec4(jitter, 0.0, 1.0);
            }`;
        return readMaterialSamples(gl, shaders.vert.quad, fragment, Math.ceil(sampleCount / batchSize));
    }

    const center = replay(512, 512);
    const lines: string[] = [];
    for (const [x, y] of [[512, 512], [116, 42], [728, 765]]) {
        const offsets = x === 512 ? center : replay(x, y);
        const corners = [0, 0, 0, 0];
        let sumX = 0, sumY = 0;
        for (let sample = 0; sample < sampleCount; sample++) {
            const dx = offsets[4 * sample], dy = offsets[4 * sample + 1];
            if (!(dx >= -0.5 && dx < 0.5 && dy >= -0.5 && dy < 0.5)) throw Error('Jitter escaped the square pixel');
            sumX += dx;
            sumY += dy;
            if (dx * dx + dy * dy > 0.25) corners[Number(dx >= 0) + 2 * Number(dy >= 0)]++;
        }
        // Each corner outside the inscribed disk occupies (1 - pi/4)/4 of the square.
        const p = (1 - Math.PI / 4) / 4;
        const tolerance = 5 * Math.sqrt(sampleCount * p * (1 - p));
        if (corners.some(n => Math.abs(n - sampleCount * p) > tolerance)) throw Error(`Wrong corner coverage at (${x}, ${y}): ${corners}`);
        if (Math.max(Math.abs(sumX), Math.abs(sumY)) > 5 * Math.sqrt(sampleCount / 12)) throw Error('Jitter is off center');
        lines.push(`(${x}, ${y}): ${corners.join(' / ')} corner samples out of ${sampleCount}`);
    }

    const other = replay(573, 594);
    let matches = 0;
    for (let i = 0; i < sampleCount - 33; i++) {
        const j = 4 * (i + 33), k = 4 * i;
        if (center[j] === other[k] && center[j + 1] === other[k + 1]) matches++;
    }
    if (matches !== 0) throw Error(`Found ${matches} matching camera offsets at a 33-sample shift`);
    lines.push(`Shifted pair: ${matches} of ${sampleCount - 33} offsets matched.`);
    return lines.join('\n');
}
