/** A reusable geometry expression. No shader or GPU resources are created until compilation/rendering. */
declare const brand: unique symbol;
export type SDF = {
    readonly [brand]: true;
};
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
export type SDFBounds = {
    outerRadius: number;
    innerRadius?: number;
};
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
export type BooleanOptions = {
    material?: 'surface' | 'a' | 'b' | Vec3;
};
export type Operation = 'union' | 'subtract' | 'intersect';
export type Symmetry = {
    normal: Vec3;
    offset: number;
    spacing: number;
    clip: boolean;
};
export type Node = Leaf | {
    kind: 'union';
    items: SDF[];
} | {
    kind: 'binary';
    op: Operation;
    a: SDF;
    b: SDF;
    width?: number;
    material: NonNullable<BooleanOptions['material']>;
} | {
    kind: 'translate';
    child: SDF;
    by: Vec3;
} | {
    kind: 'rotate';
    child: SDF;
    angles: Vec3;
    pivot: Vec3;
} | {
    kind: 'scale';
    child: SDF;
    factor: number;
    pivot: Vec3;
} | {
    kind: 'warp';
    child: SDF;
    definition: Definition;
    values: Value[];
} | {
    kind: 'material';
    child: SDF;
    id: Vec3;
} | {
    kind: 'optimization';
    child: SDF;
    enabled: boolean;
} | ({
    kind: 'mirror';
    child: SDF;
    side: number;
} & Symmetry) | ({
    kind: 'repeat';
    child: SDF;
    range: Vec2;
    mirror: boolean;
} & Symmetry);
export declare const isGeometry: (v: unknown) => boolean;
export declare function node(geometry: SDF): Node;
export declare function make(data: Node): SDF;
export declare const origin: Vec3;
export declare function scalar(n: number, label: string, positive?: boolean): number;
export declare function vector(v: number[], label: string, size: number): number[];
export declare const vec3: (v: Vec3, label: string) => Vec3;
export declare function leaf(name: string, { position, rotation }: Placement, values: Value[], radii?: SDFBounds, definition?: Definition): SDF;
export declare function checkBounds(b: SDFBounds | undefined): {
    outerRadius: number;
    innerRadius?: undefined;
} | {
    outerRadius: number;
    innerRadius: number;
} | undefined;
export {};
