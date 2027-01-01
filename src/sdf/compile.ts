import type {Scene} from '../ts/scene.js';
import {plans} from './plan.js';
import {node, type Definition, type SDF, type Value} from './geometry.js';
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
        function emit(geo: SDF, p: string, active: boolean): string {
            const n = node(geo);
            switch (n.kind) {
                case 'optimization': return emit(n.child, p, n.enabled);
                case 'leaf': {
                    if (n.definition) register(n.definition);
                    const local = n.position.some(Boolean) ? '(' + p + ' - ' + literal(n.position) + ')' : p;
                    const q = rotatePoint(local, n.rotation);
                    return save(field(n, q, args(n.values, q, active)));
                }
                case 'union': {
                    // An incremental union(union(a,b),c) is already a left
                    // fold. Never flatten right operands: union(a,union(b,c))
                    // has different behaviour at material contacts.
                    const tail: SDF[] = [];
                    let head = n;
                    let first = node(head.items[0]);
                    while (first.kind === 'union') {
                        for (let j = head.items.length-1; j > 0; --j) tail.push(head.items[j]);
                        head = first;
                        first = node(head.items[0]);
                    }
                    const items = tail.length ? head.items.concat(tail.reverse()) : head.items;
                    let a = '';
                    for (let i = 0; i < items.length;) {
                        const run = planner.union(items, i, active);
                        if (run) {
                            a = save(run.name + '(' + p + (a ? ', ' + a : '') + ')');
                            i += run.length;
                        } else {
                            const b = emit(items[i++], p, active);
                            if (a) lines.push(a + ' = opUnion(' + a + ', ' + b + ');');
                            else a = b;
                        }
                    }
                    return a;
                }
                case 'binary': {
                    if (n.op === 'union' && n.width) {
                        const run = planner.smoothUnion(geo, active);
                        if (run) return save(run + '(' + p + ')');
                    }
                    const a = emit(n.a, p, active), b = emit(n.b, p, active);
                    const op = operators[n.op] + (n.width ? 'Smooth' : '');
                    const v = save(op + '(' + a + ', ' + b + (n.width ? ', ' + number(n.width) : '') + ')');
                    if (n.material !== 'surface') {
                        const id = Array.isArray(n.material) ? literal(n.material) : (n.material === 'a' ? a : b) + '.matID';
                        lines.push(v + '.matID = ' + id + ';');
                    }
                    return v;
                }
                case 'material': {
                    const v = emit(n.child, p, active);
                    lines.push(v + '.matID = ' + literal(n.id) + ';');
                    return v;
                }
                case 'translate': return emit(n.child, save(p + ' - ' + literal(n.by), 'vec3'), active);
                case 'rotate': case 'scale': {
                    const pivot = literal(n.pivot), delta = '(' + p + ' - ' + pivot + ')';
                    const q = n.kind === 'rotate' ? rotatePoint(delta, n.angles) : delta + ' / ' + number(n.factor);
                    const v = emit(n.child, save(pivot + ' + ' + q, 'vec3'), active);
                    if (n.kind === 'scale') lines.push(v + '.dist *= ' + number(n.factor) + ';');
                    return v;
                }
                case 'warp': {
                    register(n.definition);
                    const b = boundsOf(n.child);
                    const input = 'SDFBounds(' + [!!b, number(b?.outerRadius ?? 0), b?.innerRadius !== undefined, number(b?.innerRadius ?? 0)].join(', ') + ')';
                    const q = save(call(n.definition, p, args(n.values, p, active), input), 'vec4');
                    const v = emit(n.child, q + '.xyz', active);
                    lines.push(v + '.dist *= ' + q + '.w;');
                    return v;
                }
                case 'mirror': case 'repeat': {
                    const child = 'pmChild' + seq++, pattern = 'pmPattern' + seq++;
                    fn(n.child, child, active);
                    register({name: pattern, fields: [], source: 'SDF ' + pattern + '(vec3 p) {\n    ' + symmetry(n, child) + '\n}'});
                    return save(pattern + '(' + p + ')');
                }
            }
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
