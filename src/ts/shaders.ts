import {boundsConstants} from './bounds.js';
import {resolveBounceLimits, type BounceLimits} from './bounce-limits.js';
import {fogConstants} from './fog.js';
import {lightConstants, type SkyLight} from './lights.js';
import {aovCode, imageDefines, planPasses, splitImageCode, type PassPlan} from './render-passes.js';
import {resolveMarchLimits, type MarchLimits} from './march-limits.js';
import {defineScene, type Scene} from './scene.js';
import {rememberOrigins, type LineOrigin} from './shader-sources.js';
import {SOBOL_ROWS} from './sobol.js';
import {declareTextures} from './textures.js';

// Common
import header from '../glsl/common/header.glsl';
import uniforms from '../glsl/common/uniforms.glsl';

// Vertex
import quad from '../glsl/common/quad.vert.glsl';
import blocks from '../glsl/common/blocks.vert.glsl';

// Library
import lib_noise from '../glsl/library/noise.glsl';

// Sketch
import random from '../glsl/render/random.glsl';
import vectors from '../glsl/render/vectors.glsl';
import camera from '../glsl/render/camera.glsl';
import sdf from '../glsl/render/sdf.glsl';
import bsdf from '../glsl/render/bsdf.glsl';
import dispersion from '../glsl/render/dispersion.glsl';
import lobes from '../glsl/render/bsdf-lobes.glsl';
import glassBumps from '../glsl/render/glass-bumps.glsl';
import subsurface from '../glsl/render/subsurface.glsl';
import lights from '../glsl/render/lights.glsl';
import skyLight from '../glsl/render/sky-light.glsl';
import aim from '../glsl/render/aim.glsl';
import fog from '../glsl/render/fog.glsl';
import fogLight from '../glsl/render/fog-light.glsl';
import materials from '../glsl/render/materials.glsl';
import landing from '../glsl/render/landing.glsl';
import rayMarch from '../glsl/render/ray-march.glsl';
import splitLight from '../glsl/render/split-light.glsl';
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
import pass_gather_slots from '../glsl/passes/gather-slots.glsl';
import pass_noise from '../glsl/passes/noise.glsl';
import pass_noise_blocks from '../glsl/passes/noise-blocks.glsl';
import pass_sky_scan from '../glsl/passes/sky-scan.glsl';
import defaultDisplay from '../glsl/passes/default-display.glsl';

// Expand parent modules before the includes they introduce. Test scenes can
// substitute geometry or instrument one module while using the same assembler.
const {map, surfaceMaterial, environment} = defineScene();
const modules = {
    render, random, noise: lib_noise, vectors, camera, materials, environment, pathTrace,
    rayMarch, landing, sdf, bsdf, dispersion, lobes, glassBumps, subsurface, lights, skyLight, aim, lightConstants: '', fog, fogLight, fogConstants: '', diffuse, reflectance, normalDistribution, geometricAttenuation,
    map, surfaceMaterial, cutFace: '', sceneBounds: '', surfaceNormal: '', aovs: '', splitLight, splitImages: '', materialForm: '', displayTransform: defaultDisplay,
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

function defineLines(defines: ShaderDefines = {}) {
    const lines: string[] = [];
    for (const [name, value] of Object.entries(defines)) {
        if (!/^[A-Za-z_]\w*$/.test(name)) throw Error(`defines: invalid macro name "${name}"`);
        if (value === false) continue;
        if (typeof value === 'string' && /[\r\n]/.test(value)) throw Error(`defines.${name} must be a single line`);
        if (typeof value === 'number' && !Number.isFinite(value)) throw Error(`defines.${name} must be finite`);
        lines.push(value === true ? `#define ${name}` : `#define ${name} ${value}`);
    }
    return lines.join('\n');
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
function expand(text: string, module: string, bodies: Record<string, string>, depth = 0, firstLine = 1): Assembled {
    if (depth > 32) throw Error(`Shader includes nest too deeply at ${module}`);
    let result = literal('', module, firstLine);
    let line = firstLine, start = 0;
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

const withoutComments = (glsl: string) => glsl.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ' ');

/** Whether the sky comes from a 360° photo, with bright parts that a few suns can't describe. */
export const readsPhoto = (environment: string, library = '') => /\breadPanorama\b/.test(withoutComments(environment + library));

/** Whether the scene defines getMaterial(Hit hit) rather than the older five-argument form. */
export function takesHit(surfaceMaterial: string) {
    return /\bMaterial\s+getMaterial\s*\(\s*(?:(?:const|in|highp|mediump|lowp)\s+)*Hit\b/.test(withoutComments(surfaceMaterial));
}

// Material settings whose code is left out of the shader unless the scene mentions them by name.
// Without this, scenes that don't use them would still render a few percent slower.
const optionalSettings = {subsurface: 'SUBSURFACE', transmission: 'GLASS', cloudiness: 'CLOUDY_GLASS', dispersion: 'DISPERSIVE_GLASS'};

function settingDefines(sceneCode: string) {
    const code = withoutComments(sceneCode);
    return Object.entries(optionalSettings)
        .filter(([setting]) => new RegExp(`\\b${setting}\\b`).test(code))
        .map(([, macro]) => `#define ${macro}\n`).join('');
}

/** The light passes that a scene can't have, so that they take no memory or time. */
export function absentLight({map, surfaceMaterial, surfaceNormal, nextCutFace, fog}: Scene, library = '') {
    const code = withoutComments([map, surfaceMaterial, surfaceNormal, nextCutFace, library].join('\n'));
    // A material that is built in one go sets everything without naming it.
    const sets = (setting: string) => new RegExp(`\\b${setting}\\b|\\bMaterial\\s*\\(`).test(code);
    return [...fog?.density ? [] : ['volume'], ...['emission', 'transmission'].filter(setting => !sets(setting))];
}

export function assembleShader(source: string, options: ShaderOptions = {}) {
    const {rouletteDepth, maxSurfaceHits} = resolveBounceLimits(options);
    const {maxSteps, maxDistance, stepScale, cutFaceReach, longerSteps} = resolveMarchLimits(options);
    const shaderHeader = header
        .replaceAll('_ROULETTE_DEPTH_', String(rouletteDepth))
        .replaceAll('_MAX_SURFACE_HITS_', String(maxSurfaceHits))
        .replaceAll('_MAX_STEPS_', String(maxSteps))
        // An exponent literal is always a valid GLSL float, including for whole numbers.
        .replaceAll('_MAX_DISTANCE_', maxDistance.toExponential())
        .replaceAll('_STEP_SCALE_', stepScale.toExponential())
        .replaceAll('_CUT_FACE_REACH_', cutFaceReach.toExponential());
    const bodies = {...modules, ...options.modules};
    if (takesHit(bodies.surfaceMaterial)) bodies.materialForm = '#define MATERIAL_TAKES_HIT\n';
    if (longerSteps) bodies.sceneBounds += '\n#define LONGER_STEPS\n';
    if (bodies.surfaceNormal) bodies.materialForm += '#define SCENE_HAS_SURFACE_NORMAL\n';
    const sceneCode = [source, options.library ?? '', ...Object.values(options.modules ?? {})].join('\n');
    const settings = settingDefines(sceneCode);
    bodies.materialForm += settings;
    // Shapes touch without air only where the scene joins them. Other scenes keep the simpler union.
    const keepsPieces = (options.touchingGlass ?? true) && settings.includes('#define GLASS\n') && /\bopUnion\b/.test(withoutComments(sceneCode));
    const parts: [string, string][] = [['uniforms', uniforms], ['utils', utils]];
    if (options.library) parts.push(['library', options.library]);
    if (options.textures) parts.push(['textures', options.textures]);
    parts.push([options.name ?? 'shader', source]);
    // #version must stay first. Defines follow it so the header can test them.
    const versionEnd = shaderHeader.indexOf('\n');
    let assembled = literal(shaderHeader.slice(0, versionEnd + 1), 'header', 1);
    const defines = defineLines({...options.defines, ...keepsPieces && {KEEPS_PIECES: true}});
    if (defines) assembled = join(assembled, literal(`${defines}\n`, 'defines', 1));
    assembled = join(assembled, expand(shaderHeader.slice(versionEnd + 1), 'header', bodies, 0, 2));
    for (const [name, text] of parts) {
        assembled = join(assembled, literal('\n\n', name, 0));
        assembled = join(assembled, expand(text, name, bodies));
    }
    const shader = assembled.text.replaceAll('_SOBOL_ROWS_', String(SOBOL_ROWS));
    rememberOrigins(shader, assembled.origins);
    return shader;
}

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
export function makeSkyScan(scene: Scene, shape: {SKY_CELLS: number} | {SKY_TABLE: string}, library = '', defines: ShaderDefines = {}) {
    return {
        vert: assembleShader(quad, {name: 'quad', defines}),
        frag: assembleShader(pass_sky_scan, {
            library, defines: {...defines, ...shape}, name: 'sky-scan', textures: declareTextures(scene.textures),
            modules: {surfaceMaterial: scene.surfaceMaterial, environment: scene.environment},
        }),
    };
}

export function makeShaders(
    scene: Partial<Scene> = {},
    limits: BounceLimits & MarchLimits = {},
    {displayTransform = defaultDisplay, postShader = pass_post}: PresentationOptions = {},
    library = '',
    defines: ShaderDefines = {},
    plan: PassPlan = planPasses(),
    sky?: SkyLight,
    blockSize?: number,
): Shaders {
    const {map, touchingGlass, surfaceMaterial, environment, bounds, nextCutFace, surfaceNormal = '', aovs, textures} = defineScene(scene);
    const cutFace = nextCutFace ? `#define SCENE_HAS_CUT_FACES\n${nextCutFace}` : '';
    const [draw, ...moreDraws] = plan.draws.map(images => assembleShader(pass_draw, {
        ...limits, library, touchingGlass, defines: {...defines, ...imageDefines(images), ...blockSize && {DRAWS_BLOCKS: true}}, name: 'draw', textures: declareTextures(textures),
        modules: {
            map, surfaceMaterial, environment, cutFace, sceneBounds: boundsConstants(bounds), surfaceNormal, splitImages: splitImageCode(images),
            ...images.includes('aovs') && {aovs: aovCode(plan, aovs)},
            lightConstants: lightConstants(scene.lights, sky), fogConstants: fogConstants(scene.fog),
        },
    }));
    return {
        vert: {
            quad: assembleShader(quad, {name: 'quad', defines}),
            blocks: assembleShader(blocks, {name: 'blocks', defines: {...defines, BLOCK_SIZE: blockSize ?? 0}}),
        },
        pass: {
            draw,
            moreDraws,
            view: assembleShader(pass_view, {library, defines, name: 'view', modules: {displayTransform}}),
            post: assembleShader(postShader, {library, defines, name: 'post'}),
            noise: assembleShader(pass_noise, {library, defines, name: 'noise', modules: {displayTransform}}),
            gatherSlots: assembleShader(pass_gather_slots, {defines: {...defines, BLOCK_SIZE: blockSize ?? 0}, name: 'gather-slots'}),
            noiseBlocks: assembleShader(pass_noise_blocks, {defines: {...defines, BLOCK_SIZE: blockSize ?? 0}, name: 'noise-blocks'}),
        },
    };
}
