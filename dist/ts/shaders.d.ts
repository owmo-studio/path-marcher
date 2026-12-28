import { type BounceLimits } from './bounce-limits.js';
import { type SkyLight } from './lights.js';
import { type PassPlan } from './render-passes.js';
import { type MarchLimits } from './march-limits.js';
import { type Scene } from './scene.js';
declare const modules: {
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
    surfaceMaterial: string;
    cutFace: string;
    sceneBounds: string;
    surfaceNormal: string;
    aovs: string;
    splitLight: string;
    splitImages: string;
    materialForm: string;
    displayTransform: string;
};
interface ShaderOptions extends BounceLimits, MarchLimits {
    modules?: Partial<typeof modules>;
    /** Host GLSL placed once after the header, uniforms and utilities. */
    library?: string;
    /** Declarations of the scene's textures, for passes that run scene code. */
    textures?: string;
    /** Module name for the pass source in compile errors. */
    name?: string;
    /** Whether glass shows what touches it. */
    touchingGlass?: boolean;
    /** Preprocessor macros defined right after #version, such as {DEBUG_DRAW_NORMALS: true}. */
    defines?: ShaderDefines;
}
export type ShaderDefines = Record<string, boolean | number | string>;
/** Whether the sky comes from a 360° photo, with bright parts that a few suns can't describe. */
export declare const readsPhoto: (environment: string, library?: string) => boolean;
/** Whether the scene defines getMaterial(Hit hit) rather than the older five-argument form. */
export declare function takesHit(surfaceMaterial: string): boolean;
/** The light passes that a scene can't have, so that they take no memory or time. */
export declare function absentLight({ map, surfaceMaterial, surfaceNormal, nextCutFace, fog }: Scene, library?: string): string[];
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
export interface PresentationOptions {
    /**
     * GLSL vec3 displayTransform(vec4 hdr). RGB is linear radiance, alpha is the accumulated facing ratio. Here and in postShader,
     * (uRegionCorner + gl_FragCoord.xy) / uFullSize is the pixel's place in the whole picture, from 0 to 1, also when
     * the canvas shows one `region` of it.
     */
    displayTransform?: string;
    /** Fragment shader body with main(). uTexture holds the full display-encoded RGBA8 image. */
    postShader?: string;
}
/** The shaders that measure how much light comes from each part of the sky, on a cube or in the table of sky-light.glsl. */
export declare function makeSkyScan(scene: Scene, shape: {
    SKY_CELLS: number;
} | {
    SKY_TABLE: string;
}, library?: string, defines?: ShaderDefines): {
    vert: string;
    frag: string;
};
export declare function makeShaders(scene?: Partial<Scene>, limits?: BounceLimits & MarchLimits, { displayTransform, postShader }?: PresentationOptions, library?: string, defines?: ShaderDefines, plan?: PassPlan, sky?: SkyLight, blockSize?: number): Shaders;
export {};
