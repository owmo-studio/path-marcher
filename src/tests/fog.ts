import type {Fog, Light} from '../path-marcher.js';
import type {Scene} from '../ts/scene';
import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

const views = 4;

// Average color for each of four views, one per pixel column.
function read(gl: WebGL2RenderingContext, scene: Partial<Scene>, body: string, {batches = 16, maxDistance = 128, check = true, shorten = true, meet = false} = {}) {
    const {vert: {quad}, pass} = makeShaders(scene, {maxDistance});
    const walkLine = 'bool endless = FOG_FALLOFF == 0.0,';
    if (!shorten && !pass.draw.includes(walkLine)) throw Error('Could not find where long walks stop');
    const chanceLine = 'chance = min(1.0, 2.0 * sqrt(mist))';
    if (meet && !pass.draw.includes(chanceLine)) throw Error('Could not find how often the camera ray follows mist');
    const draw = (shorten ? pass.draw : pass.draw.replace(walkLine, 'bool endless = false,')).replace(chanceLine, meet ? 'chance = mist' : chanceLine);
    const switchLine = 'aim.checks = seen > 0.0;';
    if (!check && !draw.includes(switchLine)) throw Error('Could not find the light check in mist');
    const pixels = readMaterialSamples(gl, quad, (check ? draw : draw.replace(switchLine, 'aim.checks = false;').replace('aim.checks = drawnSeen > 0.0;', 'aim.checks = false;'))
        .replace('void main()', 'void originalMain()') + `
        void main() {
            uvec2 pixel = uvec2(gl_FragCoord.xy);
            startSobol(pixel, uint(uSample));
            uint view = pixel.x % ${views}u;
            ${body}
        }`, batches);
    return Array.from({length: views}, (_, view) => {
        let n = 0, sum = 0, squares = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            if ((i / 4 % gl.drawingBufferWidth) % views !== view) continue;
            if (!(Number.isFinite(pixels[i]) && pixels[i] >= 0)) throw Error(`Invalid sample ${pixels[i]}`);
            n++;
            sum += pixels[i];
            squares += pixels[i] ** 2;
        }
        const mean = sum / n, variance = Math.max(0, squares / n - mean * mean);
        return {mean, variance, error: Math.sqrt(variance / n)};
    });
}

function rejects(fog: unknown, reason: RegExp) {
    try {
        makeShaders({fog: fog as Fog});
    } catch (error) {
        if (reason.test(String(error))) return;
        throw error;
    }
    throw Error(`Accepted ${JSON.stringify(fog)}`);
}

export function testFog(gl: WebGL2RenderingContext) {
    rejects({density: -1}, /density/);
    rejects({density: Number.NaN}, /density/);
    rejects({density: 1, falloff: -1}, /falloff/);
    rejects({density: 1, color: [1, 1, 2]}, /color/);
    rejects({density: 1, ground: Number.NaN}, /ground/);
    rejects({density: 1, forward: 1.5}, /forward/);
    rejects({density: 1, maxScatters: 0}, /maxScatters/);
    rejects({density: 1, maxScatters: 1.5}, /maxScatters/);
    if (makeShaders({fog: {density: 0}}).pass.draw !== makeShaders().pass.draw) throw Error('Fog with no density changed the shader');
    if (makeShaders({fog: {density: 1}}).pass.draw !== makeShaders({fog: {density: 1, falloff: 1, ground: 0, forward: 0, maxScatters: 1}}).pass.draw) throw Error('Fog has other defaults than documented');

    const failures: string[] = [], lines: string[] = [];
    const black = 'Material getMaterial(Hit hit) { Material m = newMaterial(); m.ior = 1.0; m.albedo = vec3(0.0); m.emission = vec3(1.0); return m; }';
    const directions = [[0, 0, -1], [0, 0.6, -0.8], [0, -0.6, -0.8], [0.6, 0, -0.8]];

    // A glowing wall behind black mist dims by exactly how much mist lies on the way.
    for (const fog of [{density: 0.1, falloff: 0}, {density: 0.1, falloff: 0.3}, {density: 0.1, falloff: 0.3, ground: -2}]) {
        const scene: Partial<Scene> = {
            fog: {...fog, color: [0, 0, 0]}, getMaterial: black,
            map: 'SDF map(vec3 p) { return SDF(p.z + 8.0, vec3(0.0)); }',
            environment: 'vec3 environment(vec3 d) { return vec3(0.0); }',
        };
        const along = `vec3 directions[${views}] = vec3[](${directions.map(d => `vec3(${d.map(v => v.toFixed(2)).join(', ')})`).join(', ')});`;
        const exact = directions.map(([, up, forward]) => {
            const distance = 8 / -forward, steps = 20000;
            let depth = 0;
            for (let i = 0; i < steps; i++) depth += fog.density * Math.exp(-fog.falloff * (1 - (fog.ground ?? 0) + up * distance * (i + 0.5) / steps)) * distance / steps;
            return Math.exp(-depth);
        });
        const wall = read(gl, scene, `${along} out_rgba = vec4(pathTrace(vec3(0, 1, 0), directions[view]).rgb, 1.0);`, {batches: 1});
        // Bounces pick where they meet the mist. The share that gets as far as the wall is the same.
        const reach = read(gl, scene, `${along} vec3 d = directions[view]; out_rgba = vec4(fogDistance(vec3(0, 1, 0), d, shuffledPair(SCATTER_DISTANCE).x) > 8.0 / -d.z);`);
        for (const [view, value] of exact.entries()) {
            if (Math.abs(wall[view].mean - value) > 1e-4) failures.push(`${JSON.stringify(fog)}, view ${view}: wall ${wall[view].mean}, exact ${value}`);
            if (Math.abs(reach[view].mean - value) > 5 * reach[view].error) failures.push(`${JSON.stringify(fog)}, view ${view}: ${reach[view].mean} of the bounces reach the wall, exact ${value}`);
        }
        lines.push(`${fog.ground ? 'lower' : fog.falloff ? 'thinning' : 'even'} fog lets through ${wall.map(w => w.mean.toFixed(4)).join(', ')} (exact ${exact.map(v => v.toFixed(4)).join(', ')})`);
    }

    // From high above thinning mist, where its density rounds to zero, looking down at a glowing floor.
    const above = read(gl, {
        fog: {density: 0.4, falloff: 0.8, color: [0, 0, 0]}, getMaterial: black,
        map: 'SDF map(vec3 p) { return SDF(p.y, vec3(0.0)); }', environment: 'vec3 environment(vec3 d) { return vec3(0.0); }',
    }, `vec3 origin = vec3(0, view < 2u ? 40.0 : 400.0, 0), d = normalize(vec3(0.75, -1.0, 0.0));
        out_rgba = vec4(view % 2u == 0u ? fogTransmittance(origin, d, origin.y / -d.y)
            : float(fogDistance(origin, d, shuffledPair(SCATTER_DISTANCE).x) > origin.y / -d.y));`);
    const slant = Math.exp(-0.4 / 0.8 * 1.25);
    for (const [view, {mean, error}] of above.entries())
        if (!(Math.abs(mean - slant) < 5 * error + 1e-4)) failures.push(`From above, view ${view}: ${mean}, exact ${slant}`);

    // Light turns by the angle that `forward` asks for on average, and the density that light checks use agrees.
    for (const forward of [0, 0.4, 0.8, -0.8]) {
        const [turned, weighed, total] = read(gl, {fog: {density: 1, forward}}, `
            vec3 before = normalize(vec3(0.3, -0.5, 0.8)), after = before;
            Trace trace = newTrace();
            scatterInMist(vec3(0), 0, trace, after);
            float turn = 2.0 * shuffledPair(LIGHT_POINT).x - 1.0, share = 4.0 * PI * mistShare(turn);
            // Values can't be negative, so add 1 to each cosine. Rounding can take one just past -1.
            out_rgba = vec4(view == 0u ? max(0.0, 1.0 + dot(before, after)) : view == 1u ? (1.0 + turn) * share : share);`, {batches: 256});
        for (const [name, {mean, error}, expected] of [['turns by', turned, 1 + forward], ['weighs turns as', weighed, 1 + forward], ['sends on', total, 1]] as const)
            if (Math.abs(mean - expected) > 5 * error + 1e-3) failures.push(`Forward ${forward} ${name} ${mean} ± ${error}, expected ${expected}`);
    }

    // Views for debugging show what the camera sees, not what the mist scatters.
    const debug = makeShaders({fog: {density: 0.5}, map: 'SDF map(vec3 p) { return SDF(p.z + 4.0, vec3(0.25)); }'}, {}, {}, '', {DEBUG_DRAW_MATIDS: true});
    const ids = readMaterialSamples(gl, debug.vert.quad, debug.pass.draw.replace('void main()', 'void originalMain()') + `
        void main() { startSobol(uvec2(gl_FragCoord.xy), 0u); out_rgba = vec4(pathTrace(vec3(0), vec3(0, 0, -1)).rgb, 1.0); }`);
    if (!ids.every((value, i) => i % 4 === 3 || value === 0.25)) failures.push('Mist changed the material ID view');

    // White mist and a white floor under a white sky show nothing but white, even through the faded edges
    // of lights that are just as bright.
    const glow = {emission: [1, 1, 1] as [number, number, number], feather: 1, visible: true};
    const whiteLights: Light[] = [{type: 'sphere', position: [0, 1, -3], radius: 1.5, ...glow},
        {type: 'rect', position: [0.3, 1, -2], lookAt: [0.3, 1, -1], width: 2, height: 2, ...glow}];
    for (const [lights, forward] of [[[], 0], [whiteLights, 0], [whiteLights, 0.8], [whiteLights, -0.8]] as [Light[], number][]) {
        const white = read(gl, {
            lights, fog: {density: 0.1, falloff: 0, forward, maxScatters: 64}, map: 'SDF map(vec3 p) { return SDF(p.y, vec3(0.0)); }',
            getMaterial: 'Material getMaterial(Hit hit) { Material m = newMaterial(); m.ior = 1.0; m.albedo = vec3(1.0); m.roughness = 0.0; return m; }',
            environment: 'vec3 environment(vec3 d) { return vec3(1.0); }',
        }, 'out_rgba = vec4(pathTrace(vec3(0, 1, 0), normalize(vec3(0.0, float(view) * 0.4 - 0.7, -1.0))).rgb, 1.0);', {maxDistance: 15});
        for (const {mean, error} of white) if (Math.abs(mean - 1) > 5 * error + 1e-3) failures.push(`White fog with ${lights.length} lights and forward ${forward} averages ${mean}`);
    }

    // In even mist under a white sky, each scatter that is allowed adds the same share of what was still missing.
    const through = Math.exp(-0.1 * 8), limited = [undefined, 2, 5, 64].map(maxScatters => {
        const exact = 1 - (1 - through) ** ((maxScatters ?? 1) + 1);
        const seen = read(gl, {
            fog: {density: 0.1, falloff: 0, maxScatters}, map: 'SDF map(vec3 p) { return SDF(1000.0, vec3(0.0)); }',
            environment: 'vec3 environment(vec3 d) { return vec3(1.0); }',
        }, 'out_rgba = vec4(pathTrace(vec3(0), normalize(vec3(0.0, float(view) * 0.4 - 0.7, -1.0))).rgb, 1.0);', {maxDistance: 8});
        for (const {mean, error} of seen) if (Math.abs(mean - exact) > 5 * error + 1e-3) failures.push(`Up to ${maxScatters ?? 1} scatters average ${mean} ± ${error}, exact ${exact}`);
        return `${maxScatters ?? 1}: ${seen[0].mean.toFixed(3)} (exact ${exact.toFixed(3)})`;
    });
    lines.push(`scatter limits ${limited.join(', ')}`);

    // Only some samples follow long walks through the mist. The average is the same as when all of them do.
    const [every, some] = [false, true].map(shorten => read(gl, {
        fog: {density: 0.6, falloff: 0, forward: 0.5, maxScatters: 64}, map: 'SDF map(vec3 p) { return SDF(p.y, vec3(0.0)); }',
        getMaterial: 'Material getMaterial(Hit hit) { Material m = newMaterial(); m.ior = 1.0; m.albedo = vec3(0.9); m.roughness = 0.0; return m; }',
        environment: 'vec3 environment(vec3 d) { return vec3(max(d.y, 0.0)); }',
    }, 'out_rgba = vec4(pathTrace(vec3(0, 1, 0), normalize(vec3(0.0, float(view) * 0.4 - 0.7, -1.0))).rgb, 1.0);', {maxDistance: 8, batches: 96, shorten}));
    for (const [view, a] of every.entries()) {
        const b = some[view], allowed = 5 * Math.hypot(a.error, b.error);
        if (Math.abs(a.mean - b.mean) > allowed) failures.push(`Long walks, view ${view}: ${a.mean} became ${b.mean}, allowed ${allowed}`);
    }
    lines.push(`long walks ${every.map(({mean}) => mean.toFixed(3)).join(', ')} and ${some.map(({mean}) => mean.toFixed(3)).join(', ')}`);

    // The camera ray follows mist more often than it meets it. That leaves the average and cuts grain.
    const sunlit: Partial<Scene> = {
        fog: {density: 0.05, falloff: 0}, map: 'SDF map(vec3 p) { return SDF(p.y, vec3(0.0)); }',
        getMaterial: black.replace('vec3(1.0)', 'vec3(0.0)'), environment: 'vec3 environment(vec3 d) { return vec3(0.0); }',
        lights: [{type: 'sun', direction: [0.3, 1, 0.2], angle: 1, emission: [10000, 10000, 10000]}],
    };
    const [met, followed] = [true, false].map(meet => read(gl, sunlit,
        'out_rgba = vec4(pathTrace(vec3(0, 1, 0), normalize(vec3(0.0, float(view) * 0.4 - 0.7, -1.0))).rgb, 1.0);', {maxDistance: 8, batches: 64, meet}));
    for (const [view, a] of met.entries()) {
        const b = followed[view], allowed = 5 * Math.hypot(a.error, b.error);
        if (Math.abs(a.mean - b.mean) > allowed) failures.push(`Followed mist, view ${view}: ${a.mean} became ${b.mean}, allowed ${allowed}`);
        if (b.variance > 0.5 * a.variance) failures.push(`Followed mist, view ${view}: grain only fell from ${a.variance} to ${b.variance}`);
    }
    lines.push(`following mist leaves ${followed.map((b, view) => (100 * b.variance / met[view].variance).toFixed(0)).join(', ')}% of the grain`);

    // Mist stays out of glass: only 1 of the 4 units behind the front face is air.
    const glass = read(gl, {
        fog: {density: 0.5, falloff: 0, color: [0, 0, 0]},
        map: 'SDF map(vec3 p) { return opUnion(SDF(max(p.z + 1.0, -4.0 - p.z), vec3(1.0)), SDF(p.z + 5.0, vec3(0.0))); }',
        getMaterial: `Material getMaterial(Hit hit) {
            Material m = newMaterial(); m.ior = 1.0;
            m.albedo = vec3(hit.matID.x);
            m.emission = vec3(1.0 - hit.matID.x);
            m.transmission = hit.matID.x;
            m.roughness = 0.0;
            return m;
        }`,
        environment: 'vec3 environment(vec3 d) { return vec3(0.0); }',
    }, 'out_rgba = vec4(pathTrace(vec3(0), vec3(0, 0, -1)).rgb, 1.0);');
    const air = Math.exp(-0.5 * 2);
    for (const {mean, error} of glass) if (Math.abs(mean - air) > 5 * error) failures.push(`Through glass: ${mean} ± ${error}, expected ${air}`);

    // Checking lights from the mist changes the noise, not the average.
    const lights: [string, Light, string, number?, number?][] = [
        ['sphere', {type: 'sphere', position: [0.4, 1.8, -2], radius: 0.4, feather: 0.8, emission: [6, 6, 6]}, '0.0', 0.7],
        ['sphere, one scatter', {type: 'sphere', position: [0.4, 1.8, -2], radius: 0.4, feather: 0.8, emission: [6, 6, 6]}, '0.0', 0.7, 1],
        ['spot', {type: 'spot', position: [0, 2.5, -2], radius: 0.4, lookAt: [0, 1.5, -2], spread: 60, emission: [20, 20, 20]}, '0.0', -0.6],
        ['narrow panel', {type: 'rect', position: [0, 2.5, -2], lookAt: [0, 1.5, -2], width: 1.2, height: 1, spread: 30, emission: [4, 4, 4]}, '0.0'],
        ['narrow tube', {type: 'tube', from: [-0.4, 2.2, -2], to: [0.4, 2.2, -2], radius: 0.1, spread: 40, emission: [20, 20, 20]}, '0.0'],
        ['sun', {type: 'sun', direction: [0.4, 1, 0.3], angle: 28, emission: [12, 12, 12]}, '0.0'],
        ['sun ahead', {type: 'sun', direction: [0.2, 0.5, -1], angle: 28, emission: [12, 12, 12]}, '0.0', 0.8],
        ['sun in the sky', {type: 'sun', direction: [0.4, 1, 0.3], angle: 26}, '12.0 * pow(max(0.0, dot(d, normalize(vec3(0.4, 1.0, 0.3)))), 27.0)', 0.4],
    ];
    for (const [name, light, sky, forward, maxScatters = 64] of lights) {
        const [bounced, checked] = [false, true].map(check => read(gl, {
            fog: {density: 0.15, color: [0.9, 0.9, 0.9], falloff: 0.1, forward, maxScatters}, lights: [light],
            map: 'SDF map(vec3 p) { return opUnion(SDF(p.y, vec3(0.0)), SDF(sdSphere(p - vec3(-0.8, 0.5, -2.2), 0.5), vec3(1.0))); }',
            getMaterial: 'Material getMaterial(Hit hit) { Material m = newMaterial(); m.albedo = vec3(0.6); m.ior = 1.5; m.roughness = sqrt(0.4); return m; }',
            environment: `vec3 environment(vec3 d) { return vec3(${sky}); }`,
        }, 'out_rgba = vec4(pathTrace(vec3(0, 1, 2), normalize(vec3(float(view) * 0.25 - 0.4, float(view % 2u) * 0.35 - 0.25, -1.0))).rgb, 1.0);', {batches: 48, check}));
        let before = 0, after = 0;
        for (const [view, a] of bounced.entries()) {
            const b = checked[view], allowed = 5 * Math.hypot(a.error, b.error) + 1e-4;
            if (!(a.mean > 0.005)) failures.push(`View ${view} got no light from ${name}`);
            if (Math.abs(a.mean - b.mean) > allowed) failures.push(`Mist lit by ${name}, view ${view}: ${a.mean} became ${b.mean}, allowed ${allowed}`);
            before += a.variance;
            after += b.variance;
        }
        if (after > 0.7 * before) failures.push(`Mist lit by ${name} kept ${(100 * after / before).toFixed(0)}% of its noise`);
        lines.push(`${name} noise ${(100 * after / before).toFixed(0)}%`);
    }
    if (failures.length) throw Error([...lines, ...failures].join('\n'));
    return `Fog is exact, keeps white light white and stays out of glass. ${lines.join('; ')}.`;
}
