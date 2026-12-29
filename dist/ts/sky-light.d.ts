import { GLResources } from './gl-resources.js';
import type { SkyLight } from './lights.js';
import type { FullScene } from './scene.js';
import { type ShaderDefines } from './shaders.js';
import type { LoadedTextures } from './textures.js';
/**
 * Measure a sky for light checks and keep the table on a texture unit. There is none for an even sky, for one that
 * can't be measured, or when the GPU has no unit left. The renderer then looks for suns instead.
 */
export declare function makeSkyLight(resources: GLResources, unit: number, scene: FullScene, library?: string, defines?: ShaderDefines, textures?: LoadedTextures): (LoadedTextures & {
    light: SkyLight;
}) | undefined;
