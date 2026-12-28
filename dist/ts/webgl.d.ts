import { GLResources } from './gl-resources.js';
export interface Size {
    width: number;
    height: number;
}
/** A viewport rectangle in pixels. x and y default to 0. */
export interface Region {
    resolution: Size;
    x?: number;
    y?: number;
}
/** A full-screen quad program. Each requested uniform is a property holding its location. */
export type Program<U extends string> = {
    /** Bind the program, its quad and its framebuffer. */
    prep(): void;
    /** Draw the quad into a viewport region. */
    draw(region: Region): void;
    /** For a vertex shader that reads aBlock: replace the blocks, four numbers each. */
    setBlocks(blocks: Float32Array): void;
    /** Draw some of the blocks into a viewport region. */
    drawBlocks(region: Region, first: number, count: number): void;
    /** Draw the blocks as the corners of one triangle. */
    drawTriangle(region: Region): void;
    /** Unbind the quad and framebuffer. */
    post(): void;
} & {
    readonly [name in U]: WebGLUniformLocation | null;
};
export declare function makeFloatTexture(resources: GLResources, resolution: Size): WebGLTexture;
/**
 * Whether this GPU can write a number of float images at once. Its own limits aren't enough to tell: iPhones and
 * iPads allow eight images, but only 64 bytes a pixel in total, which is four of these.
 */
export declare function canWriteImages(gl: WebGL2RenderingContext, count: number): boolean;
/** A framebuffer with each texture attached to consecutive color attachments. */
export declare function makeFrameBuffer(resources: GLResources, textures: WebGLTexture[]): WebGLFramebuffer;
/**
 * Compile and link a full-screen quad program. The vertex shader reads aPosition and,
 * when it declares it, aTexcoord. A null framebuffer draws to the canvas.
 */
export declare function makeProgram<const U extends string>(resources: GLResources, vert: string, frag: string, uniformNames: readonly U[], attachments?: number[], frameBuffer?: WebGLFramebuffer | null): Program<U>;
/** Two float textures that alternate as the input and output of tile accumulation. */
export declare function makeTileHistory(resources: GLResources, resolution: Size): {
    readonly input: WebGLTexture;
    readonly output: WebGLTexture;
    swap(): void;
};
