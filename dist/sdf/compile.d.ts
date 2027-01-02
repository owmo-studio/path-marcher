import type { Scene } from '../ts/scene.js';
import { type SDF } from './geometry.js';
export interface OptimizationRow {
    geometry: string;
    instances: number;
    method: string;
    reason: string;
}
export type CompileOptions = Omit<Scene, 'map'> & {
    geometry: SDF;
    /** Allow safe pruning (default true). False evaluates all instances, retaining full-precision storage. */
    optimizeMap?: boolean;
    /** Called once with planning decisions, never added to the resulting scene. */
    onOptimizationReport?: (rows: OptimizationRow[]) => void;
};
/** Build an ordinary scene with a map and any generated textures. No WebGL context is needed. */
export declare function compile({ geometry, optimizeMap, onOptimizationReport, ...scene }: CompileOptions): Scene & {
    map: string;
};
