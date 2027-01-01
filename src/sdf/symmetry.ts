import type {Node} from './geometry.js';
import {axialRadius} from './bounds.js';
import {literal, number} from './glsl.js';

export function symmetry(n: Extract<Node, {kind:'mirror' | 'repeat'}>, sample: string) {
    const plane = 'vec3 axis = ' + literal(n.normal) + ';\n    float d = dot(p, axis) - ' + number(n.offset) + ';';
    const half = number(n.spacing / 2);
    if (n.kind === 'mirror') {
        if (n.clip) return `${plane}
    float side = abs(d) - ${half};
    SDF a = ${sample}(p + axis * (${number(n.side)} * side - d));
    ${n.spacing ? 'a.dist = max(a.dist, -side);' : ''}
    return a;`;
        return `${plane}
    SDF a = ${sample}(p - axis * ${half});
    SDF b = ${sample}(p - axis * (2.0 * d + ${half}));
    return opUnion(a, b);`;
    }

    const [low, high] = n.range, step = number(n.spacing);
    const first = Number.isFinite(low), last = Number.isFinite(high);
    const local = (index: string) => `float shift = ${step} * float(${index});
        vec3 q = p - axis * shift;
        ${n.mirror ? 'if ((' + index + ' & 1) != 0) q -= axis * (2.0 * (d - shift));' : ''}
        SDF b = ${sample}(q);
        ${n.clip ? 'b.dist = max(b.dist, abs(d - shift) - ' + half + ');' : ''}`;

    // A nearest-cell fold alone loses offset geometry and overlaps. Finite
    // ranges use the exact union. For open ranges, first obtain an upper
    // limit, then visit every copy that can beat it, including equal ties.
    let range = `int lo = ${low}, hi = ${high};`;
    if (!first || !last) {
        const r = n.clip ? n.spacing/2 : axialRadius(n.child, n.normal);
        if (r === undefined) throw Error('Open repeat needs a bounded field, clip: true or a finite range');
        const extent = r + (n.clip ? 0 : Math.abs(n.offset));
        range = `int nearCell = int(floor(d / ${step} + 0.5));
    ${first ? 'nearCell = max(nearCell, ' + low + ');' : ''}
    ${last ? 'nearCell = min(nearCell, ' + high + ');' : ''}
    float reach;
    {
        ${local('nearCell')}
        reach = max(0.0, b.dist + ${number(extent)});
    }
    int lo = int(floor((d - reach) / ${step}));
    int hi = int(ceil((d + reach) / ${step}));
    ${first ? 'lo = max(lo, ' + low + ');' : ''}
    ${last ? 'hi = min(hi, ' + high + ');' : ''}`;
    }
    return `${plane}
    ${range}
    SDF a = SDF(0.0, vec3(0.0));
    for (int i = lo; i <= hi; ++i) {
        ${local('i')}
        if (i == lo) a = b;
        else a = opUnion(a, b);
    }
    return a;`;
}
