import {checkBounds, leaf, make, node, scalar, vector, type Definition, type Parameter, type Placement,
    type SDF, type SDFBounds, type Value, type Vec2, type Vec3} from './geometry.js';

type Fields = Record<string, Parameter>;
type Types = {float: number; vec2: Vec2; vec3: Vec3; vec4: [number, number, number, number]; SDF: SDF};
type Values<P extends Fields> = {[K in keyof P]: Types[P[K]]};
type Spec<P extends Fields> = {name: string; glsl: string; params: P};
type Field<P extends Fields> = Spec<P> & {type?: 'sdf'; bounds?: SDFBounds | ((params: Values<P>) => SDFBounds | undefined)};
type Warp<P extends Fields> = Spec<P> & {type: 'transform'};

function identifier(name: string) {
    if (typeof name !== 'string' || !/^[a-zA-Z_]\w*$/.test(name) || /^gl_|__/.test(name))
        throw Error('Invalid GLSL name: ' + name);
}
export function definition(name: string, glsl: string, params: Fields): Definition {
    identifier(name);
    if (typeof glsl !== 'string' || !glsl.trim()) throw Error(name + ': missing glsl');
    const fields = Object.entries(params);
    if (!fields.length) return {name, fields, source: glsl};
    for (const [key, type] of fields) {
        identifier(key);
        if (['position', 'rotation'].includes(key) || !['float','vec2','vec3','vec4','SDF'].includes(type))
            throw Error(name + ': invalid parameter ' + key);
    }
    const struct = name[0].toUpperCase() + name.slice(1) + 'Params';
    const source = 'struct ' + struct + ' { ' + fields.map(([k,t]) => t + ' ' + k + ';').join(' ') + ' };\n' + glsl;
    return {name, fields, source, struct};
}

/**
 * Define a reusable coordinate transform. Return vec4(localPoint, distanceMultiplier).
 * The multiplier must be positive and conservative for the particular warp.
 */
export function define<P extends Fields>(spec: Warp<P>): (geometry: SDF, params: Values<P>) => SDF;
/**
 * Define a reusable field. SDF parameters receive operands evaluated at the local point.
 * A bounded field eligible for pruning must be pure: skipped calls must have no side effects.
 */
export function define<P extends Fields>(spec: Field<P>): (params: Values<P> & Placement) => SDF;
export function define<P extends Fields>(spec: Field<P> | Warp<P>) {
    const {name, glsl, params, type = 'sdf'} = spec;
    const def = definition(name, glsl, params);
    function read(input: Values<P>): Value[] {
        return def.fields.map(([key,t]) => {
            const label = name + '.' + key, v = input[key];
            if (t === 'SDF') { node(v as SDF); return v; }
            return t === 'float' ? scalar(v as number, label) : vector(v as number[], label, Number(t[3]));
        });
    }
    if (type === 'transform') return (child: SDF, input: Values<P>) =>
        make({kind: 'warp', child, definition: def, values: read(input)});
    if (type !== 'sdf') throw Error('Unknown definition type: ' + type);
    const {bounds} = spec as Field<P>;
    return (input: Values<P> & Placement) => {
        const values = read(input);
        const radii = typeof bounds === 'function' ? bounds(input) : bounds;
        return leaf(name, input, values, checkBounds(radii), def);
    };
}
