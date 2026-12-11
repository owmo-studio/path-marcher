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
    makeShaders({}, {rouletteDepth: 1, maxSurfaceHits: 2 ** 31 - 1});
    return `Rejected ${invalid.length * 2} invalid bounce limits and 6 invalid sample counts; accepted the largest GLSL int.`;
}
