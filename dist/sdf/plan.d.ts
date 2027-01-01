import type { Bounds } from '../ts/bounds.js';
import type { SceneTextures } from '../ts/textures.js';
import type { OptimizationRow } from './compile.js';
import { type Definition, type SDF } from './geometry.js';
export declare function plans(textures: SceneTextures | undefined, register: (definition: Definition) => void, report: OptimizationRow[], scene?: Bounds): {
    union: (items: SDF[], start: number, active: boolean) => {
        name: string;
        length: number;
    } | undefined;
    smoothUnion: (root: SDF, active: boolean) => string | undefined;
    finish: () => SceneTextures | undefined;
};
