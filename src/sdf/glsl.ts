import type {Definition, Leaf, Vec3} from './geometry.js';

export function number(x: number) {
    const s = String(Math.fround(x));
    return /[e.]/i.test(s) ? s : s + '.0';
}

export const literal = (v: number | number[]) =>
    typeof v === 'number' ? number(v) : 'vec' + v.length + '(' + v.map(number).join(', ') + ')';

export function rotatePoint(p: string, angles: Vec3) {
    // The renderer's matrices already apply the inverse rotation to a column vector.
    return [...'XYZ'].map((a,i) => angles[i] ? 'rotate' + a + '(' + number(angles[i]) + ') * ' : '').join('') + p;
}

export function call(def: Definition, p: string, args: string[], bounds?: string) {
    const params = def.struct ? ', ' + def.struct + '(' + args.join(', ') + ')' : '';
    return def.name + '(' + p + params + (bounds ? ', ' + bounds : '') + ')';
}

export function field(leaf: Leaf, p: string, args: string[]) {
    if (leaf.definition) return call(leaf.definition, p, args);
    const [a,b,c,d,e] = args;
    const id = args[args.length-1];
    let dist: string;
    switch (leaf.name) {
        case 'sphere': dist = 'sdSphere(' + p + ', ' + a + ')'; break;
        case 'box': dist = 'sdBox(' + p + ', ' + a + ')'; break;
        case 'cylinder': dist = 'sdCappedCylinder(' + p + ', ' + a + ', ' + b + ')'; break;
        case 'torus': dist = 'sdTorus(' + p + ', ' + a + ', ' + b + ')'; break;
        case 'plane': dist = '(' + p + ').y'; break;
        case 'quad': dist = 'udQuad(' + [a,b,c,d].map(v => 'vec3(' + v + ', 0.0)').join(', ') + ', ' + p + ', ' + e + ')'; break;
        default: throw Error('Unknown shape: ' + leaf.name);
    }
    return 'SDF(' + dist + ', ' + id + ')';
}
