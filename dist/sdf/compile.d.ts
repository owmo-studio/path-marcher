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
    optimizeMap?: boolean;
    onOptimizationReport?: (rows: OptimizationRow[]) => void;
};
export declare function compile({ geometry, optimizeMap, onOptimizationReport, ...scene }: CompileOptions): Scene & {
    map: string;
};
