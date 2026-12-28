import type { SceneTexture } from './path-marcher.js';
/** Everything about a scene texture except its data. PNG and HDR files need no size or format. */
export type TextureSettings = Omit<SceneTexture, 'data'>;
/**
 * The name of one file in a numbered sequence. N's stand for the frame number, padded with zeros to at
 * least that length: framePath('paint/color.NNNN.png', 7) is 'paint/color.0007.png'. Only the file name
 * counts, and the N's must stand alone between dots, underscores or hyphens. The last such run is used.
 */
export declare function framePath(pattern: string, frame: number): string;
/**
 * Load a file as a scene texture. A .png becomes 2D rgba8 with its values as stored and its first row at
 * the top. A .hdr (Radiance) becomes 2D rgba16f in linear light, also with its first row at the top. Light above
 * 65504 counts as 65504. A .raw or .raw.gz holds just the numbers, in the order that SceneTexture describes, with
 * 16-bit formats as little-endian half floats. Those need `width`, `height`, `format` and, in 3D, `depth`.
 */
export declare function loadTexture(url: string | URL, settings?: TextureSettings): Promise<SceneTexture>;
