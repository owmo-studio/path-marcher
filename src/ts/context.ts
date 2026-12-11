/**
 * WebGL 2 context attributes for a Path Marcher canvas. The renderer draws full-screen
 * passes without depth or stencil, so antialiasing and those buffers only cost memory.
 * preserveDrawingBuffer keeps the finished image readable for capture.
 */
export const CONTEXT_ATTRIBUTES: Readonly<WebGLContextAttributes> = Object.freeze({
    preserveDrawingBuffer: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
});
