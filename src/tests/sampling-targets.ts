import type {Light, SamplingTarget} from '../path-marcher.js';
import {makeShaders} from '../ts/shaders';
import {read, summarize} from './lamps';

const panel: SamplingTarget = {type: 'rect', position: [0, 2, 0], lookAt: [0, 0, 0], width: 0.8, height: 0.8};
const targets: SamplingTarget[] = [
    panel,
    {type: 'sphere', position: [1, 2, 3], radius: 0.1},
    {type: 'tube', from: [1, 1, 1], to: [1, 2, 1], radius: 0.2},
];

function rejects(value: unknown, reason: RegExp) {
    try {
        makeShaders({samplingTargets: value as SamplingTarget[]});
    } catch (error) {
        if (reason.test(String(error))) return;
        throw error;
    }
    throw Error('Accepted ' + JSON.stringify(value));
}

export function testSamplingTargets(gl: WebGL2RenderingContext) {
    rejects(panel, /samplingTargets must be an array/);
    rejects([null], /samplingTargets\[0\].type/);
    rejects([{type: 'sun'}], /samplingTargets\[0\].type/);
    rejects([{type: 'spot'}], /samplingTargets\[0\].type/);
    rejects([panel, {...panel, emission: [0, 0, 0]}], /samplingTargets\[1\].emission/);
    rejects([{...panel, visible: false}], /samplingTargets\[0\].visible/);
    rejects([{...panel, width: 0}], /samplingTargets\[0\].width/);
    rejects([{...panel, widh: 1}], /samplingTargets\[0\].widh/);
    if (makeShaders({samplingTargets: []}).pass.draw !== makeShaders().pass.draw) throw Error('An empty list changed the shader');

    // A detected sun comes after the explicit shapes, just as before. Include an off light and a real one.
    const lamps: Light[] = [{...panel, emission: [0, 0, 0]}, {...panel, emission: [1, 2, 3]}];
    const shader = (lights: Light[], samplingTargets?: SamplingTarget[]) =>
        makeShaders({lights, samplingTargets}, {}, {}, '', {}, undefined, [{type: 'sun', direction: [1, 2, 3], angle: 5}]).pass.draw;
    if (shader(lamps, targets) !== shader([...lamps, ...targets])) throw Error('Targets changed the omitted-emission shader');

    // The same matte point under a square patch of bright sky, or in the dark.
    const sample = (samplingTargets: SamplingTarget[], dark = false) => {
        const pixels = read(gl, [], true, 'out_rgba = vec4(pathTrace(vec3(0, 1, 0), vec3(0, -1, 0)).rgb, 1.0);', {
            samplingTargets,
            ...!dark && {environment: 'vec3 environment(vec3 d) { return vec3(max(abs(d.x), abs(d.z)) < 0.2 * d.y ? 10.0 : 0.0); }'},
        }, dark ? 1 : 64);
        if (dark && pixels.some((v, i) => i % 4 !== 3 && v !== 0)) throw Error('A target added light');
        return summarize(pixels, gl.drawingBufferWidth);
    };
    sample(targets, true);
    const plain = sample([]), aimed = sample([panel]);
    for (const [i, a] of plain.entries()) {
        const b = aimed[i];
        if (!(a.mean > 0 && Math.abs(a.mean - b.mean) < 5 * Math.hypot(a.error, b.error)))
            throw Error(`Target changed the mean from ${a.mean} to ${b.mean}`);
        if (!(b.variance < a.variance * 0.5)) throw Error('Aiming at the opening did not halve variance');
    }
    return 'Targets match lights without emission, add no light and cut noise without changing average brightness.';
}
