import {createRenderer} from '../ts/renderer';
import {makeShaders} from '../ts/shaders';
import {countSweeps, tileSamples} from '../ts/tile-schedule';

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
        expectError(`maxSurfaceHits ${value}`, () => makeShaders({}, {maxSurfaceHits: value}), /bounceLimits\.maxSurfaceHits must be an integer/);
        expectError(`rouletteDepth ${value}`, () => makeShaders({}, {rouletteDepth: value}), /bounceLimits\.rouletteDepth must be an integer/);
    }
    for (const value of [1.5, 0, -1, NaN, Infinity, 2 ** 31]) {
        expectError(`samples ${value}`, () => createRenderer(gl, {samples: value}), /samples must be an integer/);
    }
    for (const value of invalid) {
        expectError(`maxSteps ${value}`, () => makeShaders({}, {maxSteps: value}), /marchLimits\.maxSteps must be an integer/);
    }
    const distances = [0, -1, NaN, Infinity, 1e39];
    for (const value of distances) {
        expectError(`maxDistance ${value}`, () => makeShaders({}, {maxDistance: value}), /marchLimits\.maxDistance must be a positive finite number/);
    }
    for (const value of [0, -1, 1.5, NaN, Infinity]) {
        expectError(`stepScale ${value}`, () => makeShaders({}, {stepScale: value}), /marchLimits\.stepScale must be a number/);
    }
    for (const value of [0, -1, NaN, Infinity]) {
        expectError(`cutFaceReach ${value}`, () => makeShaders({}, {cutFaceReach: value}), /marchLimits\.cutFaceReach must be a positive finite number/);
    }
    expectError('renderer maxSteps', () => createRenderer(gl, {samples: 1, marchLimits: {maxSteps: 0}}), /marchLimits\.maxSteps/);
    makeShaders({}, {rouletteDepth: 1, maxSurfaceHits: 2 ** 31 - 1, maxSteps: 2 ** 31 - 1, maxDistance: 0.5});

    // The reported sweep count matches the schedule: 1, 2, 4, 8, then 8 samples per sweep, plus the stops that were asked for.
    const tiles = [{x: 0, y: 0, size: 1}, {x: 1, y: 0, size: 1}] as unknown as Parameters<typeof tileSamples>[0];
    const sweepEnds = (samples: number, progressive: boolean, stopEvery?: number) => {
        const ends = [...tileSamples(tiles, samples, progressive, () => 3, stopEvery)].filter(({present, tileIndex}) => present && tileIndex === 1).map(({sample}) => sample);
        if (ends.length !== countSweeps(samples, progressive, stopEvery)) throw Error(`countSweeps(${samples}, ${progressive}, ${stopEvery}) disagrees with the schedule: ${ends}`);
        return ends.join();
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
    expectError('scene compile error', () => createRenderer(gl, {samples: 1, scene: {map: brokenMap}}), /\n {2}map:3: return SDF\(d, undefinedMaterial\);/);
    expectError('library compile error', () => createRenderer(gl, {samples: 1, glslLibrary: '#define OK 1\nfloat broken() { return missing; }'}),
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
