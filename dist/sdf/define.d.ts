import { type Definition, type Parameter, type Placement, type SDF, type SDFBounds, type Vec2, type Vec3 } from './geometry.js';
type Fields = Record<string, Parameter>;
type Types = {
    float: number;
    vec2: Vec2;
    vec3: Vec3;
    vec4: [number, number, number, number];
    SDF: SDF;
};
type Values<P extends Fields> = {
    [K in keyof P]: Types[P[K]];
};
type Spec<P extends Fields> = {
    name: string;
    glsl: string;
    params: P;
};
type Field<P extends Fields> = Spec<P> & {
    type?: 'sdf';
    bounds?: SDFBounds | ((params: Values<P>) => SDFBounds | undefined);
};
type Warp<P extends Fields> = Spec<P> & {
    type: 'transform';
};
export declare function definition(name: string, glsl: string, params: Fields): Definition;
/** SDF fields receive evaluated operands. A transform returns vec4(localPoint, distanceMultiplier). */
export declare function define<P extends Fields>(spec: Warp<P>): (geometry: SDF, params: Values<P>) => SDF;
export declare function define<P extends Fields>(spec: Field<P>): (params: Values<P> & Placement) => SDF;
export {};
