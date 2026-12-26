import type {GLResources} from './gl-resources';
import {sobolParameters} from './sobol-parameters';

// Each row holds a primitive polynomial followed by its odd initial direction numerators.
// Expand them once on the CPU. The integer texture keeps large tables out of shader source.
const columns = 32;
/** Rows in the direction table. Shaders check their highest coordinate against it. */
export const SOBOL_ROWS = sobolParameters.split('\n').length;
let directions: Uint32Array | undefined;

export function directionNumbers() {
    if (directions) return directions;
    const parameters = sobolParameters.split('\n');
    const table = new Uint32Array(parameters.length * columns);
    for (let dimension = 0; dimension < parameters.length; dimension++) {
        const row = parameters[dimension].split(' ').map(Number);
        const degree = row.length - 1;
        const base = dimension * columns;
        for (let bit = 0; bit < columns; bit++) {
            let value = 1 << (31 - bit);
            if (bit < degree) {
                value = row[bit + 1] << (31 - bit);
            } else if (degree > 0) {
                value = table[base + bit - degree];
                value ^= value >>> degree;
                for (let k = 1; k < degree; k++) {
                    if ((row[0] >>> (degree - k)) & 1) value ^= table[base + bit - k];
                }
            }
            table[base + bit] = value;
        }
    }
    directions = table;
    return table;
}

/** Bind the read-only direction table on unit one. Draw history and presentation use unit zero. */
export function bindSobolDirections(resources: GLResources, uniform: WebGLUniformLocation | null) {
    if (uniform === null) return;
    const gl = resources.gl;
    const texture = resources.texture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const data = directionNumbers();
    const height = data.length / columns;
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32UI, columns, height);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, height, gl.RED_INTEGER, gl.UNSIGNED_INT, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.uniform1i(uniform, 1);
    gl.activeTexture(gl.TEXTURE0);
}
