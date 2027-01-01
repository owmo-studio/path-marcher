/** A reusable geometry expression. No shader or GPU resources are created until compilation/rendering. */
declare const brand: unique symbol;
export type SDF = {readonly [brand]: true};
export type Vec3 = [number, number, number];
export type Vec2 = [number, number];
export type Placement = {
    position?: Vec3;
    /** Radians about local X, Y, Z (in that order), before translation. */
    rotation?: Vec3;
};

/**
 * A contract on the field at every local p, not just a fit around the visible surface:
 * length(p) - outerRadius <= dist. If supplied, dist <= length(p) - innerRadius.
 */
export type SDFBounds = {outerRadius: number; innerRadius?: number};
export type Parameter = 'float' | 'vec2' | 'vec3' | 'vec4' | 'SDF';
export type Value = number | number[] | SDF;
export type Definition = {
    name: string;
    source: string;
    struct?: string;
    fields: [string, Parameter][];
};
export type Leaf = {
    kind: 'leaf';
    name: string;
    position: Vec3;
    rotation: Vec3;
    definition?: Definition;
    values: Value[];
    radii?: SDFBounds;
};
export type BooleanOptions = {material?: 'surface' | 'a' | 'b' | Vec3};
export type Operation = 'union' | 'subtract' | 'intersect';
export type Symmetry = {normal: Vec3; offset: number; spacing: number; clip: boolean};
export type Node = Leaf
    | {kind: 'union'; items: SDF[]}
    | {kind: 'binary'; op: Operation; a: SDF; b: SDF; width?: number; material: NonNullable<BooleanOptions['material']>}
    | {kind: 'translate'; child: SDF; by: Vec3}
    | {kind: 'rotate'; child: SDF; angles: Vec3; pivot: Vec3}
    | {kind: 'scale'; child: SDF; factor: number; pivot: Vec3}
    | {kind: 'warp'; child: SDF; definition: Definition; values: Value[]}
    | {kind: 'material'; child: SDF; id: Vec3}
    | {kind: 'optimization'; child: SDF; enabled: boolean}
    | ({kind: 'mirror'; child: SDF; side: number} & Symmetry)
    | ({kind: 'repeat'; child: SDF; range: Vec2; mirror: boolean} & Symmetry);

const tree = new WeakMap<SDF, Node>();
export const isGeometry = (v: unknown) => tree.has(v as SDF);
export function node(geometry: SDF): Node {
    const result = tree.get(geometry);
    if (!result) throw Error('Expected SDF geometry');
    return result;
}
export function make(data: Node): SDF {
    if ('child' in data) node(data.child);
    const geometry = Object.freeze({}) as SDF;
    tree.set(geometry, data);
    return geometry;
}
export const origin: Vec3 = [0, 0, 0];
export function scalar(n: number, label: string, positive = false): number {
    if (!Number.isFinite(n) || !Number.isFinite(Math.fround(n)) || (positive && Math.fround(n) <= 0))
        throw Error(label + ': expected a finite ' + (positive ? 'positive ' : '') + 'float');
    return Math.fround(n);
}
export function vector(v: number[], label: string, size: number) {
    if (!Array.isArray(v) || v.length !== size) throw Error(label + ': expected vec' + size);
    return Array.from(v, n => scalar(n, label));
}
export const vec3 = (v: Vec3, label: string) => vector(v, label, 3) as Vec3;
export function leaf(name: string, {position = origin, rotation = origin}: Placement, values: Value[], radii?: SDFBounds, definition?: Definition) {
    return make({kind: 'leaf', name, values, radii, definition,
        position: vec3(position, 'position'), rotation: vec3(rotation, 'rotation')});
}
export function checkBounds(b: SDFBounds | undefined) {
    if (!b) return;
    const outerRadius = scalar(b.outerRadius, 'outerRadius', true);
    if (b.innerRadius === undefined) return {outerRadius};
    const innerRadius = scalar(b.innerRadius, 'innerRadius');
    if (innerRadius < 0 || innerRadius > outerRadius) throw Error('innerRadius must be between 0 and outerRadius');
    return {outerRadius, innerRadius};
}
