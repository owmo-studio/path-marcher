import type {Scene} from '../ts/scene';
import {makeShaders} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

const SPHERE = 'SDF map(vec3 p) { return SDF(length(p) - 1.0, vec3(0)); }';
const EXACT = 'vec3 surfaceNormal(vec3 p) { return p; }';
const TOUCHING_BOXES = `SDF map(vec3 p) {
    return SDF(min(sdBox(p - vec3(0, 1, 0), vec3(1)), sdBox(p + vec3(0, 1, 0), vec3(1))), vec3(0));
}`;

function draw(gl: WebGL2RenderingContext, scene: Partial<Scene>, main: string, batches = 1) {
    const {vert, pass} = makeShaders(scene);
    return readMaterialSamples(gl, vert.quad, pass.draw.replace('void main()', 'void originalMain()') + main, batches);
}

// Normals where rays land on the unit sphere. The left half starts outside and the right half inside.
const sphereNormals = (gl: WebGL2RenderingContext, surfaceNormal?: string, map = SPHERE) => draw(gl, {map, surfaceNormal}, `
    void main() {
        bool inside = vTexcoord.x > 0.5;
        vec3 origin = inside ? vec3(0.1, 0.2, 0.3) : vec3(vec2(fract(vTexcoord.x * 2.0), vTexcoord.y) * 1.2 - 0.6, 2.0);
        vec3 direction = inside ? normalize(vec3(vTexcoord - vec2(0.75, 0.5), 0.2)) : vec3(0, 0, -1);
        Ray ray = rayMarch(origin, direction);
        out_rgba = vec4(ray.normal, float(ray.hit));
    }`);

// Normals at the seam between two touching boxes, where the measured slope vanishes.
const seamNormals = (gl: WebGL2RenderingContext, surfaceNormal?: string) => draw(gl, {map: TOUCHING_BOXES, surfaceNormal}, `
    void main() {
        vec3 direction = vec3(0.0, vTexcoord.x < 0.5 ? -1.0 : 1.0, 0.0);
        out_rgba = vec4(calcNormal(vec3(0), direction, -1.0), 1.0);
    }`);

/** The largest difference between two images, over every channel. */
function difference(a: Float32Array, b: Float32Array) {
    let most = 0;
    for (let i = 0; i < a.length; i++) {
        if (!Number.isFinite(a[i]) || !Number.isFinite(b[i])) return Infinity;
        most = Math.max(most, Math.abs(a[i] - b[i]));
    }
    return most;
}

// Average light from a sphere under a sky that changes with direction, so a wrong bounce shows.
function sphereLight(gl: WebGL2RenderingContext, settings: string, surfaceNormal?: string) {
    const pixels = draw(gl, {
        map: SPHERE, surfaceNormal,
        getMaterial: `Material getMaterial(Hit hit) {
            Material mat = newMaterial(); mat.ior = 1.0;
            ${settings}
            return mat;
        }`,
        environment: 'vec3 environment(vec3 d) { return 0.5 + 0.5 * d; }',
    }, `
        void main() {
            startSobol(uvec2(gl_FragCoord.xy), uint(uSample));
            out_rgba = pathTrace(vec3(vTexcoord * 1.8 - 0.9, 3.0), vec3(0, 0, -1));
        }`, 64);
    return [0, 1, 2].map(c => {
        let sum = 0;
        for (let i = c; i < pixels.length; i += 4) sum += pixels[i];
        return sum / (pixels.length / 4);
    });
}

export function testSurfaceNormal(gl: WebGL2RenderingContext) {
    const lines: string[] = [];
    const near = (label: string, a: Float32Array, b: Float32Array, tolerance: number) => {
        const most = difference(a, b);
        if (!(most <= tolerance)) throw Error(`${label}: normals differ by ${most}, allowed ${tolerance}`);
        lines.push(`${label}: within ${most.toExponential(1)}.`);
    };
    const builtIn = sphereNormals(gl), builtInSeam = seamNormals(gl);
    near('exact answer', sphereNormals(gl, EXACT), builtIn, 0.002);
    near('built-in distance', sphereNormals(gl, 'vec3 surfaceNormal(vec3 p) { return measureNormal(p, EPSILON); }'), builtIn, 1e-6);

    // Length doesn't matter, even where squaring it would overflow or vanish.
    const exact = sphereNormals(gl, EXACT);
    for (const scale of ['1e30', '1e-30']) near(`length ${scale}`, sphereNormals(gl, `vec3 surfaceNormal(vec3 p) { return p * ${scale}; }`), exact, 1e-6);

    // A tilted angle that still faces the right way is used as it is, from outside and inside.
    const tilted = sphereNormals(gl, 'vec3 surfaceNormal(vec3 p) { return normalize(p) + vec3(0.1, 0, 0); }');
    const expected = exact.map((_, i) => {
        const [x, y, z] = exact.subarray(i - i % 4, i - i % 4 + 3), length = Math.hypot(x + 0.1, y, z);
        return [(x + 0.1) / length, y / length, z / length, 1][i % 4];
    });
    near('tilted angle', tilted, expected, 1e-4);

    // Answers that can't be used fall back to the measurement, where boxes touch as well. A uniform keeps
    // the compiler from working out the invalid numbers in advance.
    const unusable = {
        zero: 'vec3(0.0)',
        'not a number': 'vec3(uintBitsToFloat(0x7fc00000u + uint(uSample)))',
        infinite: 'vec3(uintBitsToFloat(0x7f800000u + uint(uSample)), 0.0, 0.0)',
    };
    for (const [label, value] of Object.entries(unusable)) {
        const surfaceNormal = `vec3 surfaceNormal(vec3 p) { return ${value}; }`;
        near(label, sphereNormals(gl, surfaceNormal), builtIn, 0);
        near(`${label}, touching boxes`, seamNormals(gl, surfaceNormal), builtInSeam, 0);
    }
    near('reversed', sphereNormals(gl, 'vec3 surfaceNormal(vec3 p) { return -p; }'), builtIn, 0);
    near('measured flat, touching boxes', seamNormals(gl, 'vec3 surfaceNormal(vec3 p) { return measureNormal(p, 0.01); }'), builtInSeam, 0);

    // Cell boundaries keep the angle that nextCellWall returns.
    const cut = draw(gl, {
        map: 'SDF map(vec3 p) { return SDF(p.x < 0.0 ? 1.0 : -1.0, vec3(0)); }',
        nextCellWall: 'vec4 nextCellWall(vec3 p, vec3 d) { float t = -p.x / d.x; return vec4(1, 0, 0, t > 0.0 ? t : 1e6); }',
        surfaceNormal: 'vec3 surfaceNormal(vec3 p) { return vec3(-1, 1, 0); }',
    }, `
        void main() {
            Ray ray = rayMarch(vec3(-0.5, 0, 0), vec3(1, 0, 0));
            out_rgba = vec4(ray.normal, float(ray.hit));
        }`);
    near('cut face', cut, cut.map((_, i) => [-1, 0, 0, 1][i % 4]), 1e-6);

    // Whole paths, including inside glass and out of wax.
    const materials = {
        matte: 'mat.albedo = vec3(0.8); mat.roughness = 1.0;',
        'clear glass': 'mat.albedo = vec3(1.0); mat.roughness = 0.0; mat.transmission = 1.0; mat.ior = 1.5;',
        'rough glass': 'mat.albedo = vec3(1.0); mat.roughness = 0.5; mat.transmission = 1.0; mat.ior = 1.5;',
        wax: 'mat.subsurface = 1.0; mat.subsurfaceColor = vec3(0.8, 0.5, 0.3); mat.subsurfaceRadius = vec3(0.2);',
    };
    for (const [label, settings] of Object.entries(materials)) {
        const measured = sphereLight(gl, settings), supplied = sphereLight(gl, settings, EXACT);
        const most = Math.max(...measured.map((v, c) => Math.abs(v - supplied[c])));
        if (!(most <= 0.002)) throw Error(`${label}: average light ${supplied}, expected ${measured}`);
        lines.push(`${label}: average light within ${most.toExponential(1)}.`);
    }
    return lines.join('\n');
}
