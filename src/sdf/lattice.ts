import {field, literal} from './glsl.js';
import type {Row} from './grid.js';

// A regular array of identical primitives needs no table. Only recognise
// exact progressions: multiplication and both additions have to produce
// the original float32 values, even without a fused multiply-add.
export function lattice(rows: Row[], name: string, prior: boolean) {
    const first = rows[0].leaf;
    if (first.definition) return;
    const params = first.values.map(v => literal(v as number | number[]));
    if (rows.some(({leaf}) => leaf.definition || leaf.name !== first.name ||
        leaf.values.some((v,i) => literal(v as number | number[]) !== params[i]))) return;

    const origin = first.position;
    const delta = (index: number) => rows[index].leaf.position.map((x,i) => x - origin[i]);
    const step = delta(1);
    const exact = (x: number) => Math.fround(x) === x;
    if (!step.every(exact)) return;
    const width = rows.findIndex(({leaf},i) => leaf.position.some((v,j) => v !== origin[j] + i*step[j]));
    const columns = width < 0 ? rows.length : width;
    const rise = width < 0 ? [0,0,0] : delta(width);
    if (columns < 2 || rows.length%columns || !rise.every(exact)) return;
    for (let i = 0; i < rows.length; ++i) {
        for (let j = 0; j < 3; ++j) {
            const x = i%columns * step[j], y = Math.floor(i/columns)*rise[j];
            if (!exact(x) || !exact(y) || !exact(origin[j]+x) || origin[j]+x+y !== rows[i].leaf.position[j]) return;
        }
    }
    return `SDF ${name}(vec3 p${prior ? ', SDF a' : ''}) {
    ${prior ? '' : 'SDF a = ' + field(first, '(p - ' + literal(origin) + ')', params) + ';'}
    for (int i = ${prior ? 0 : 1}; i < ${rows.length}; ++i) {
        vec3 center = ${literal(origin)} + float(i % ${columns}) * ${literal(step)}
            + float(i / ${columns}) * ${literal(rise)};
        a = opUnion(a, ${field(first, '(p - center)', params)});
    }
    return a;
}`;
}
