import type {BounceLimits} from '../path-marcher.js';
import pathTrace from '../glsl/render/path-trace.glsl';
import bsdf from '../glsl/render/bsdf.glsl';
import {assembleShader} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

function rouletteFragment(enabled: boolean, depthProbe?: BounceLimits) {
    const map = 'SDF map(vec3 p) { return SDF(max(p.z, -1.0 - p.z), vec3(0)); }';
    const observed = bsdf.replace('vec4 BSDF(', 'vec4 materialSample(') + `
        vec4 BSDF(vec3 incoming, out vec3 outgoing, inout Ray ray, in Material mat, inout Trace trace) {
            hits++;
            // Send the depth probe straight back into the slab at every interface.
            if (control == 4) {
                outgoing = -ray.normal;
                return vec4(vec3(hits == 1 ? 0.5 : 1.0), 1.0);
            }
            if (control >= 2) {
                outgoing = ray.normal;
                return vec4(vec3(control == 2 ? 0.0 : 1.0), 1.0);
            }
            vec4 s = materialSample(incoming, outgoing, ray, mat, trace);
            if (hits == 1 && s.a > 0.0) firstWeight = s.r / s.a;
            return s;
        }`;
    return assembleShader(`
        ${enabled ? '' : '#define DISABLE_RUSSIAN_ROULETTE'}
        in vec2 vTexcoord;
        layout(location = 0) out vec4 out_rgba;
        int hits = 0, control;
        bool sampledRoulette = false;
        float firstWeight = 0.0;
        #include <random>
        #include <vectors>
        #include <materials>
        Material getMaterial(vec3 id, int steps, float facing, vec3 point, vec3 normal) {
            Material m = newMaterial();
            m.albedo = vec3(0);
            m.ior = 1.5;
            m.roughness = 0.0;
            m.absorptionCoefficient = 0.0;
            m.scatterCoefficient = 0.0;
            m.subsurfaceThickness = 4.0;
            m.subsurfaceColor = vec3(1);
            m.subsurface = control == 0 ? 1.0 : 0.0;
            m.transmission = control == 1 ? 1.0 : 0.0;
            return m;
        }
        vec3 environment(vec3 direction) { return vec3(1, 0.5, 0.25); }
        #include <pathTrace>
        void main() {
            uvec2 xy = uvec2(vTexcoord * 32.0);
            control = ${depthProbe ? '4' : 'int(xy.x % 4u)'};
            startSobol(xy, uint(uSample));
            vec3 rgb = pathTrace(vec3(0, 0, 1), vec3(0, 0, -1)).rgb;
            if (control == 4) {
                out_rgba = vec4(float(hits), float(sampledRoulette), 0.0, 1.0);
            } else {
                // Flag glass paths that transmitted at entry and reached the next interface.
                out_rgba = vec4(rgb, control == 1 && firstWeight > 0.4 && firstWeight < 0.5 ? float(hits) : firstWeight);
            }
        }`, {...(depthProbe ?? {rouletteDepth: 1, maxSurfaceHits: 4}), modules: {map, bsdf: observed,
            pathTrace: pathTrace.replace('if (survival < 1.0) {', 'if (survival < 1.0) { sampledRoulette = true;')}});
}

function testBounceLimits(gl: WebGL2RenderingContext, vertex: string) {
    const cases: [BounceLimits, number, number][] = [
        [{}, 4, 64],
        [{maxSurfaceHits: 5}, 4, 5],
        [{rouletteDepth: 1, maxSurfaceHits: 2}, 1, 2],
        [{rouletteDepth: 2, maxSurfaceHits: 3}, 2, 3],
        [{rouletteDepth: 2, maxSurfaceHits: 4}, 2, 4],
        [{rouletteDepth: 8, maxSurfaceHits: 8}, 8, 8],
        [{rouletteDepth: 6, maxSurfaceHits: 2}, 2, 2],
    ];
    for (const [limits, first, last] of cases) {
        const pixels = readMaterialSamples(gl, vertex, rouletteFragment(true, limits));
        let shortest = Infinity, longest = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            shortest = Math.min(shortest, pixels[i]);
            longest = Math.max(longest, pixels[i]);
            // The synthetic material uses no random numbers, so only roulette can set the flag.
            if (pixels[i + 1] !== Number(first < last)) throw Error(`Unexpected roulette draw for "${JSON.stringify(limits)}"`);
        }
        if (shortest !== first || longest !== last) throw Error(`"${JSON.stringify(limits)}" visited ${shortest}–${longest} hits, expected ${first}–${last}`);
    }
    return `Bounce limits passed for ${cases.length} renderer configurations.`;
}

export function testRoulette(gl: WebGL2RenderingContext, vertex: string) {
    const off = readMaterialSamples(gl, vertex, rouletteFragment(false), 64);
    const on = readMaterialSamples(gl, vertex, rouletteFragment(true), 64);
    const failures: string[] = [], lines: string[] = [testBounceLimits(gl, vertex)];
    for (const [control, label] of ['IOR 1.5 subsurface slab', 'clear glass', 'zero', 'unit'].entries()) {
        let paths = 0, offSum = 0, onSum = 0, delta2 = 0, bright = 0, wrongBright = 0;
        let entries = 0, culled = 0, brightOff = 0, brightOn = 0;
        for (let i = control * 4; i < off.length; i += 16) {
            const a = off[i], b = on[i];
            for (const data of [off, on]) {
                if (!(Number.isFinite(data[i]) && data[i] >= 0 && data[i + 1] === data[i] * 0.5 && data[i + 2] === data[i] * 0.25)) {
                    throw Error(`Invalid ${label} linear RGB or color shift`);
                }
            }
            paths++;
            offSum += a;
            onSum += b;
            delta2 += (a - b) ** 2;
            if (control === 0 && off[i + 3] > 1.02) {
                bright++;
                brightOff += a;
                brightOn += b;
                if (Math.abs(a - 1.04) > 0.0005 || Math.abs(a - b) > 1e-6) wrongBright++;
            }
            if (control === 1 && off[i + 3] >= 2) {
                entries++;
                if (on[i + 3] < 2) culled++;
            }
            if (control >= 2 && (a !== control - 2 || b !== a)) throw Error(`Wrong ${label} weight`);
        }
        const delta = (offSum - onSum) / paths;
        const se = Math.sqrt(Math.max(0, delta2 / paths - delta ** 2) / (paths - 1));
        if (Math.abs(delta) > 5 * se + 0.00001) failures.push(label + ' mean');
        if (control === 0 && (!bright || wrongBright)) failures.push(label + ' above-one weight');
        if (control === 1 && (!entries || culled > 2)) failures.push(label + ' glass entry survival');
        lines.push(`${label} (${paths}): red off ${(offSum / paths).toFixed(7)}, on ${(onSum / paths).toFixed(7)}, paired SE ${se.toFixed(7)}.` +
            (bright ? ` Above one (${bright}): off ${(brightOff / bright).toFixed(7)}, on ${(brightOn / bright).toFixed(7)}.` : '') +
            (entries ? ` Glass entries stopped before next interface: ${culled}/${entries}.` : ''));
    }
    if (failures.length) throw Error([...lines, 'Failed: ' + failures.join(', ')].join('\n'));
    return lines.join('\n');
}
