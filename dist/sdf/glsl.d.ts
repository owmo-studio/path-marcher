import type { Definition, Leaf, Vec3 } from './geometry.js';
export declare function number(x: number): string;
export declare const literal: (v: number | number[]) => string;
export declare function rotatePoint(p: string, angles: Vec3): string;
export declare function call(def: Definition, p: string, args: string[], bounds?: string): string;
export declare function field(leaf: Leaf, p: string, args: string[]): string;
