import {createRenderer} from '../ts/renderer';
import {makeShaders} from '../ts/shaders';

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
    expectError('renderer maxSteps', () => createRenderer(gl, {samples: 1, marchLimits: {maxSteps: 0}}), /marchLimits\.maxSteps/);
    makeShaders({}, {rouletteDepth: 1, maxSurfaceHits: 2 ** 31 - 1, maxSteps: 2 ** 31 - 1, maxDistance: 0.5});
    return `Rejected ${invalid.length * 2} invalid bounce limits, ${invalid.length + distances.length + 1} invalid march limits and 6 invalid sample counts; accepted the largest GLSL int and a fractional distance.`;
}
