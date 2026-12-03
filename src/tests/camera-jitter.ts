import {readMaterialSamples} from './read-material-samples';
import type {Shaders} from '../ts/shaders';

export function testCameraJitter(gl: WebGL2RenderingContext, shaders: Shaders) {
    const sampleCount = 16384;
    const batchSize = gl.drawingBufferWidth * gl.drawingBufferHeight;
    function replay(x: number, y: number) {
        const fragment = shaders.pass.draw.replace('void main()', 'void originalMain()') + `
            void main() {
                uint index = uint(uSample * ${batchSize} + int(gl_FragCoord.y) * ${gl.drawingBufferWidth} + int(gl_FragCoord.x));
                vec2 jitter = sampleCameraPixel(uvec2(${x}, ${y}), index);
                out_rgba = vec4(jitter, 0.0, 1.0);
            }`;
        return readMaterialSamples(gl, shaders.vert.quad, fragment, Math.ceil(sampleCount / batchSize));
    }

    const center = replay(512, 512);
    const lines: string[] = [];
    for (const [x, y] of [[512, 512], [116, 42], [728, 765]]) {
        const offsets = x === 512 ? center : replay(x, y);
        // Each prefix of 2^8 samples visits every 1-D stratum exactly once.
        for (const axis of [0, 1]) {
            const strata = new Set<number>();
            for (let i = 0; i < 256; i++) strata.add(Math.floor((offsets[4 * i + axis] + 0.5) * 256));
            if (strata.size !== 256) throw Error('Incomplete scrambled Sobol prefix');
        }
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

    // Independent reference values for the original full-Sobol dimension layout.
    // Exercise high sample bits and the last reserved surface, roulette and lens rows.
    const referenceShader = shaders.pass.draw.replace('void main()', 'void originalMain()') + `
        void main() {
            startSobol(uvec2(123, 456), 0x40002001u);
            sobolBounce = 63u;
            out_rgba = 16777216.0 * vec4(sobolSample(CAMERA_X, 0u), surfacePair(DIFFUSE_DIRECTION, 4u).y,
                surfaceSample(PATH_ROULETTE, 2u), sobolSample(LENS_SECTOR, 0u));
        }`;
    const reference = readMaterialSamples(gl, shaders.vert.quad, referenceShader);
    if (![7299204, 7521840, 12712927, 7970849].every((n, i) => n === reference[i])) {
        throw Error('Full-Sobol reference coordinates changed');
    }

    // Deep paths and repeated interior flights must retain stratification
    // and receive distinct coordinates even beyond the tabulated rows.
    const walkShader = shaders.pass.draw.replace('void main()', 'void originalMain()') + `
        void main() {
            uint index = uint(int(gl_FragCoord.y) * ${gl.drawingBufferWidth} + int(gl_FragCoord.x));
            startSobol(uvec2(123, 456), index);
            float first = interiorSample(FLIGHT_DISTANCE, 0u);
            float later = interiorSample(FLIGHT_DISTANCE, 4u);
            sobolBounce = 64u;
            out_rgba = vec4(first, later, interiorSample(FLIGHT_DISTANCE, 0u), interiorSample(FLIGHT_DISTANCE, 4u));
        }`;
    const walks = readMaterialSamples(gl, shaders.vert.quad, walkShader);
    const signatures = new Set<string>();
    for (let channel = 0; channel < 4; channel++) {
        const bins = Array.from({length: 256}, (_, i) => Math.floor(walks[4 * i + channel] * 256));
        if (new Set(bins).size !== 256) throw Error('Deep Sobol coordinate lost stratification');
        signatures.add(bins.join(','));
    }
    if (signatures.size !== 4) throw Error('Repeated Sobol coordinate in an interior walk');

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
