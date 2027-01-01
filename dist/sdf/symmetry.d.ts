import type { Node } from './geometry.js';
export declare function symmetry(n: Extract<Node, {
    kind: 'mirror' | 'repeat';
}>, sample: string): string;
