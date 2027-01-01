import type {SceneTextures} from '../ts/textures.js';
import type {OptimizationRow} from './compile.js';
import {isGeometry, node, type Definition, type Leaf, type SDF} from './geometry.js';
import {field} from './glsl.js';
import {makeGrid, type Row} from './grid.js';

// Small expressions are cheaper as ordinary GLSL. Larger runs share a
// float32 loop, even with pruning off: the two modes use identical GLSL.
const minimumRun = 48;
const textureWidth = 1024;
const capacity = textureWidth * 2048;

function candidate(geometry: SDF) {
    const n = node(geometry);
    if (n.kind === 'leaf' && n.radii && !n.rotation.some(Boolean) && !n.values.some(isGeometry)) return n;
}

export function plans(textures: SceneTextures | undefined, register: (definition: Definition) => void, report: OptimizationRow[]) {
    let texture = 'pmRecords';
    for (let i = 1; textures && texture in textures; i++) texture = 'pmRecords' + i;
    const data: number[] = [];
    const pending: {header: number; grid: NonNullable<ReturnType<typeof makeGrid>>}[] = [];
    let gridSize = 0, serial = 0;
    const count = () => data.length / 4;
    const fetch = 'vec4 pmRead(int i) { return texelFetch(' + texture + ', ivec2(i % 1024, i / 1024), 0); }';

    function batch(rows: Row[], active: boolean, prior: boolean, smooth: boolean) {
        const types = new Map<string, Leaf>();
        for (const {leaf} of rows) {
            if (leaf.definition) register(leaf.definition);
            types.set((leaf.definition ? 'user:' : '') + leaf.name, leaf);
        }
        const variants = [...types.values()];
        if (variants.length > 4) return;
        const stride = Math.ceil(Math.max(...variants.map(v => v.values.flat().length + 4))/4);
        if (count() + gridSize + 3 + stride*rows.length > capacity) return;
        register({name:'pmRead', source:fetch, fields:[]});
        const header = count();
        data.push(0,0,0,0, 0,0,0,0, 0,0,0,0);
        const shape = (leaf: Leaf) => variants.findIndex(v => v.name === leaf.name && !!v.definition === !!leaf.definition);
        for (const {leaf, width} of rows) {
            const values = leaf.values.flat() as number[];
            data.push(...leaf.position, width, ...values);
            while (data.length%4 !== 0 || (count()-header-3)%stride !== 0) data.push(0);
        }
        // Variant IDs live in a separate lane only for heterogeneous runs.
        // Width is unused in a hard union, so reuse it there.
        const mixed = variants.length > 1;
        const tags = count();
        if (mixed && smooth) {
            if (count() + gridSize + rows.length > capacity) {
                data.length = header*4;
                return;
            }
            for (const {leaf} of rows) data.push(shape(leaf),0,0,0);
        }
        if (mixed && !smooth) rows.forEach(({leaf}, i) => { data[(header+3+i*stride)*4+3] = shape(leaf); });
        const grid = active ? makeGrid(rows, smooth) : undefined;
        const space = grid ? grid.cells.length/4 + Math.ceil(grid.indices.length/4) : 0;
        const indexed = !!grid && count() + gridSize + space <= capacity;
        if (indexed) {
            gridSize += space;
            pending.push({header, grid});
        }
        const name = 'pmRun' + serial++;
        report.push({geometry: (smooth ? 'smooth union' : 'union') + ' #' + serial + ': ' + variants.map(v => v.name).join(', '),
            instances: rows.length, method: indexed ? 'Spatial grid' : 'Direct',
            reason: !active ? 'Disabled' : indexed ? 'Ordered candidates; exhaustive outside the grid' : 'Insufficient separation or index budget'});

        function evaluate(v: Leaf) {
            let j = 0;
            const component = () => 'v' + Math.floor(j/4) + '.' + 'xyzw'[j++%4];
            const params = v.values.map(value => Array.isArray(value)
                ? 'vec' + value.length + '(' + value.map(component).join(',') + ')' : component());
            return field(v, '(p - pos.xyz)', params);
        }
        const reads = Array.from({length: stride-1}, (_,i) => 'vec4 v' + i + ' = pmRead(base + ' + (i+1) + ');');
        const tag = smooth ? 'int(pmRead(' + tags + ' + id).x)' : 'int(pos.w)';
        const body = variants.map((v,i) => (i ? 'else ' : '') + (i === variants.length-1 ? '' : 'if (kind == ' + i + ') ') +
            'b = ' + evaluate(v) + ';').join('\n            ');
        const combine = smooth ? 'opUnionSmooth(a, b, pos.w)' : 'opUnion(a, b)';
        // A skipped operand can be a glass boundary even when it cannot
        // win a minimum. Keep the original sequence on all interior reads.
        const source = `SDF ${name}(vec3 p${prior ? ', SDF previous' : ''}) {
    vec4 dims = pmRead(${header});
    vec4 low = pmRead(${header+1});
    vec3 cell = floor((p - low.xyz) * pmRead(${header+2}).xyz);
    bool useGrid = all(greaterThanEqual(cell, vec3(0))) && all(lessThan(cell, dims.xyz));
#ifdef KEEPS_PIECES
    useGrid = useGrid && !inGlass;
#endif
    vec4 span = vec4(0);
    if (useGrid) span = pmRead(int(dims.w + cell.x + dims.x * (cell.y + dims.y * cell.z)));
    SDF a;
    for (int attempt = 0; attempt < 2; ++attempt) {
        a = ${prior ? 'previous' : 'SDF(0.0, vec3(0.0))'};
        int total = useGrid ? int(span.y) : ${rows.length};
        for (int i = 0; i < total; ++i) {
            int id = i;
            if (useGrid) {
                int index = int(span.x) + i;
                id = int(pmRead(int(low.w) + index / 4)[index % 4]);
            }
            int base = ${header+3} + id * ${stride};
            vec4 pos = pmRead(base);
            ${reads.join('\n            ')}
            ${mixed ? 'int kind = ' + tag + ';' : ''}
            SDF b;
            ${body}
            ${prior ? '' : 'if (i == 0) a = b; else '}a = ${combine};
        }
        if (!useGrid || span.w == 0.0 || a.dist <= span.z) break;
        useGrid = false;
    }
    return a;
}`;
        register({name, source, fields: []});
        return name;
    }

    function union(items: SDF[], start: number, active: boolean) {
        if (items.length - start < minimumRun) return;
        const rows: Row[] = [];
        for (let i = start; i < items.length; ++i) {
            const leaf = candidate(items[i]);
            if (!leaf) break;
            rows.push({leaf, width: 0});
        }
        if (rows.length < minimumRun) return;
        const name = batch(rows, active, start > 0, false);
        if (name) return {name, length: rows.length};
    }

    function smoothUnion(root: SDF, active: boolean) {
        let current = root;
        const rows: Row[] = [];
        for (;;) {
            const n = node(current);
            if (n.kind !== 'binary' || n.op !== 'union' || n.material !== 'surface' || !n.width) break;
            const leaf = candidate(n.b);
            if (!leaf) return;
            rows.push({leaf, width: n.width});
            current = n.a;
        }
        const first = candidate(current);
        if (!first || rows.length+1 < minimumRun) return;
        rows.push({leaf:first, width:0});
        return batch(rows.reverse(), active, false, true);
    }

    function finish(): SceneTextures | undefined {
        if (!data.length) return textures;
        // Appending indices last keeps every record address identical with
        // pruning on/off, including later groups in the same shader.
        for (const {header, grid: {dim,min,scale,cells,indices}} of pending) {
            const start = count();
            data.splice(header*4, 12, ...dim, start, ...min, start+cells.length/4, ...scale, 0);
            for (const v of cells) data.push(v);
            for (const i of indices) data.push(i);
            while (data.length%4) data.push(0);
        }
        const height = Math.ceil(count()/textureWidth);
        const pixels = new Float32Array(textureWidth*height*4);
        pixels.set(data);
        return {...textures, [texture]: {width: textureWidth, height, format:'rgba32f', filter:'nearest', data:pixels}};
    }
    return {union, smoothUnion, finish};
}
