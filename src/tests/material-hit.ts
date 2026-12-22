import {makeShaders, takesHit} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

const OLD = 'Material getMaterial(vec3 id, int steps, float facingRatio, vec3 point, vec3 normal)';

export function testMaterialHit(gl: WebGL2RenderingContext) {
    const forms: [string, boolean][] = [
        ['Material getMaterial(Hit hit) {', true],
        ['Material  getMaterial( const in Hit h ) {', true],
        [`${OLD} {`, false],
        [`// Material getMaterial(Hit hit)\n${OLD} {`, false],
        [`/* Material getMaterial(Hit hit) */ ${OLD} {`, false],
    ];
    for (const [source, expected] of forms) {
        if (takesHit(source) !== expected) throw Error(`Misread the form of: ${source}`);
    }

    // Rays bounce inside a closed box-like cavity. Record what the material sees at each hit.
    const cavity = {map: 'SDF map(vec3 p) { return SDF(3.0 - length(p), vec3(0)); }', environment: 'vec3 environment(vec3 d) { return vec3(0); }'};
    const record = (surfaceMaterial: string, output: string, extra: object = {}) => {
        const {vert: {quad}, pass: {draw}} = makeShaders({...cavity, ...extra, surfaceMaterial}, {maxSurfaceHits: 4});
        return readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
            void main() {
                startSobol(uvec2(gl_FragCoord.xy), 0u);
                vec4 path = pathTrace(vec3(0.1, 0.2, 0.3), normalize(vec3(vTexcoord - 0.5, -0.4)));
                out_rgba = ${output};
            }`);
    };
    const body = 'Material m = newMaterial(ID); m.albedo = 0.5 + 0.4 * normal; m.emission = vec3(0.1) * facingRatio + 0.01 * point; m.metallic = 0.3; return m; }';
    const older = record(`${OLD} { ${body.replace('ID', 'id')}`, 'path');
    const newer = record(`Material getMaterial(Hit hit) { vec3 normal = hit.normal, point = hit.point; float facingRatio = hit.facingTotal; ${body.replace('ID', 'hit.matID')}`, 'path');
    for (let i = 0; i < older.length; i++) {
        if (Math.abs(older[i] - newer[i]) > 1e-5 * Math.max(1, Math.abs(older[i]))) throw Error(`The two forms disagree: ${older[i]} and ${newer[i]}`);
    }

    // Per-hit values: facing stands alone, facingTotal adds up, bounce counts and steps include the current ray.
    const watch = `vec4 seen[3]; float worst = 0.0; Material getMaterial(Hit hit) {
        if (hit.bounce < 3) seen[hit.bounce] = vec4(hit.facing, hit.facingTotal, float(hit.bounce), float(hit.steps));
        worst = max(worst, abs(hit.facing - dot(-hit.rayDirection, hit.normal)));
        Material m = newMaterial(hit.matID); m.albedo = vec3(1.0); return m;
    }`;
    const hits = [0, 1, 2].map(n => record(watch, `seen[${n}]`));
    const consistency = record(watch, 'vec4(worst)');
    for (let i = 0; i < hits[0].length; i += 4) {
        let total = 0, steps = 0;
        for (let n = 0; n < 3; n++) {
            const [facing, facingTotal, bounce, marched] = hits[n].subarray(i, i + 4);
            total += facing;
            if (!(facing > 0 && facing <= 1)) throw Error(`Hit ${n}: facing ${facing} is outside 0 to 1`);
            if (Math.abs(facingTotal - total) > 1e-5 || bounce !== n || !(marched > steps)) throw Error(`Hit ${n}: total ${facingTotal} (expected ${total}), bounce ${bounce}, steps ${marched} after ${steps}`);
            steps = marched;
        }
        if (consistency[i] > 1e-5) throw Error('facing does not match rayDirection and normal');
    }

    // A ray through a glass ball enters from outside, then arrives at the far side from inside.
    const glass = record(`float entered = -1.0, left = -1.0; Material getMaterial(Hit hit) {
        if (hit.bounce == 0) entered = float(hit.inside);
        if (hit.bounce == 1) left = float(hit.inside);
        Material m = newMaterial(hit.matID); m.transmission = 1.0; return m;
    }`, 'vec4(entered, left, 0, 0)', {map: 'SDF map(vec3 p) { return SDF(sdSphere(p + vec3(0, 0, 3), 1.9), vec3(0)); }'});
    let through = 0;
    for (let i = 0; i < glass.length; i += 4) {
        if (glass[i] === 1) throw Error('The first hit was reported as inside');
        if (glass[i + 1] === 0) throw Error('The far side of the glass was not reported as inside');
        if (glass[i + 1] === 1) through++;
    }
    if (!through) throw Error('No ray passed through the glass ball');
    return `Both getMaterial forms agree; facing, bounce, steps and inside are right over three bounces (${through} rays through glass).`;
}

// Step across n.z = 0, where the automatic direction jumps.
export function testMaterialTangent(gl: WebGL2RenderingContext) {
    const {vert: {quad}, pass: {draw}} = makeShaders();
    const read = (tangent: string) => readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
        vec3 direction(float side, vec3 authored, out float error) {
            // Both flanks of an upright body, leaning up to 31° toward the tangent.
            vec3 n = normalize(vec3(vTexcoord.x < 0.5 ? -1.0 : 1.0, 1.2 * vTexcoord.y - 0.6, side * 1e-4)), t, b;
            materialBasis(n, authored, t, b);
            error = max(max(abs(dot(t, n)), abs(dot(b, n))), max(abs(dot(t, b)), length(cross(n, t) - b)));
            return t;
        }
        void main() {
            float e0, e1;
            vec3 front = direction(1.0, ${tangent}, e0), back = direction(-1.0, ${tangent}, e1);
            out_rgba = vec4(degrees(atan(length(cross(front, back)), abs(dot(front, back)))), max(e0, e1), front.y, 0.0);
        }`);
    const jump = (pixels: Float32Array) => pixels.filter((_, i) => i % 4 === 0).reduce((a, b) => Math.max(a, b));
    const automatic = read('vec3(0.0)'), authored = read('vec3(0, 7, 0)');
    if (jump(authored) > 0.1) throw Error(`An authored tangent still jumps by ${jump(authored)}°`);
    for (let i = 0; i < authored.length; i += 4) {
        if (authored[i + 1] > 1e-3 || automatic[i + 1] > 1e-3) throw Error('The basis is not orthonormal');
        if (!(authored[i + 2] > 0.5)) throw Error('The authored tangent was not followed');
    }
    // Straight along the normal there is no direction to follow, so the automatic one takes over.
    const degenerate = readMaterialSamples(gl, quad, draw.replace('void main()', 'void originalMain()') + `
        void main() { vec3 t, b; materialBasis(vec3(0, 1, 0), vec3(0, 1, 0), t, b); out_rgba = vec4(t, length(b)); }`);
    if (!degenerate.every(Number.isFinite) || Math.abs(Math.hypot(degenerate[0], degenerate[1], degenerate[2]) - 1) > 1e-5) throw Error('A tangent along the normal broke the basis');
    return `An authored tangent crosses n.z = 0 smoothly (${jump(authored).toFixed(2)}°, automatic up to ${jump(automatic).toFixed(0)}°).`;
}
