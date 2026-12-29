/** Own every handle from allocation onward, including allocations in unfinished passes. */
export class GLResources {
    private readonly releases: Array<() => void> = [];

    constructor(readonly gl: WebGL2RenderingContext) {}

    private own<T>(handle: T | null, release: (value: T) => void, kind: string): T {
        if (!handle) throw Error(`Could not create a WebGL ${kind}`);
        this.releases.push(() => release.call(this.gl, handle));
        return handle;
    }

    texture() { return this.own(this.gl.createTexture(), this.gl.deleteTexture, 'texture'); }
    framebuffer() { return this.own(this.gl.createFramebuffer(), this.gl.deleteFramebuffer, 'framebuffer'); }
    renderbuffer() { return this.own(this.gl.createRenderbuffer(), this.gl.deleteRenderbuffer, 'renderbuffer'); }
    shader(type: number) { return this.own(this.gl.createShader(type), this.gl.deleteShader, 'shader'); }
    program() { return this.own(this.gl.createProgram(), this.gl.deleteProgram, 'program'); }
    vertexArray() { return this.own(this.gl.createVertexArray(), this.gl.deleteVertexArray, 'vertex array'); }
    buffer() { return this.own(this.gl.createBuffer(), this.gl.deleteBuffer, 'buffer'); }

    dispose() {
        // Deleting the current program defers its destruction and that of its attached shaders.
        this.gl.useProgram(null);
        for (let i = this.releases.length - 1; i >= 0; i--) this.releases[i]();
        this.releases.length = 0;
    }
}
