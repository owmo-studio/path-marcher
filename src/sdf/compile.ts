import type {Scene} from '../ts/scene.js';
import {plans} from './plan.js';
import {node, type Node, type Definition, type SDF, type Value} from './geometry.js';
import {boundsOf} from './bounds.js';
import {call, field, literal, number, rotatePoint} from './glsl.js';
import {symmetry} from './symmetry.js';

export interface OptimizationRow {
    geometry: string;
    instances: number;
    method: string;
    reason: string;
}
export type CompileOptions = Omit<Scene, 'map'> & {
    geometry: SDF;
    /** Allow safe pruning (default true). False evaluates all instances, retaining full-precision storage. */
    optimizeMap?: boolean;
    /** Called once with planning decisions, never added to the resulting scene. */
    onOptimizationReport?: (rows: OptimizationRow[]) => void;
};
const operators = {union: 'opUnion', subtract: 'opSubtract', intersect: 'opIntersection'};

/** Build an ordinary scene with a map and any generated textures. No WebGL context is needed. */
export function compile({geometry, optimizeMap = true, onOptimizationReport, ...scene}: CompileOptions): Scene & {map: string} {
    if ('map' in scene) throw Error('sdf.compile takes geometry instead of map');
    const sources = new Map<string,string>();
    const structs = new Set<string>();
    const report: OptimizationRow[] = [];
    let seq = 0;
    function register({name, source, struct}: Definition) {
        if (sources.get(name) === source) return;
        if (sources.has(name) || name === 'map' || (struct && structs.has(struct)))
            throw Error('Conflicting GLSL definition: ' + name);
        if (struct) structs.add(struct);
        sources.set(name, source);
    }
    const planner = plans(scene.textures, register, report, scene.bounds);
    function fn(root: SDF, name: string, enabled: boolean) {
        const lines: string[] = [];
        function save(expr: string, type = 'SDF') {
            const v = 'pmValue' + seq++;
            lines.push(type + ' ' + v + ' = ' + expr + ';');
            return v;
        }
        function args(values: Value[], p: string, active: boolean) {
            return values.map(v => typeof v === 'number' || Array.isArray(v) ? literal(v) : emit(v, p, active));
        }
        // Iterative left fold: an artwork may add thousands of strokes to
        // a sculpture. Never flatten right operands; their grouping affects
        // blends, cutter materials and the order of contacts inside glass.
        function fold(geo: SDF, p: string, active: boolean, previous: string) {
            const pending: (SDF[] | Extract<Node, {kind:'binary'}>)[] = [];
            let a = '';
            for (;;) {
                const n = node(geo);
                if (n.kind === 'binary') {
                    if (n.op === 'union' && n.width) {
                        const run = planner.smoothUnion(geo, active);
                        if (run) {
                            a = save(run + '(' + p + ')');
                            break;
                        }
                    }
                    pending.push(n);
                    geo = n.a;
                } else if (n.kind === 'union') {
                    const tail: SDF[] = [];
                    let head = n;
                    let first = node(head.items[0]);
                    while (first.kind === 'union') {
                        for (let j = head.items.length-1; j > 0; --j) tail.push(head.items[j]);
                        head = first;
                        first = node(head.items[0]);
                    }
                    pending.push(tail.length ? head.items.concat(tail.reverse()) : head.items);
                    if (first.kind !== 'binary') break;
                    geo = head.items[0];
                } else {
                    a = emit(geo, p, active);
                    break;
                }
            }
            for (const n of pending.reverse()) {
                if (Array.isArray(n)) {
                    for (let i = a ? 1 : 0; i < n.length;) {
                        // Only a complete right operand can stand in for a
                        // losing group. A partial result might be cut or blended.
                        const nested = !!previous && pending.length === 1 && i === 0;
                        const run = planner.union(n, i, active, nested);
                        if (run) {
                            a = save(run.name + '(' + p + (run.takesPrevious ? ', ' + (a || previous) : '') + ')');
                            i += run.length;
                        } else {
                            const b = emit(n[i++], p, active, a);
                            if (a) lines.push(a + ' = opUnion(' + a + ', ' + b + ');');
                            else a = b;
                        }
                    }
                } else {
                    const compare = n.op === 'union' && !n.width && n.material !== 'b';
                    const b = emit(n.b, p, active, compare ? a : '');
                    const op = operators[n.op] + (n.width ? 'Smooth' : '');
                    const v = save(op + '(' + a + ', ' + b + (n.width ? ', ' + number(n.width) : '') + ')');
                    if (n.material !== 'surface') {
                        const id = Array.isArray(n.material) ? literal(n.material) : (n.material === 'a' ? a : b) + '.matID';
                        lines.push(v + '.matID = ' + id + ';');
                    }
                    a = v;
                }
            }
            return a;
        }
        function emit(geo: SDF, p: string, active: boolean, previous = ''): string {
            // Walk into local space first. Apply any distance corrections
            // and material overrides in reverse order on the way back out.
            const after: string[] = [];
            let n = node(geo);
            while ('child' in n && n.kind !== 'mirror' && n.kind !== 'repeat') {
                // A transform changes the comparison space, and a material
                // override must never be applied to the previous winner.
                if (n.kind !== 'optimization') previous = '';
                switch (n.kind) {
                    case 'optimization': active = n.enabled; break;
                    case 'material': after.push('.matID = ' + literal(n.id)); break;
                    case 'translate': p = save(p + ' - ' + literal(n.by), 'vec3'); break;
                    case 'rotate': case 'scale': {
                        const pivot = literal(n.pivot), delta = '(' + p + ' - ' + pivot + ')';
                        const q = n.kind === 'rotate' ? rotatePoint(delta, n.angles) : delta + ' / ' + number(n.factor);
                        p = save(pivot + ' + ' + q, 'vec3');
                        if (n.kind === 'scale') after.push('.dist *= ' + number(n.factor));
                        break;
                    }
                    case 'warp': {
                        register(n.definition);
                        const b = boundsOf(n.child);
                        const input = 'SDFBounds(' + [!!b, number(b?.outerRadius ?? 0), b?.innerRadius !== undefined, number(b?.innerRadius ?? 0)].join(', ') + ')';
                        const q = save(call(n.definition, p, args(n.values, p, active), input), 'vec4');
                        p = q + '.xyz';
                        after.push('.dist *= ' + q + '.w');
                        break;
                    }
                }
                geo = n.child;
                n = node(geo);
            }
            let value: string;
            switch (n.kind) {
                case 'leaf': {
                    if (n.definition) register(n.definition);
                    const local = n.position.some(Boolean) ? '(' + p + ' - ' + literal(n.position) + ')' : p;
                    const q = rotatePoint(local, n.rotation);
                    value = save(field(n, q, args(n.values, q, active)));
                    break;
                }
                case 'union': case 'binary': value = fold(geo, p, active, previous); break;
                case 'mirror': case 'repeat': {
                    const child = 'pmChild' + seq++, pattern = 'pmPattern' + seq++;
                    fn(n.child, child, active);
                    register({name: pattern, fields: [], source: 'SDF ' + pattern + '(vec3 p) {\n    ' + symmetry(n, child) + '\n}'});
                    value = save(pattern + '(' + p + ')');
                }
            }
            for (const operation of after.reverse()) lines.push(value + operation + ';');
            return value;
        }
        const result = emit(root, 'p', enabled);
        lines.push('return ' + result + ';');
        if (sources.has(name)) throw Error('Conflicting GLSL definition: ' + name);
        sources.set(name, 'SDF ' + name + '(vec3 p) {\n    ' + lines.join('\n    ') + '\n}');
    }
    fn(geometry, 'map', optimizeMap);
    const textures = planner.finish();
    if (textures) scene.textures = textures;
    if (!report.length) {
        const root = node(geometry);
        report.push({geometry: root.kind === 'leaf' ? root.name : root.kind,
            instances: root.kind === 'union' ? root.items.length : 1, method: 'Direct',
            reason: optimizeMap ? 'No large compatible bounded run' : 'Disabled'});
    }
    onOptimizationReport?.(report);
    return {...scene, map: [...sources.values()].join('\n')};
}
