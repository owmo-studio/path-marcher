import {GLResources} from './gl-resources.js';
import type {SkyLight} from './lights.js';
import type {FullScene} from './scene.js';
import {makeSkyScan, type ShaderDefines} from './shaders.js';
import type {LoadedTextures} from './textures.js';
import {makeFloatTexture, makeFrameBuffer, makeProgram} from './webgl.js';

// Cells around and up, about 0.35 degrees wide. The sun and most lamps are larger.
const WIDTH = 1024, HEIGHT = 512;

/**
 * Turn the light in each cell of the sky into the table of sky-light.glsl. Bounces find an even glow well by themselves,
 * so the table leaves out the average, and light checks go to the brighter parts. Returns nothing for a sky without any.
 */
function fillTable(light: Float32Array) {
    const table = new Float32Array(WIDTH * (HEIGHT + 1) * 2), rows = new Float64Array(HEIGHT);
    // The solid angle of a cell in each row.
    const areas = rows.map((_, y) => 2 * Math.PI / WIDTH * (Math.sin(((y + 1) / HEIGHT - 0.5) * Math.PI) - Math.sin((y / HEIGHT - 0.5) * Math.PI)));
    let average = 0;
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) average += light[4 * (y * WIDTH + x)] * areas[y] / (4 * Math.PI);
    const extra = (x: number, y: number) => Math.max(0, light[4 * (y * WIDTH + x)] - average);
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) rows[y] += extra(x, y) * areas[y];
    const total = rows.reduce((sum, row) => sum + row, 0);
    if (!(total > 1e-3 * average && Number.isFinite(total))) return undefined;

    // Running shares that end at exactly 1, however they round.
    const share = (sum: number, whole: number) => whole > 0 ? sum >= whole * (1 - 1e-9) ? 1 : sum / whole : 0;
    let below = 0, squares = 0;
    for (let y = 0; y < HEIGHT; y++) {
        let left = 0;
        for (let x = 0; x < WIDTH; x++) {
            const i = 2 * (y * WIDTH + x), density = extra(x, y) / total;
            table[i] = share(left += extra(x, y) * areas[y], rows[y]);
            table[i + 1] = density;
            squares += density ** 2 * areas[y];
        }
        table[2 * (HEIGHT * WIDTH + y)] = share(below += rows[y], total);
    }
    return {table, average, size: 1 / squares};
}

/**
 * Measure a sky for light checks and keep the table on a texture unit. There is none for an even sky, for one that
 * can't be measured, or when the GPU has no unit left. The renderer then looks for suns instead.
 */
export function makeSkyLight(resources: GLResources, unit: number, scene: FullScene, library?: string, defines?: ShaderDefines, textures?: LoadedTextures): (LoadedTextures & {light: SkyLight}) | undefined {
    const {gl} = resources;
    if (unit >= gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)) return undefined;
    const light = new Float32Array(WIDTH * HEIGHT * 4), scan = new GLResources(gl);
    try {
        const {vert, frag} = makeSkyScan(scene, {SKY_TABLE: `${WIDTH}, ${HEIGHT}`}, library, defines);
        const image = makeFloatTexture(scan, {width: WIDTH, height: HEIGHT});
        const program = makeProgram(scan, vert, frag, [], [gl.COLOR_ATTACHMENT0], makeFrameBuffer(scan, [image]));
        program.prep();
        textures?.bind();
        program.draw({resolution: {width: WIDTH, height: HEIGHT}});
        gl.readPixels(0, 0, WIDTH, HEIGHT, gl.RGBA, gl.FLOAT, light);
        program.post();
    } catch {
        return undefined; // the draw pass reports what is wrong with the scene
    } finally {
        scan.dispose();
    }
    const filled = fillTable(light);
    if (!filled) return undefined;
    const {table, average, size} = filled;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, resources.texture());
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32F, WIDTH, HEIGHT + 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WIDTH, HEIGHT + 1, gl.RG, gl.FLOAT, table);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE0);
    return {
        light: {average, size},
        bind() {
            textures?.bind();
            gl.uniform1i(gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'uSkyTable'), unit);
        },
    };
}
