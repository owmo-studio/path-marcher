import {lattice} from './lattice.js';
import type {Bounds} from '../ts/bounds.js';
import type {SceneTextures} from '../ts/textures.js';
import type {OptimizationRow} from './compile.js';
import {isGeometry, node, type Definition, type Leaf, type SDF} from './geometry.js';
import {field, literal} from './glsl.js';
import {makeGrid, type Row} from './grid.js';

// Small expressions are cheaper as ordinary GLSL. Larger runs share a
// float32 loop, even with pruning off: the two modes use identical GLSL.
const minimumRun = 48;
const maxVariants = 8;
const typeKey = (leaf: Leaf) => (leaf.definition ? 'user:' : '') + leaf.name;
const textureWidth = 1024;
const capacity = textureWidth * 2048;

function candidate(geometry: SDF) {
    const n = node(geometry);
    if (n.kind === 'leaf' && n.radii && !n.rotation.some(Boolean) && !n.values.some(isGeometry)) return n;
}

// Unlike the grid (which can truncate outliers), this box must contain
// every outer sphere. Its signed distance is a lower bound on the whole
// hard union. Never elide a call to user code with possible side effects.
function enclosingBox(rows: Row[]) {
    const min = [Infinity, Infinity, Infinity], max = min.map(() => -Infinity);
    for (const {leaf} of rows) {
        if (leaf.definition) return;
        const r = leaf.radii!.outerRadius;
        for (let i = 0; i < 3; ++i) {
            min[i] = Math.min(min[i], leaf.position[i] - r);
            max[i] = Math.max(max[i], leaf.position[i] + r);
        }
    }
    // Pad for rounding the center and extents to shader floats.
    const center = min.map((v,i) => (v + max[i])/2);
    const half = min.map((v,i) => (max[i] - v)/2 + 1e-5 * Math.max(1, Math.abs(v), Math.abs(max[i])));
    if (![...center, ...half].every(x => Number.isFinite(Math.fround(x)))) return;
    return 'sdBox(p - ' + literal(center) + ', ' + literal(half) + ')';
}

export function plans(textures: SceneTextures | undefined, register: (definition: Definition) => void, report: OptimizationRow[], scene?: Bounds) {
    let texture = 'pmRecords';
    for (let i = 1; textures && texture in textures; i++) texture = 'pmRecords' + i;
    const data: number[] = [];
    const pending: {header: number; stride: number; rows: Row[]; smooth: boolean; guarded: boolean; decision: OptimizationRow}[] = [];
    let serial = 0;
    const count = () => data.length / 4;
    const fetch = 'vec4 pmRead(int i) { return texelFetch(' + texture + ', ivec2(i % 1024, i / 1024), 0); }';

    function batch(rows: Row[], active: boolean, prior: boolean, smooth: boolean, nested = false) {
        const name = 'pmRun' + serial;
        const regular = !smooth && lattice(rows, name, prior);
        if (regular) {
            register({name, source: regular, fields: []});
            report.push({geometry: 'union #' + ++serial + ': ' + rows[0].leaf.name,
                instances: rows.length, method: 'Direct', reason: 'Regular array; no data texture needed'});
            return {name, takesPrevious: prior};
        }
        const types = new Map<string, Leaf>();
        for (const {leaf} of rows) {
            if (leaf.definition) register(leaf.definition);
            types.set(typeKey(leaf), leaf);
        }
        const variants = [...types.values()];
        if (variants.length > maxVariants) return;
        const mixed = variants.length > 1;
        const extra = Number(mixed && smooth);
        const stride = Math.ceil(Math.max(...variants.map(v => v.values.flat().length + 4 + extra))/4);
        if (count() + 3 + stride*rows.length > capacity) return;
        register({name:'pmRead', source:fetch, fields:[]});
        const header = count();
        data.push(0,0,0,0, 0,0,0,0, 0,0,0,0);
        for (const {leaf, width} of rows) {
            const tag = variants.findIndex(v => v.name === leaf.name && !!v.definition === !!leaf.definition);
            const end = data.length + stride*4;
            data.push(...leaf.position, smooth ? width : tag, ...leaf.values.flat() as number[]);
            while (data.length < end) data.push(0);
            if (extra) data[end-1] = tag;
        }
        ++serial;
        const decision = {geometry: (smooth ? 'smooth union' : 'union') + ' #' + serial + ': ' + variants.map(v => v.name).join(', '),
            instances: rows.length, method: 'Direct', reason: active ? 'Insufficient separation or index budget' : 'Disabled'};
        report.push(decision);
        const box = !smooth && (prior || nested) ? enclosingBox(rows) : undefined;
        const takesPrevious = prior || !!box;
        if (active) pending.push({header, stride, rows, smooth, guarded: !!box, decision});

        function evaluate(v: Leaf) {
            let j = 0;
            const component = () => 'v' + Math.floor(j/4) + '.' + 'xyzw'[j++%4];
            const params = v.values.map(value => Array.isArray(value)
                ? 'vec' + value.length + '(' + value.map(component).join(',') + ')' : component());
            return field(v, '(p - pos.xyz)', params);
        }
        const reads = Array.from({length: stride-1}, (_,i) => 'vec4 v' + i + ' = pmRead(base + ' + (i+1) + ');');
        const tag = smooth ? 'int(v' + (stride-2) + '.w)' : 'int(pos.w)';
        const body = variants.map((v,i) => (i ? 'else ' : '') + (i === variants.length-1 ? '' : 'if (kind == ' + i + ') ') +
            'b = ' + evaluate(v) + ';').join('\n            ');
        // Some GPUs implement mix(x,y,1) as x + (y-x), which can round
        // differently from y. Outside the blend band copy the winner
        // exactly, just as when the grid drops the losing operand.
        const combine = smooth
            ? `if (i == 0 || a.dist - b.dist >= pos.w) a = SDF(b.dist, b.matID);
            else if (b.dist - a.dist < pos.w) a = opUnionSmooth(a, b, pos.w);`
            : (prior ? '' : 'if (i == 0) a = b; else ') + 'a = opUnion(a, b);';
        // A skipped operand can be a glass boundary even when it cannot
        // win a minimum. Keep the original sequence on all interior reads.
        const retry = !smooth && rows.some(r => r.leaf.radii!.innerRadius === undefined);
        // Zero grid dimensions also turn off the box test: both modes use
        // the same shader. Keep ties, near ties and all contact numbering.
        // A nested group compares against the prefix but does not fold it
        // into the group: the caller still performs the original union.
        const source = `SDF ${name}(vec3 p${takesPrevious ? ', SDF previous' : ''}) {
    vec4 dims = pmRead(${header});${box ? `
#ifndef KEEPS_PIECES
    float lower = ${box};
    if (dims.x > 0.0 && lower > previous.dist + 0.001 + 1e-5 * abs(lower)) return previous;
#endif` : ''}
    vec4 low = pmRead(${header+1});
    vec3 cell = floor((p - low.xyz) * pmRead(${header+2}).xyz);
    bool useGrid = all(greaterThanEqual(cell, vec3(0))) && all(lessThan(cell, dims.xyz));
#ifdef KEEPS_PIECES
    useGrid = useGrid && !inGlass;
#endif
    vec4 span = vec4(0, ${rows.length}, 0, 0);
    if (useGrid) span = pmRead(int(dims.w + cell.x + dims.x * (cell.y + dims.y * cell.z)));
    int start = useGrid ? int(low.w) + int(span.x) * ${stride} : ${header+3};
    SDF a;
    ${retry ? 'for (int attempt = 0; attempt < 2; ++attempt)' : ''} {
        a = ${prior ? 'previous' : 'SDF(0.0, vec3(0.0))'};
        for (int i = 0; i < int(span.y); ++i) {
            int base = start + i * ${stride};
            vec4 pos = pmRead(base);
            ${reads.join('\n            ')}
            ${mixed ? 'int kind = ' + tag + ';' : ''}
            SDF b;
            ${body}
            ${combine}
        }
        ${retry ? `if (span.w == 0.0 || a.dist <= span.z) break;
        start = ${header+3};
        span = vec4(0, ${rows.length}, 0, 0);` : ''}
    }
    return a;
}`;
        register({name, source, fields: []});
        return {name, takesPrevious};
    }

    function union(items: SDF[], start: number, active: boolean, nested: boolean) {
        if (items.length - start < minimumRun) return;
        const rows: Row[] = [];
        const types = new Set<string>();
        for (let i = start; i < items.length; ++i) {
            const leaf = candidate(items[i]);
            if (!leaf || types.add(typeKey(leaf)).size > maxVariants) break;
            rows.push({leaf, width: 0});
        }
        if (rows.length < minimumRun) return;
        const run = batch(rows, active, start > 0, false, nested && rows.length === items.length);
        if (run) return {...run, length: rows.length};
    }

    const noPrefix = new WeakSet<SDF>();
    function smoothUnion(root: SDF, active: boolean) {
        if (noPrefix.has(root)) return;
        const visited: SDF[] = [];
        let current = root;
        const rows: Row[] = [];
        for (;;) {
            const n = node(current);
            if (n.kind !== 'binary' || n.op !== 'union' || n.material !== 'surface' || !n.width) break;
            visited.push(current);
            const leaf = candidate(n.b);
            if (!leaf) {
                visited.forEach(v => noPrefix.add(v));
                return;
            }
            rows.push({leaf, width: n.width});
            current = n.a;
        }
        const first = candidate(current);
        if (!first || rows.length+1 < minimumRun) {
            visited.forEach(v => noPrefix.add(v));
            return;
        }
        rows.push({leaf:first, width:0});
        return batch(rows.reverse(), active, false, true)?.name;
    }

    function finish(): SceneTextures | undefined {
        if (!data.length) return textures;
        // Reserve every full run before assigning space to the indexes.
        // Otherwise an early grid can force later runs into inline code
        // and change shader arithmetic when optimisation is toggled.
        let size = count();
        const indexes = [];
        for (const {header, stride, rows, smooth, guarded, decision} of pending) {
            const grid = makeGrid(rows, smooth, scene);
            if (!grid) continue;
            const space = grid.cells.length/4 + grid.indices.length*stride;
            if (size + space > capacity) {
                decision.reason = 'Index would exceed texture capacity';
                continue;
            }
            size += space;
            indexes.push({header, stride, grid});
            decision.method = 'Spatial grid';
            decision.reason = guarded ? 'Ordered candidates; enclosing box can reject the whole group'
                : 'Ordered candidates; exhaustive outside the grid';
        }
        // Contiguous candidates avoid a dependent texture fetch per shape.
        const height = Math.ceil(size/textureWidth);
        const pixels = new Float32Array(textureWidth*height*4);
        pixels.set(data);
        let start = count();
        for (const {header, stride, grid: {dim,min,scale,cells,indices}} of indexes) {
            pixels.set([...dim, start, ...min, start+cells.length/4, ...scale, 0], header*4);
            pixels.set(cells, start*4);
            start += cells.length/4;
            for (const i of indices) {
                const src = (header + 3 + i*stride)*4;
                pixels.copyWithin(start*4, src, src + stride*4);
                start += stride;
            }
        }
        return {...textures, [texture]: {width: textureWidth, height, format:'rgba32f', filter:'nearest', data:pixels}};
    }
    return {union, smoothUnion, finish};
}
