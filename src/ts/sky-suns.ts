import {GLResources} from './gl-resources';
import type {SunLight} from './lights.js';
import type {FullScene} from './scene.js';
import {makeSkyScan, type ShaderDefines} from './shaders.js';
import type {LoadedTextures} from './textures.js';
import {makeFloatTexture, makeFrameBuffer, makeProgram} from './webgl.js';

// Patches along one side of each cube face. The shader measures 16 × 16 points in every patch, about
// 0.18 degrees apart.
const CELLS = 32;
const MOST_SUNS = 3;
// Bounces off a matte surface aim at suns this often. See AIM_SHARE in aim.glsl.
const AIM_SHARE = 0.5;
// Only aim at a sun when that leaves less than this share of the noise on a surface that faces it.
const WORTHWHILE = 0.8;

type Direction = [number, number, number];

/** Light from one patch of the sky, its average direction, and the solid angle it covers. */
interface Patch { light: number; toward: Direction; along: Direction; area: number }

/** A rounded lobe of directions, as in lights.glsl. Tightness is about 1 / angle², in radians. */
interface Lobe { toward: Direction; tight: number; share: number }

const dot = (a: Direction, b: Direction) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const density = ({toward, tight}: Lobe, direction: Direction) =>
    tight / (2 * Math.PI * (1 - Math.exp(-2 * tight))) * Math.exp(-tight * (1 - dot(toward, direction)));

/**
 * Describe the sky as an even glow plus these lobes. Each round splits the light of every patch
 * between them, then fits each lobe to the light it got.
 */
function fit(patches: Patch[], total: number, start: Lobe[]): Lobe[] {
    let lobes = start;
    for (let round = 0, moved = Infinity; round < 60 && moved > 1e-3; round++) {
        const even = Math.max(0, 1 - lobes.reduce((sum, {share}) => sum + share, 0)) / (4 * Math.PI);
        const got = lobes.map(() => ({light: 0, along: [0, 0, 0] as Direction}));
        for (const {light, toward, along} of patches) {
            const parts = lobes.map(lobe => lobe.share * density(lobe, toward));
            const all = parts.reduce((sum, part) => sum + part, even);
            if (!(all > 0)) continue;
            parts.forEach((part, i) => {
                got[i].light += light * part / all;
                for (let axis = 0; axis < 3; axis++) got[i].along[axis] += along[axis] * part / all;
            });
        }
        moved = 0;
        lobes = lobes.map((lobe, i) => {
            const {light, along} = got[i], length = Math.hypot(...along);
            if (!(length > 0)) return {...lobe, share: 0};
            // How well the light lines up, from 0, everywhere, to 1, a single direction.
            const aligned = Math.min(length / light, 1 - 1e-9);
            const tight = aligned * (3 - aligned ** 2) / (1 - aligned ** 2);
            const next = {
                toward: along.map(value => value / length) as Direction,
                // No wider than a sun can be, and no tighter than the scan can see.
                tight: Math.min(Math.max(tight, Math.LN2), 6e4), share: light / total,
            };
            moved = Math.max(moved, Math.abs(next.tight / lobe.tight - 1), Math.abs(next.share - lobe.share));
            return next;
        });
    }
    return lobes;
}

/** Noise on a matte surface, summed over surfaces that face each of these directions. */
function noise(patches: Patch[], lobes: Lobe[], facing: Direction[]) {
    return facing.reduce((sum, normal) => {
        let squares = 0, mean = 0;
        for (const {light, toward, area} of patches) {
            const matte = Math.max(0, dot(normal, toward)) / Math.PI;
            if (!(matte > 0 && light > 0)) continue;
            // A lobe smaller than the patch can't put more than all of its bounces in it.
            const aimed = lobes.reduce((all, lobe) => all + Math.min(density(lobe, toward), 1 / area), 0);
            const chance = lobes.length ? (1 - AIM_SHARE) * matte + AIM_SHARE * aimed / lobes.length : matte;
            squares += (light * matte) ** 2 / (area * chance);
            mean += light * matte;
        }
        return sum + (mean > 0 ? squares / mean ** 2 - 1 : 0);
    }, 0);
}

function fitSuns(patches: Patch[]): Lobe[] {
    const total = patches.reduce((sum, {light}) => sum + light, 0);
    let suns: Lobe[] = [];
    if (!(total > 0 && Number.isFinite(total))) return suns;
    while (suns.length < MOST_SUNS) {
        // Start wide, around the patch that stands out most from what is already described.
        const even = Math.max(0, 1 - suns.reduce((sum, {share}) => sum + share, 0)) / (4 * Math.PI);
        let brightest = patches[0], most = 0;
        for (const patch of patches) {
            const known = suns.reduce((sum, sun) => sum + sun.share * density(sun, patch.toward), even);
            const extra = patch.light / total / patch.area - known;
            if (extra > most) [brightest, most] = [patch, extra];
        }
        if (!(most > 0)) break;
        const more = fit(patches, total, [...suns, {toward: brightest.toward, tight: 10, share: 0.2}]);
        const facing = more.map(({toward}) => toward);
        if (!(noise(patches, more, facing) < WORTHWHILE * noise(patches, suns, facing))) break;
        suns = more;
    }
    return suns;
}

/**
 * Look for suns that environment() draws, so that bounces can aim at them. This only affects grain, so
 * a sky that can't be measured counts as one without a sun. Suns that the scene lists itself come first.
 */
export function findSkySuns(gl: WebGL2RenderingContext, scene: FullScene, library?: string, defines?: ShaderDefines, textures?: LoadedTextures): SunLight[] {
    if (scene.lights?.some(({type}) => type === 'sun')) return [];
    const width = 6 * CELLS, pixels = new Float32Array(width * CELLS * 4);
    const resources = new GLResources(gl);
    try {
        const {vert, frag} = makeSkyScan(scene, {SKY_CELLS: CELLS}, library, defines);
        const texture = makeFloatTexture(resources, {width, height: CELLS});
        const program = makeProgram(resources, vert, frag, [], [gl.COLOR_ATTACHMENT0], makeFrameBuffer(resources, [texture]));
        program.prep();
        textures?.bind();
        program.draw({resolution: {width, height: CELLS}});
        gl.readPixels(0, 0, width, CELLS, gl.RGBA, gl.FLOAT, pixels);
        program.post();
    } catch {
        return []; // the draw pass reports what is wrong with the scene
    } finally {
        resources.dispose();
    }
    const patches: Patch[] = [];
    for (let i = 0; i < pixels.length; i += 4) {
        const [x, y, z, light] = pixels.subarray(i, i + 4), length = Math.hypot(x, y, z);
        const pixel = i / 4, across = ((pixel % CELLS) + 0.5) / CELLS * 2 - 1, up = (Math.floor(pixel / width) + 0.5) / CELLS * 2 - 1;
        const area = (2 / CELLS) ** 2 / (1 + across ** 2 + up ** 2) ** 1.5;
        if (!Number.isFinite(length + light)) return [];
        if (length > 0) patches.push({light, toward: [x / length, y / length, z / length], along: [x, y, z], area});
    }
    // Rounding hides the small differences between GPUs, so that they all aim the same way.
    return fitSuns(patches).map(({toward, tight}) => ({
        type: 'sun', direction: toward.map(value => Number(value.toFixed(3))) as Direction,
        angle: Number((2 * Math.acos(1 - Math.LN2 / tight) * 180 / Math.PI).toPrecision(2)),
    }));
}
