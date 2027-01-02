import {isGeometry, make, node, scalar, vec3, type BooleanOptions, type Operation, type SDF, type Vec3} from './geometry.js';

function combine(op: Operation, a: SDF, b: SDF, {material = 'surface'}: BooleanOptions = {}, width?: number) {
    node(a);
    node(b);
    if (Array.isArray(material)) material = vec3(material, 'material');
    else if (!['surface', 'a', 'b'].includes(material)) throw Error('Expected material: surface, a, b or vec3');
    return make({kind: 'binary', op, a, b, material, width});
}

export function union(a: SDF, b: SDF, options: BooleanOptions): SDF;
export function union(...items: SDF[]): SDF;
export function union(...args: (SDF | BooleanOptions)[]): SDF {
    if (!args.length) throw Error('Empty union');
    const last = args[args.length-1];
    if (args.length === 3 && !isGeometry(last))
        return combine('union', args[0] as SDF, args[1] as SDF, last as BooleanOptions);
    const items = args as SDF[];
    items.forEach(node);
    return items.length === 1 ? items[0] : make({kind: 'union', items});
}

export const subtract = (a: SDF, b: SDF, options?: BooleanOptions) => combine('subtract', a, b, options);
export const intersect = (a: SDF, b: SDF, options?: BooleanOptions) => combine('intersect', a, b, options);
export const smoothUnion = (a: SDF, b: SDF, width: number, options?: BooleanOptions) =>
    combine('union', a, b, options, scalar(width, 'width', true));
export const smoothSubtract = (a: SDF, b: SDF, width: number, options?: BooleanOptions) =>
    combine('subtract', a, b, options, scalar(width, 'width', true));
export const smoothIntersect = (a: SDF, b: SDF, width: number, options?: BooleanOptions) =>
    combine('intersect', a, b, options, scalar(width, 'width', true));

export const withMaterial = (child: SDF, matID: Vec3) => make({kind: 'material', child, id: vec3(matID, 'matID')});
export const enableMapOptimization = (child: SDF) => make({kind: 'optimization', child, enabled: true});
export const disableMapOptimization = (child: SDF) => make({kind: 'optimization', child, enabled: false});
