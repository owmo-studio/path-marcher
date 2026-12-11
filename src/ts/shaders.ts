import {resolveBounceLimits, type BounceLimits} from './bounce-limits.js';
import {resolveMarchLimits, type MarchLimits} from './march-limits.js';
import {defineScene, type Scene} from './scene.js';

// Common
import header from '../glsl/common/header.glsl';
import uniforms from '../glsl/common/uniforms.glsl';

// Vertex
import quad from '../glsl/common/quad.vert.glsl';

// Library
import lib_noise from '../glsl/library/noise.glsl';

// Sketch
import random from '../glsl/render/random.glsl';
import vectors from '../glsl/render/vectors.glsl';
import camera from '../glsl/render/camera.glsl';
import sdf from '../glsl/render/sdf.glsl';
import bsdf from '../glsl/render/bsdf.glsl';
import materials from '../glsl/render/materials.glsl';
import rayMarch from '../glsl/render/ray-march.glsl';
import pathTrace from '../glsl/render/path-trace.glsl';
import render from '../glsl/render/render.glsl';
import utils from '../glsl/render/utils.glsl';

// BSDF
import diffuse from '../glsl/render/bsdf-diffuse.glsl';
import reflectance from '../glsl/render/bsdf-fresnel.glsl';
import normalDistribution from '../glsl/render/bsdf-normal-dist.glsl';
import geometricAttenuation from '../glsl/render/bsdf-geometry.glsl';

// Passes
import pass_draw from '../glsl/passes/draw.glsl';
import pass_view from '../glsl/passes/view.glsl';
import pass_post from '../glsl/passes/post.glsl';
import defaultDisplay from '../glsl/passes/default-display.glsl';

// Expand parent modules before the includes they introduce. Test scenes can
// substitute geometry or instrument one module while using the same assembler.
const {map, surfaceMaterial, environment} = defineScene();
const modules = {
    render, random, noise: lib_noise, vectors, camera, materials, environment, pathTrace,
    rayMarch, sdf, bsdf, diffuse, reflectance, normalDistribution, geometricAttenuation,
    map, surfaceMaterial, cutFace: '', displayTransform: defaultDisplay,
};

interface ShaderOptions extends BounceLimits, MarchLimits {
    modules?: Partial<typeof modules>;
    /** Host GLSL placed once after the header, uniforms and utilities. */
    library?: string;
}

export function assembleShader(source: string, options: ShaderOptions = {}) {
    const {rouletteDepth, maxSurfaceHits} = resolveBounceLimits(options);
    const {maxSteps, maxDistance} = resolveMarchLimits(options);
    const shaderHeader = header
        .replaceAll('_ROULETTE_DEPTH_', String(rouletteDepth))
        .replaceAll('_MAX_SURFACE_HITS_', String(maxSurfaceHits))
        .replaceAll('_MAX_STEPS_', String(maxSteps))
        // An exponent literal is always a valid GLSL float, including for whole numbers.
        .replaceAll('_MAX_DISTANCE_', maxDistance.toExponential());
    const library = options.library ? `${options.library}\n\n` : '';
    let shader = `${shaderHeader}\n\n${uniforms}\n\n${utils}\n\n${library}${source}`;
    for (const [name, body] of Object.entries({...modules, ...options.modules})) {
        shader = shader.replaceAll(`#include <${name}>`, () => body);
    }
    return shader;
}

export interface Shaders {
    vert: {
        quad: string;
    };
    pass: {
        draw: string;
        view: string;
        post: string;
    };
}

export interface PresentationOptions {
    /** GLSL vec3 displayTransform(vec4 hdr). RGB is linear radiance, alpha is the accumulated facing ratio. */
    displayTransform?: string;
    /** Fragment shader body with main(). uTexture holds the full display-encoded RGBA8 image. */
    postShader?: string;
}

export function makeShaders(
    scene: Partial<Scene> = {},
    limits: BounceLimits & MarchLimits = {},
    {displayTransform = defaultDisplay, postShader = pass_post}: PresentationOptions = {},
    library = '',
): Shaders {
    const {map, surfaceMaterial, environment, nextCutFace} = defineScene(scene);
    const cutFace = nextCutFace ? `#define SCENE_HAS_CUT_FACES\n${nextCutFace}` : '';
    return {
        vert: {
            quad: assembleShader(quad),
        },
        pass: {
            draw: assembleShader(pass_draw, {...limits, library, modules: {map, surfaceMaterial, environment, cutFace}}),
            view: assembleShader(pass_view, {library, modules: {displayTransform}}),
            post: assembleShader(postShader, {library}),
        },
    };
}
