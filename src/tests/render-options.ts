import {createRenderer} from '../ts/renderer';
import {makeShaders} from '../ts/shaders';
import {tileSamples} from '../ts/tile-schedule';

function expectError(label: string, run: () => unknown, pattern: RegExp) {
    try {
        run();
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (!pattern.test(message)) throw Error(`${label}: unexpected error "${message}"`);
        return;
    }
    throw Error(`${label}: expected an error`);
}

// Invalid limits fail in TypeScript with a named option, before any shader compiles.
export function testRenderOptions(gl: WebGL2RenderingContext) {
    const invalid = [1.5, 0, -1, NaN, Infinity, 2 ** 31];
    for (const value of invalid) {
        expectError(`maxBounces ${value}`, () => makeShaders({}, {maxBounces: value}), /^maxBounces must be an integer/);
        expectError(`minBounces ${value}`, () => makeShaders({}, {minBounces: value}), /^minBounces must be an integer/);
    }
    for (const value of [1.5, 0, -1, NaN, Infinity, 2 ** 31]) {
        expectError(`maxSamples ${value}`, () => createRenderer(gl.canvas, {maxSamples: value}), /^maxSamples must be an integer/);
    }
    for (const value of invalid) {
        expectError(`maxSteps ${value}`, () => makeShaders({}, {maxSteps: value}), /rayMarching\.maxSteps must be an integer/);
    }
    const distances = [0, -1, NaN, Infinity, 1e39];
    for (const value of distances) {
        expectError(`maxDistance ${value}`, () => makeShaders({}, {maxDistance: value}), /rayMarching\.maxDistance must be a positive finite number/);
    }
    for (const value of [0, -1, 1.5, NaN, Infinity]) {
        expectError(`stepScale ${value}`, () => makeShaders({}, {stepScale: value}), /rayMarching\.stepScale must be a number/);
    }
    for (const value of [0, -1, NaN, Infinity]) {
        expectError(`cellWallReach ${value}`, () => makeShaders({}, {cellWallReach: value}), /rayMarching\.cellWallReach must be a positive finite number/);
    }
    expectError('renderer maxSteps', () => createRenderer(gl.canvas, {maxSamples: 1, rayMarching: {maxSteps: 0}}), /rayMarching\.maxSteps/);
    makeShaders({}, {minBounces: 1, maxBounces: 2 ** 31 - 1, maxSteps: 2 ** 31 - 1, maxDistance: 0.5});

    // Sweeps end after 1, 2, 4, 8, then 8 more samples each, plus the stops that were asked for. Every draw counts as one sample that was taken.
    const tiles = [{x: 0, y: 0, size: 1}, {x: 1, y: 0, size: 1}] as unknown as Parameters<typeof tileSamples>[0];
    const sweepEnds = (samples: number, progressive: boolean, stopEvery?: number) => {
        const draws = [...tileSamples(tiles, samples, progressive, stopEvery)];
        if (draws.length !== 2 * samples || draws.some(({taken, final}, i) => taken !== i + 1 || final !== (i === draws.length - 1))) throw Error(`Miscounted ${samples} samples, progressive ${progressive}, stops every ${stopEvery}`);
        return draws.filter(({present, tileIndex}) => present && tileIndex === 1).map(({sample}) => sample).join();
    };
    for (const progressive of [true, false]) {
        for (let samples = 1; samples <= 100; samples++) {
            for (const stopEvery of [undefined, 1, 2, 3, 4, 5, 6, 8, 12, 16, 64, 100, 101]) sweepEnds(samples, progressive, stopEvery);
        }
    }
    const schedules = [sweepEnds(30, true), sweepEnds(30, false), sweepEnds(30, true, 16), sweepEnds(30, true, 10), sweepEnds(30, false, 10)];
    if (schedules.join(' ') !== '1,2,4,8,16,24,30 30 1,2,4,8,16,24,30 1,2,4,8,10,16,20,24,30 10,20,30') throw Error(`Unexpected sweeps: ${schedules.join(' ')}`);

    // Compile errors name the module and its own line.
    const brokenMap = 'SDF map(vec3 p) {\n    float d = length(p) - 1.0;\n    return SDF(d, undefinedMaterial);\n}';
    expectError('scene compile error', () => createRenderer(gl.canvas, {maxSamples: 1, scene: {map: brokenMap}}), /\n {2}map:3: return SDF\(d, undefinedMaterial\);/);
    expectError('library compile error', () => createRenderer(gl.canvas, {maxSamples: 1, glslLibrary: '#define OK 1\nfloat broken() { return missing; }'}),
        /\n {2}library:2: float broken\(\) \{ return missing; \}/);

    // The draw shader refuses to compile if its highest Sobol coordinate passes the table.
    const {pass: {draw}} = makeShaders();
    function compiles(source: string) {
        const shader = gl.createShader(gl.FRAGMENT_SHADER)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
        gl.deleteShader(shader);
        return ok;
    }
    const rows = /SOBOL_LAST_ROW < (\d+)u/.exec(draw)?.[1];
    if (rows !== '1797' || !compiles(draw)) throw Error(`Draw shader should compile against a ${rows}-row Sobol table`);
    if (compiles(draw.replace('SOBOL_LAST_ROW < 1797u', 'SOBOL_LAST_ROW < 1796u'))) throw Error('Sobol table guard did not stop compilation');
    return `Rejected ${invalid.length * 2} invalid bounce limits, ${invalid.length + distances.length + 1} invalid march limits and 6 invalid sample counts; accepted the largest GLSL int and a fractional distance; the Sobol table guard holds.`;
}
