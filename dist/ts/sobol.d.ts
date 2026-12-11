import type { GLResources } from './gl-resources';
/** Rows in the direction table. Shaders check their highest coordinate against it. */
export declare const SOBOL_ROWS: number;
/** Bind the read-only direction table on unit one. Draw history and presentation use unit zero. */
export declare function bindSobolDirections(resources: GLResources, uniform: WebGLUniformLocation | null): void;
