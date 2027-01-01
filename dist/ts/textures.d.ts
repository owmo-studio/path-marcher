import type { GLResources } from './gl-resources.js';
/** The draw pass keeps its beauty image on unit 0 and the Sobol table on unit 1. Its other images come next, then the scene. */
export declare const FIRST_FREE_UNIT = 2;
export type TextureFormat = 'r8' | 'rg8' | 'rgba8' | 'r16f' | 'rg16f' | 'rgba16f' | 'rgba32f';
/** Data that scene code reads with texture(name, place), where place runs from 0 to 1 along each side. */
export interface SceneTexture {
    /**
     * The values, row by row from the bottom and then layer by layer. 8-bit formats take a Uint8Array.
     * rgba32f requires nearest filtering and a 2D Float32Array.
     * 16-bit formats take a Float32Array, or a Uint16Array of half floats. A 2D rgba8 texture also takes an
     * ImageBitmap, whose first row counts as the bottom one, so create it with `imageOrientation: 'flipY'`.
     */
    data: Uint8Array | Uint8ClampedArray | Uint16Array | Float32Array | ImageBitmap;
    /** Size in texels. An ImageBitmap brings its own. */
    width?: number;
    height?: number;
    /** Layers of a 3D texture. Left out, the texture is 2D. */
    depth?: number;
    /** Defaults to rgba8 for an ImageBitmap. Otherwise required. */
    format?: TextureFormat;
    /** 'linear' (default) blends neighboring texels, and 'nearest' doesn't. */
    filter?: 'linear' | 'nearest';
    /** 'clamp' (default) holds the values at the edges, and 'repeat' tiles the texture. */
    wrap?: 'clamp' | 'repeat';
    /** Read rgba8 color stored as sRGB, as most pictures are, in the linear light that scenes work in. */
    srgb?: boolean;
}
export type SceneTextures = Record<string, SceneTexture>;
/** GLSL declarations, so that scene code can use each name as it is. */
export declare function declareTextures(textures?: SceneTextures): string;
export interface LoadedTextures {
    /** Point the current program's samplers at the textures. */
    bind(): void;
}
/**
 * Upload a scene's textures. Each keeps a texture unit of its own, from `firstUnit` on, until the
 * resources are released.
 */
export declare function loadTextures(resources: GLResources, textures?: SceneTextures, firstUnit?: number): LoadedTextures;
