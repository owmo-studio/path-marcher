import {testSdfOptimization} from './sdf-optimization.js';
import {testSdfComposition} from './sdf-composition.js';
import {testUnitSphere} from './unit-sphere';
import {testSmoothNoise} from './smooth-noise';
import {testCameraRegistration} from './camera-registration';
import {testCameraLens} from './camera-lens';
import {testStereo} from './stereo';
import {testSceneDefaults} from './scene-defaults';
import {testPresentation} from './presentation';
import {testExposure} from './exposure';
import {testGlslLibrary} from './glsl-library';
import {testShaderDefines} from './shader-defines';
import {testCameraJitter} from './camera-jitter';
import {testSeamNormals} from './seam-normals';
import {testSceneBounds} from './scene-bounds';
import {testSurfaceNormal} from './surface-normal';
import {testTextures} from './textures';
import {testLoadTextures} from './load-textures';
import {testPasses} from './passes';
import {testRegularExports} from './regular-exports';
import {testSurfacePasses} from './surface-passes';
import {testSavePasses} from './save-passes';
import {testLightPasses, testSpecularPass, testSplitRenders} from './light-passes';
import {testSubsurfaceBody} from './subsurface-body';
import {testMaterialColors} from './material-colors';
import {testSheenFurnace} from './sheen-furnace';
import {testMixedCoat} from './mixed-coat';
import {testMetalBlend} from './metal-blend';
import {testRoulette} from './roulette';
import {testSubsurfaceLight} from './subsurface-light';
import {testSubsurfaceSlab} from './subsurface-slab';
import {testSheen} from './sheen';
import {testClearcoat} from './clearcoat';
import {readMaterialSamples} from './read-material-samples';
import {testAnisotropicMetal} from './anisotropic-metal';
import {testHalfGlass} from './half-glass';
import {testIsotropicMetal} from './isotropic-metal';
import {testEonGrazing} from './eon-grazing';
import {testDielectricEntry} from './dielectric-entry';
import {testGlassAbsorption} from './glass-absorption';
import {testCloudyGlass} from './cloudy-glass';
import {testDispersion} from './dispersion';
import {testGlassExit} from './glass-exit';
import {testDiffuseWeights} from './diffuse-weights';
import {testNonFiniteSamples} from './non-finite-samples';
import {testMarchBudget} from './march-budget';
import {testLongerSteps} from './longer-steps';
import {testMarchSettings} from './march-settings';
import {testLobeSelection} from './lobe-selection';
import {testDistantSurfaces} from './distant-surfaces';
import {testDebugSteps} from './debug-steps';
import {testMaterialHit, testMaterialTangent} from './material-hit';
import {testStepsInFlight} from './steps-in-flight';
import {testRoughMetal} from './rough-metal';
import {testRoughPlastic} from './rough-plastic';
import {testShuffledPairs} from './shuffled-pairs';
import {testRoughGlass} from './rough-glass';
import {testTouchingGlass} from './touching-glass';
import {testLamps} from './lamps';
import {testFog} from './fog';
import {testPhotoLight} from './photo-light';
import {testSunAiming} from './sun-aiming';
import {testSamplingTargets} from './sampling-targets';
import {testSkySuns} from './sky-suns';
import {testAdaptiveCombinations} from './adaptive-combinations';
import {testAdaptiveSampling} from './adaptive-sampling';
import {testRegions} from './regions';
import {testRendering} from './render';
import {testRenderOptions} from './render-options';
import {CONTEXT_ATTRIBUTES} from '../ts/context';
import {makeShaders} from '../ts/shaders';

function testEmitterAndHemisphere(gl: WebGL2RenderingContext) {
    const {vert: {quad}, pass: {draw}} = makeShaders({
        map: 'SDF map(vec3 p) { return SDF(p.y, vec3(0)); }',
        getMaterial: `Material getMaterial(Hit hit) {
            Material m = newMaterial(); m.ior = 1.0;
            m.emission = vec3(8.0);
            return m;
        }`,
        environment: 'vec3 environment(vec3 d) { return vec3(0); }',
    }, {maxBounces: 1});
    const fragment = draw.replace('void main()', 'void originalMain()') + `
        void main() {
            uvec2 pixel = uvec2(vTexcoord * 32.0);
            startSobol(pixel, uint(uSample));
            vec3 n = vec3(0.0, 0.0, 1.0);
            vec3 direction = cosineSampleHemisphere(n, surfacePair(DIFFUSE_DIRECTION, 4u));
            float cosine = dot(n, direction);
            vec3 emitter = pathTrace(vec3(0, 1, 0), vec3(0, -1, 0)).rgb;
            out_rgba = vec4(emitter, abs(length(direction) - 1.0) < 1e-5 ? cosine : -1.0);
        }`;
    const pixels = readMaterialSamples(gl, quad, fragment);

    let insideCone = 0;
    for (let i = 0; i < pixels.length; i += 4) {
        for (const radiance of pixels.subarray(i, i + 3)) {
            if (radiance !== 8) throw Error(`Expected plane emission 8, received ${radiance}`);
        }
        const cosine = pixels[i + 3];
        if (!(cosine >= 0 && cosine <= 1)) throw Error(`Invalid hemisphere sample at pixel ${i / 4}`);
        if (cosine >= 0.5) insideCone++;
    }
    // A cosine-weighted hemisphere has P(theta <= 60 degrees) = sin²(60 degrees) = 0.75.
    const count = pixels.length / 4;
    const fraction = insideCone / count;
    const sigma = Math.sqrt(0.75 * 0.25 / count);
    if (Math.abs(fraction - 0.75) > 4 * sigma) throw Error(`Unexpected cosine distribution: ${fraction}`);
    return `Plane emission and cosine-sampled hemisphere passed (${insideCone}/${count} inside the cone).`;
}

async function testMaterials() {
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES);
    if (!gl) throw Error('WebGL 2 is required');
    try {
        if (!gl.getExtension('EXT_color_buffer_float')) throw Error('Floating-point readback is required');
        const shaders = makeShaders();
        const {vert: {quad}, pass: {draw}} = shaders;
        const cases = new Map<string, () => string | Promise<string>>([
            ['emitter', () => testEmitterAndHemisphere(gl)],
            ['render', () => testRendering(gl)],
            ['render-options', () => testRenderOptions(gl)],
            ['steps-in-flight', () => testStepsInFlight(gl)],
            ['adaptive-sampling', () => testAdaptiveSampling(gl)],
            ['adaptive-combinations', () => testAdaptiveCombinations()],
            ['regions', () => testRegions()],
            ['scene-defaults', () => testSceneDefaults(gl)],
            ['presentation', () => testPresentation(gl)],
            ['exposure', () => testExposure(gl)],
            ['passes', () => testPasses(gl)],
            ['regular-exports', () => testRegularExports(gl)],
            ['surface-passes', () => testSurfacePasses(gl)],
            ['light-passes', () => testLightPasses(gl, false)],
            ['light-passes-fog', () => testLightPasses(gl, true)],
            ['save-passes', () => testSavePasses()],
            ['split-renders', () => testSplitRenders(gl)],
            ['specular-pass', () => testSpecularPass(gl)],
            ['glsl-library', () => testGlslLibrary(gl)],
            ['shader-defines', () => testShaderDefines(gl)],
            ['debug-steps', () => testDebugSteps(gl)],
            ['camera-registration', () => JSON.stringify(testCameraRegistration(gl))],
            ['camera-lens', () => testCameraLens(gl)],
            ['stereo', () => testStereo(gl)],
            ['camera-jitter', () => testCameraJitter(gl, shaders)],
            ['shuffled-pairs', () => testShuffledPairs(gl)],
            ['non-finite-samples', () => testNonFiniteSamples(gl)],
            ['unit-sphere', () => testUnitSphere(gl)],
            ['smooth-noise', () => testSmoothNoise(gl)],
            ['march-budget', () => testMarchBudget(gl)],
            ['march-settings', () => testMarchSettings(gl)],
            ['longer-steps', () => testLongerSteps(gl)],
            ['distant-surfaces', () => testDistantSurfaces(gl)],
            ['scene-bounds', () => testSceneBounds(gl)],
            ['seam-normals', () => testSeamNormals(gl)],
            ['surface-normal', () => testSurfaceNormal(gl)],
            ['textures', () => testTextures(gl)],
            ['load-textures', () => testLoadTextures(gl)],
            ['eon-grazing', () => testEonGrazing(gl, quad, draw)],
            ['roulette', () => [testRoulette(gl, quad), testDiffuseWeights(gl, quad)].join('\n')],
            ['material-colors', () => testMaterialColors(gl, quad, draw)],
            ['metal-blend', () => testMetalBlend(gl, quad, draw)],
            ['lobe-selection', () => testLobeSelection(gl)],
            ['ggx', () => testIsotropicMetal(gl, quad, draw)],
            ['material-hit', () => testMaterialHit(gl)],
            ['material-tangent', () => testMaterialTangent(gl)],
            ['ggx-anisotropic', () => testAnisotropicMetal(gl, quad, draw)],
            ['dielectric-entry', () => testDielectricEntry(gl, quad, draw)],
            ['glass-exit', () => testGlassExit(gl, quad, draw)],
            ['glass-absorption', () => testGlassAbsorption(gl, quad)],
            ['cloudy-glass', () => testCloudyGlass(gl, quad)],
            ['dispersion', () => testDispersion(gl, quad)],
            ['clearcoat', () => testClearcoat(gl, quad, draw)],
            ['mixed-coat', () => testMixedCoat(gl, quad, draw)],
            ['rough-metal', () => testRoughMetal(gl)],
            ['rough-plastic', () => testRoughPlastic(gl)],
            ['rough-glass', () => testRoughGlass(gl)],
            ['sdf-composition', () => testSdfComposition(gl)],
            ['sdf-optimization', () => testSdfOptimization(gl)],
            ['touching-glass', () => testTouchingGlass(gl)],
            ['half-glass', () => testHalfGlass(gl)],
            ['sun-aiming', () => testSunAiming(gl)],
            ['sampling-targets', () => testSamplingTargets(gl)],
            ['photo-light', () => testPhotoLight(gl)],
            ['sky-suns', () => testSkySuns(gl)],
            ['lamps', () => testLamps(gl)],
            ['fog', () => testFog(gl)],
            ['sheen', () => testSheen(gl, quad, draw)],
            ['sheen-furnace', () => testSheenFurnace(gl, quad, draw)],
            ['diffuse-furnace', () => testSheenFurnace(gl, quad, draw, 'rough white')],
            ['subsurface-light', () => testSubsurfaceLight(gl)],
            ['subsurface-slab', () => testSubsurfaceSlab(gl, quad)],
            ['subsurface-body', () => testSubsurfaceBody(gl, quad)],
        ]);

        const name = new URLSearchParams(location.search).get('case');
        if (name === 'list') return JSON.stringify([...cases.keys()]);
        if (!name || name === 'all') {
            // Run every case so one failure doesn't hide the rest.
            const lines: string[] = [], failed: string[] = [];
            for (const [key, run] of cases) {
                try {
                    lines.push(`pass  ${key}: ${await run()}`);
                } catch (error) {
                    failed.push(key);
                    lines.push(`FAIL  ${key}: ${error}`);
                }
            }
            if (failed.length) throw Error([`Failed: ${failed.join(', ')}`, ...lines].join('\n'));
            return lines.join('\n');
        }
        const key = name === 'dielectric-reflection' || name === 'dielectric-transmission' ? 'dielectric-entry' : name;
        const run = cases.get(key);
        if (!run) throw Error(`Unknown shader test: ${name}`);
        return await run();
    } finally {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
}

const result = document.querySelector('#result')!;
try {
    result.textContent = await testMaterials();
    result.setAttribute('data-status', 'passed');
} catch (error) {
    result.textContent = String(error);
    result.setAttribute('data-status', 'failed');
    throw error;
}
