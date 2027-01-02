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
    const open = !first || !last;
    if (open) {
        const r = n.clip ? n.spacing/2 : axialRadius(n.child, n.normal);
        if (r === undefined) throw Error('Open repeat needs a bounded field, clip: true or a finite range');
        const extent = r + (n.clip ? 0 : Math.abs(n.offset));
        range = `
#ifdef KEEPS_PIECES
    int group = ++pieceCount;
#endif
    int nearCell = int(floor(d / ${step} + 0.5));
    ${first ? 'nearCell = max(nearCell, ' + low + ');' : ''}
    ${last ? 'nearCell = min(nearCell, ' + high + ');' : ''}
    float reach;
    {
        ${local('nearCell')}
        float limit = b.dist;
#ifdef KEEPS_PIECES
        // Inside a solid a non-winning operand can still introduce a contact.
        // The deepest possible negative reading is -extent.
        if (inGlass) limit = max(limit, ${number(extent)});
#endif
        reach = max(0.0, limit + ${number(extent)}) + 0.0001;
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
        ${open ? resetPieces : ''}
        ${local('i')}
        ${open ? cellPiece : ''}
        if (i == lo) a = b;
        else a = opUnion(a, b);
    }
    return a;`;
}

// The search interval moves with p. Do not let the number of cells visited
// renumber another object's pieces. Give each copy a stable negative label
// from its group, cell and local piece instead of its rank in that interval.
const resetPieces = `
#ifdef KEEPS_PIECES
        pieceCount = group;
#endif`;
const cellPiece = `
#ifdef KEEPS_PIECES
        uint key = uint(group) * 2246822519u + uint(i) * 2654435761u + uint(b.piece) * 3266489917u;
        b.piece = int(key | 0x80000000u);
        pieceCount = group;
#endif`;
