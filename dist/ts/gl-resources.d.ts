/** Own every handle from allocation onward, including allocations in unfinished passes. */
export declare class GLResources {
    readonly gl: WebGL2RenderingContext;
    private readonly releases;
    constructor(gl: WebGL2RenderingContext);
    private own;
    texture(): WebGLTexture;
    framebuffer(): WebGLFramebuffer;
    renderbuffer(): WebGLRenderbuffer;
    shader(type: number): WebGLShader;
    program(): WebGLProgram;
    vertexArray(): WebGLVertexArrayObject;
    buffer(): WebGLBuffer;
    dispose(): void;
}
