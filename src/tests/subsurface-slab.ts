import {assembleShader} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

type Vec3 = readonly [number, number, number];
const referenceCount = 262144;
const surfaceOffset = 0.0002;
const vec3 = (v: Vec3) => `vec3(${v.map(x => x.toFixed(6)).join(', ')})`;

// One channel at a time, in double precision, with absorption as the only way to end a path.
// Only depth and the direction's z component affect the next boundary of an infinite slab.
function referenceSlab(color: number, radius: number, thickness: number) {
    const linear = 1.139 + 1.17 * color, s = 2 * (1 - color) / (linear + Math.sqrt(linear ** 2 - 0.556 * (1 - color)));
    const albedo = 1 - s ** 2;
    const sigma = 1 / (radius * (1.9 - color + 3.5 * (color - 0.8) ** 2));
    let state = 91357, near = 0, far = 0;
    const uniform = () => {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        return ((state >>> 0) + 0.5) / 4294967296;
    };
    for (let i = 0; i < referenceCount; i++) {
        let depth = surfaceOffset, down = Math.sqrt(uniform());
        for (;;) {
            depth += down * -Math.log(uniform()) / sigma;
            if (depth <= 0) near++;
            if (depth >= thickness) far++;
            if (depth <= 0 || depth >= thickness || uniform() >= albedo) break;
            down = 2 * uniform() - 1;
        }
    }
    return {near: near / referenceCount, far: far / referenceCount};
}

function slabFragment(color: Vec3, radius: Vec3, thickness: number, count = false) {
    const map = `
        int slabQueries = 0;
        SDF map(vec3 p) {
            slabQueries++;
            return SDF(max(p.z, -${thickness.toFixed(6)} - p.z), vec3(0));
        }`;
    return assembleShader(`
        layout(location = 0) out vec4 out_rgba;
        #include <random>
        #include <vectors>
        #include <materials>
        #include <getMaterial>
        vec3 environment(vec3 direction) { return vec3(1.0); }
        #include <pathTrace>
        void main() {
            startSobol(uvec2(gl_FragCoord.xy), uint(uSample));
            Ray ray = newRay();
            ray.normal = vec3(0, 0, 1);
            Trace trace = newTrace();
            Material mat = newMaterial(); mat.ior = 1.0;
            mat.subsurface = 1.0;
            mat.subsurfaceColor = ${vec3(color)};
            mat.subsurfaceRadius = ${vec3(radius)};
            vec3 outgoing;
            vec4 s = BSDF(vec3(0, 0, 1), outgoing, ray, mat, trace);
            float side = s.a > 0.0 ? sign(outgoing.z) : 0.0;
            // A returned path must leave through the face it points away from.
            float face = ray.point.z > 0.0 ? 1.0 : ray.point.z < -${thickness.toFixed(6)} ? -1.0 : 0.0;
            if (side != 0.0 && face != side) side = 9.0;
            out_rgba = ${count ? 'vec4(float(slabQueries), side, 0, 1)' : 'vec4(s.a > 0.0 ? s.rgb / s.a : vec3(0), side)'};
        }`, {modules: {map}});
}

export function testSubsurfaceSlab(gl: WebGL2RenderingContext, vertex: string) {
    const failures: string[] = [], lines: string[] = [];
    const cases: [string, Vec3, Vec3, number][] = [
        ['wax, thick', [0.85, 0.42, 0.12], [0.16, 0.02, 0.013], 1],
        ['wax, thin', [0.85, 0.42, 0.12], [0.16, 0.02, 0.013], 0.1],
        ['equal radii', [0.9, 0.6, 0.3], [0.1, 0.1, 0.1], 0.35],
        ['long radius', [0.9, 0.6, 0.3], [2, 1, 0.5], 0.35],
        ['one absent channel', [0.95, 0.5, 0], [0.1, 0.2, 0.5], 0.35],
    ];
    for (const [label, color, radius, thickness] of cases) {
        const pixels = readMaterialSamples(gl, vertex, slabFragment(color, radius, thickness), 64);
        const count = pixels.length / 4;
        for (let c = 0; c < 3; c++) {
            const reference = referenceSlab(color[c], radius[c], thickness);
            for (const [name, side, expected] of [['near', 1, reference.near], ['far', -1, reference.far]] as const) {
                let sum = 0, squares = 0;
                for (let i = 0; i < pixels.length; i += 4) {
                    const value = pixels[i + c];
                    if (!(Number.isFinite(value) && value >= 0) || pixels[i + 3] === 9) throw Error(`${label}: invalid path ${i / 4}`);
                    if (pixels[i + 3] !== side) continue;
                    sum += value;
                    squares += value * value;
                }
                const mean = sum / count;
                const error = Math.sqrt(Math.max(0, squares / count - mean ** 2) / count + expected * (1 - expected) / referenceCount);
                if (Math.abs(mean - expected) > 5 * error + 0.0005) failures.push(`${label} ${'rgb'[c]} ${name}`);
                lines.push(`${label} ${'rgb'[c]} ${name}: ${mean.toFixed(5)}, reference ${expected.toFixed(5)} (SE ${error.toFixed(5)}).`);
            }
        }
    }
    // A body too thick to see through returns the color that was asked for.
    for (const color of [[0.2, 0.5, 0.7], [0.8, 0.9, 0.95]] as const) {
        const pixels = readMaterialSamples(gl, vertex, slabFragment(color, [0.1, 0.1, 0.1], 100), 128);
        for (let c = 0; c < 3; c++) {
            let sum = 0;
            for (let i = 0; i < pixels.length; i += 4) sum += pixels[i + c];
            const mean = sum / (pixels.length / 4);
            if (Math.abs(mean - color[c]) > 0.01) failures.push(`thick body of color ${color[c]}`);
            lines.push(`A thick body of color ${color[c]} returned ${mean.toFixed(4)}.`);
        }
    }
    // A white body far denser than any visible scattering must stop at its limits, not stall.
    const work = readMaterialSamples(gl, vertex, slabFragment([1, 1, 1], [0, 0, 0], 100, true), 8);
    let most = 0;
    for (let i = 0; i < work.length; i += 4) most = Math.max(most, work[i]);
    // One query places the entry and six find the exit normal.
    if (!(most > 100 && most <= 8192 + 7)) failures.push(`walk budget (${most} queries)`);
    lines.push(`Longest walk in a dense white body used ${most} scene evaluations.`);
    if (failures.length) throw Error([...lines, 'Failed: ' + failures.join(', ')].join('\n'));
    return lines.join('\n');
}
