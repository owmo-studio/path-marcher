import {resolveBounceLimits, type BounceLimits} from './bounce-limits.js';
import {resolveMarchLimits, type MarchLimits} from './march-limits.js';
import {defineScene, type Scene} from './scene.js';
import {rememberOrigins, type LineOrigin} from './shader-sources.js';
import {SOBOL_ROWS} from './sobol.js';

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
    /** Module name for the pass source in compile errors. */
    name?: string;
}

type Assembled = {text: string; origins: LineOrigin[]};

function literal(text: string, module: string, firstLine: number): Assembled {
    const count = text.split('\n').length;
    return {text, origins: Array.from({length: count}, (_, i) => ({module, line: firstLine + i}))};
}

// Join two pieces. The last line of a and the first line of b become one line.
function join(a: Assembled, b: Assembled): Assembled {
    const lastLine = a.text.slice(a.text.lastIndexOf('\n') + 1);
    const merged = lastLine.trim() ? a.origins[a.origins.length - 1] : b.origins[0];
    return {text: a.text + b.text, origins: [...a.origins.slice(0, -1), merged, ...b.origins.slice(1)]};
}

// Replace each known #include <name> with its module, recursively, and record each line's origin.
function expand(text: string, module: string, bodies: Record<string, string>, depth = 0): Assembled {
    if (depth > 32) throw Error(`Shader includes nest too deeply at ${module}`);
    let result = literal('', module, 1);
    let line = 1, start = 0;
    for (const match of text.matchAll(/#include <(\w+)>/g)) {
        const name = match[1];
        if (!Object.prototype.hasOwnProperty.call(bodies, name)) continue;
        const before = text.slice(start, match.index);
        result = join(result, literal(before, module, line));
        line += before.split('\n').length - 1;
        result = join(result, expand(bodies[name], name, bodies, depth + 1));
        start = match.index + match[0].length;
    }
    return join(result, literal(text.slice(start), module, line));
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
    const bodies = {...modules, ...options.modules};
    const parts: [string, string][] = [['header', shaderHeader], ['uniforms', uniforms], ['utils', utils]];
    if (options.library) parts.push(['library', options.library]);
    parts.push([options.name ?? 'shader', source]);
    let assembled = literal('', 'header', 1);
    parts.forEach(([name, text], i) => {
        assembled = join(assembled, expand(text, name, bodies));
        if (i < parts.length - 1) assembled = join(assembled, literal('\n\n', name, 0));
    });
    const shader = assembled.text.replaceAll('_SOBOL_ROWS_', String(SOBOL_ROWS));
    rememberOrigins(shader, assembled.origins);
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
            quad: assembleShader(quad, {name: 'quad'}),
        },
        pass: {
            draw: assembleShader(pass_draw, {...limits, library, name: 'draw', modules: {map, surfaceMaterial, environment, cutFace}}),
            view: assembleShader(pass_view, {library, name: 'view', modules: {displayTransform}}),
            post: assembleShader(postShader, {library, name: 'post'}),
        },
    };
}
