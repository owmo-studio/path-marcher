export function makeTileHistory(gl: any, resolution: any): {
    readonly input: any;
    readonly output: any;
    swap(): void;
    destroy(): void;
};
export function makeFloatTexture(gl: any, resolution: any): any;
export function makeFrameBuffer(gl: any, textures: any): any;
export function makeProgram(gl: any, vert: any, frag: any, attribs: any, unis: any, attachments: any, fb?: null): {
    prep: (_: any) => void;
    draw: ({ resolution, x, y }: {
        resolution: any;
        x?: number | undefined;
        y?: number | undefined;
    }) => void;
    post: (_: any) => void;
    dispose: (_: any) => void;
};
