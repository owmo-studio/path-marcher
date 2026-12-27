import type { GLResources } from './gl-resources';
/** Rows in the direction table. Shaders check their highest coordinate against it. */
export declare const SOBOL_ROWS: number;
/** The texture unit of the table. */
export declare const SOBOL_UNIT = 1;
/** Bind the read-only direction table on a unit of its own. Draw history and presentation use unit zero. */
export declare function bindSobolDirections(resources: GLResources, uniform: WebGLUniformLocation | null): void;
