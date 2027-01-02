import { type Bounces } from './bounces.js';
import { type SkyLight, type SunLight } from './lights.js';
import { type PassPlan } from './render-passes.js';
import { type RayMarching } from './ray-marching.js';
import { type FullScene, type Scene } from './scene.js';
declare const modules: {
    math: string;
    sdfShapes: string;
    sdfOperations: string;
    sdfTransforms: string;
    render: string;
    random: string;
    noise: string;
    vectors: string;
    camera: string;
    materials: string;
    environment: string;
    pathTrace: string;
    rayMarch: string;
    landing: string;
    sdf: string;
    bsdf: string;
    dispersion: string;
    lobes: string;
    glassBumps: string;
    subsurface: string;
    lights: string;
    skyLight: string;
    aim: string;
    lightConstants: string;
    fog: string;
    fogLight: string;
    fogConstants: string;
    diffuse: string;
    reflectance: string;
    normalDistribution: string;
    geometricAttenuation: string;
    map: string;
    getMaterial: string;
    nextCellWall: string;
    sceneBounds: string;
    surfaceNormal: string;
    aovs: string;
    splitLight: string;
    splitImages: string;
    sceneDefines: string;
    display: string;
    displayTransform: string;
};
interface ShaderOptions extends Bounces, RayMarching {
    modules?: Partial<typeof modules>;
    /** Host GLSL placed once after the header, uniforms and utilities. */
    library?: string;
    /** Declarations of the scene's textures, for passes that run scene code. */
    textures?: string;
    /** Module name for the pass source in compile errors. */
    name?: string;
    /** Disable tracing of material contacts through glass. */
    disableContactTracing?: boolean;
    /** Preprocessor macros defined right after #version. */
    defines?: ShaderDefines;
}
export type ShaderDefines = Record<string, boolean | number | string>;
/** Whether the sky comes from a 360° photo, with bright parts that a few suns can't describe. */
export declare const readsPhoto: (environment: string, library?: string) => boolean;
/** The light passes that a scene can't have, so that they take no memory or time. */
export declare function absentLight({ map, getMaterial, surfaceNormal, nextCellWall, fog }: Scene, library?: string): string[];
export declare function assembleShader(source: string, options?: ShaderOptions): string;
export interface Shaders {
    vert: {
        quad: string;
        blocks: string;
    };
    pass: {
        draw: string;
        /** Draws of the same samples for the passes that didn't fit in the first. */
        moreDraws: string[];
        view: string;
        post: string;
        /** Measure the noise of each pixel, then average it over blocks. */
        noise: string;
        gatherSlots: string;
        noiseBlocks: string;
    };
}
export interface Display {
    /**
     * GLSL vec3 displayTransform(vec4 hdr), which turns light into display color. RGB is linear radiance after exposure, alpha is the accumulated
     * facing ratio. Here and in postShader, imageUV() is the place of the pixel in the whole picture, from 0 to 1, also when
     * the canvas shows one `region` of it. Default: Reinhard.
     */
    displayTransform?: string;
    /** Fragment shader body with main(). uTexture holds the full display-encoded RGBA8 image. */
    postShader?: string;
}
/** The shaders that measure how much light comes from each part of the sky, on a cube or in the table of sky-light.glsl. */
export declare function makeSkyScan(scene: FullScene, shape: {
    SKY_CELLS: number;
} | {
    SKY_TABLE: string;
}, library?: string, defines?: ShaderDefines): {
    vert: string;
    frag: string;
};
export declare function makeShaders(scene?: Scene, limits?: Bounces & RayMarching, { displayTransform, postShader }?: Display, library?: string, defines?: ShaderDefines, plan?: PassPlan, sky?: SkyLight | SunLight[], blockSize?: number): Shaders;
export {};
