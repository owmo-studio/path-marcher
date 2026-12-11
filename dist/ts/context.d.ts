/**
 * WebGL 2 context attributes for a Path Marcher canvas. The renderer draws full-screen
 * passes without depth or stencil, so antialiasing and those buffers only cost memory.
 * preserveDrawingBuffer keeps the finished image readable for capture.
 */
export declare const CONTEXT_ATTRIBUTES: Readonly<WebGLContextAttributes>;
