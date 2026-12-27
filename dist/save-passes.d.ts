import type { RenderPasses } from './path-marcher.js';
export interface PassFileOptions {
    /** Size of the whole image in pixels. */
    width: number;
    height: number;
    /**
     * Bits in each number of the color passes. 32 (default) keeps them exactly. 16 takes about half the space, is
     * exact to about 0.05%, and holds values up to 65504. The other passes always use 32.
     */
    colorBits?: 16 | 32;
}
export interface PassFile {
    /**
     * Add the passes of the whole image or of one tile, in any order: what readPasses() returns, or what
     * onTile receives. Every pixel must arrive once, with the same passes. The arrays can be changed afterwards.
     */
    add(passes: RenderPasses): void;
    /** The finished file, once every pixel has arrived. */
    finish(): Promise<Blob>;
}
/**
 * Put the passes of a render in one OpenEXR file, which Nuke, Blender and other compositing programs read. `beauty`
 * becomes its main image, `alpha` that image's alpha channel, and every other pass a layer with its own name. The fourth
 * number of `beauty` is not kept. Blocks are compressed as soon as they are complete, so with `onTile` the
 * passes of a large print never need to be in memory all at once.
 */
export declare function createPassFile({ width, height, colorBits }: PassFileOptions): PassFile;
/** Offer a file as a download in the browser. */
export declare function downloadFile(file: Blob, name: string): void;
