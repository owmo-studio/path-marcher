/** Optional scene composition. The renderer itself takes an ordinary Scene. */
export * as shape from './sdf/shapes.js';
export { define } from './sdf/define.js';
export { rotate, translate, scale, repeat, mirror, type MirrorOptions, type RepeatOptions, type AxisOptions } from './sdf/transforms.js';
export * from './sdf/operations.js';
export { compile, type CompileOptions, type OptimizationRow } from './sdf/compile.js';
export type { SDF, SDFBounds, BooleanOptions, Vec3, Vec2, Placement } from './sdf/geometry.js';
