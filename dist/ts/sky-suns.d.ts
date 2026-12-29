import type { SunLight } from './lights.js';
import type { FullScene } from './scene.js';
import { type ShaderDefines } from './shaders.js';
import type { LoadedTextures } from './textures.js';
/**
 * Look for suns that environment() draws, so that bounces can aim at them. This only affects grain, so
 * a sky that can't be measured counts as one without a sun. Suns that the scene lists itself come first.
 */
export declare function findSkySuns(gl: WebGL2RenderingContext, scene: FullScene, library?: string, defines?: ShaderDefines, textures?: LoadedTextures): SunLight[];
