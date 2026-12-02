export function makeTileHistory(resources: any, resolution: any): {
    readonly input: any;
    readonly output: any;
    swap(): void;
};
export function makeFloatTexture(resources: any, resolution: any): any;
export function makeFrameBuffer(resources: any, textures: any): any;
export function makeProgram(resources: any, vert: any, frag: any, attribs: any, unis: any, attachments: any, frameBuffer?: null): {
    prep: (_: any) => void;
    draw: ({ resolution, x, y }: {
        resolution: any;
        x?: number | undefined;
        y?: number | undefined;
    }) => void;
    post: (_: any) => void;
};
