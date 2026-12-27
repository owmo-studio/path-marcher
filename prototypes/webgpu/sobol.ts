import {sobolParameters} from '@marcher/ts/sobol-parameters';

/** The renderer's table of Sobol directions, 32 to a row, as src/ts/sobol.ts works it out for WebGL 2. */
export function directionNumbers() {
    const rows = sobolParameters.split('\n').map(row => row.split(' ').map(Number));
    const table = new Uint32Array(rows.length * 32);
    rows.forEach(([polynomial, ...initial], dimension) => {
        const degree = initial.length;
        for (let bit = 0, at = 32 * dimension; bit < 32; bit++, at++) {
            if (bit < degree || !degree) {
                table[at] = (initial[bit] ?? 1) << (31 - bit);
                continue;
            }
            table[at] = table[at - degree] ^ (table[at - degree] >>> degree);
            for (let k = 1; k < degree; k++) if ((polynomial >>> (degree - k)) & 1) table[at] ^= table[at - k];
        }
    });
    return table;
}
