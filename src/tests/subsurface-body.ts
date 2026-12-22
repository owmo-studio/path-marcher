import {assembleShader} from '../ts/shaders';
import {readMaterialSamples} from './read-material-samples';

type Vec3 = readonly [number, number, number];
const vec3 = (v: Vec3) => `vec3(${v.map(x => x.toFixed(6)).join(', ')})`;

interface Body {
    color?: Vec3;
    albedo?: Vec3;
    radius?: Vec3;
    strength?: number;
    ior?: number;
    transmission?: number;
    /** Field distance, before `scale`. */
    shape?: string;
    scale?: number;
    roulette?: boolean;
    batches?: number;
}

// Mean light from a body lit evenly from every side, over parallel rays that all hit it.
function meanLight(gl: WebGL2RenderingContext, vertex: string, body: Body) {
    const {color = [1, 1, 1], albedo = [0, 0, 0], radius = [0.3, 0.3, 0.3], strength = 1, ior = 1,
        transmission = 0, shape = 'sdSphere(p, 1.0)', scale = 1, roulette = true, batches = 32} = body;
    const fragment = assembleShader(`
        in vec2 vTexcoord;
        layout(location = 0) out vec4 out_rgba;
        #include <random>
        #include <vectors>
        #include <materials>
        Material getMaterial(vec3 id, int steps, float facing, vec3 point, vec3 normal) {
            Material m = newMaterial();
            m.ior = ${ior.toFixed(6)};
            m.roughness = 0.0;
            m.albedo = ${vec3(albedo)};
            m.absorptionCoefficient = 0.0;
            m.transmission = ${transmission.toFixed(6)};
            m.subsurface = ${strength.toFixed(6)};
            m.subsurfaceColor = ${vec3(color)};
            m.subsurfaceRadius = ${vec3(radius)};
            return m;
        }
        vec3 environment(vec3 direction) { return vec3(1.0); }
        #include <pathTrace>
        void main() {
            startSobol(uvec2(gl_FragCoord.xy), uint(uSample));
            vec3 origin = vec3((vTexcoord - 0.5) * 1.2, 4.0) * float(${scale.toFixed(6)});
            out_rgba = pathTrace(origin, vec3(0, 0, -1));
        }`, {
        defines: roulette ? {} : {DISABLE_RUSSIAN_ROULETTE: true},
        modules: {map: `
            float unitShape(vec3 p) { return ${shape}; }
            SDF map(vec3 p) { return SDF(unitShape(p / float(${scale.toFixed(6)})) * float(${scale.toFixed(6)}), vec3(0)); }`},
    });
    const pixels = readMaterialSamples(gl, vertex, fragment, batches);
    const count = pixels.length / 4;
    return [0, 1, 2].map(c => {
        let sum = 0, squares = 0;
        for (let i = c; i < pixels.length; i += 4) {
            if (!(Number.isFinite(pixels[i]) && pixels[i] >= 0)) throw Error(`Invalid light at path ${(i - c) / 4}`);
            sum += pixels[i];
            squares += pixels[i] ** 2;
        }
        const mean = sum / count;
        return {mean, error: Math.sqrt(Math.max(0, squares / count - mean ** 2) / (count - 1))};
    });
}

export function testSubsurfaceBody(gl: WebGL2RenderingContext, vertex: string) {
    const failures: string[] = [], lines: string[] = [];
    const near = (label: string, body: Body, expected: Vec3, tolerance: number) => {
        const light = meanLight(gl, vertex, body);
        if (light.some(({mean, error}, c) => Math.abs(mean - expected[c]) > tolerance + 5 * error)) failures.push(label);
        lines.push(`${label}: ${light.map(v => v.mean.toFixed(4)).join(', ')}, expected ${expected.map(v => v.toFixed(4)).join(', ')} ± ${tolerance}.`);
    };
    const same = (label: string, a: Body, b: Body) => {
        const [first, second] = [meanLight(gl, vertex, a), meanLight(gl, vertex, b)];
        if (first.some((v, c) => Math.abs(v.mean - second[c].mean) > 5 * Math.hypot(v.error, second[c].error) + 0.0005)) failures.push(label);
        lines.push(`${label}: ${first.map(v => v.mean.toFixed(4)).join(', ')} and ${second.map(v => v.mean.toFixed(4)).join(', ')} (SE ${first[0].error.toFixed(4)}).`);
    };
    const wax: Body = {color: [0.85, 0.42, 0.12], radius: [0.16, 0.02, 0.013]};
    const white: Vec3 = [1, 1, 1];

    // A white body gives back the light that enters. The fitted albedo stops just short of one,
    // so denser bodies, whose paths scatter more often, lose slightly more.
    near('white, radius 1', {radius: [1, 1, 1]}, white, 0.005);
    near('white, radius 0.3', {}, white, 0.01);
    near('white, radius 0.05', {radius: [0.05, 0.05, 0.05]}, white, 0.03);
    near('white, half strength', {strength: 0.5, albedo: white}, white, 0.01);
    near('white, IOR 1.5', {ior: 1.5}, white, 0.01);

    // At a radius far below the body's size, light comes back in the color asked for.
    near('short radius color', {color: [0.8, 0.5, 0.2], radius: [0.02, 0.02, 0.02]}, [0.8, 0.5, 0.2], 0.04);
    near('peak-limited color', {color: [1.6, 1, 0.4], radius: [0.02, 0.02, 0.02]}, [1, 0.625, 0.25], 0.05);
    near('absent subsurface', {strength: 0, albedo: [0.8, 0.5, 0.2]}, [0.8, 0.5, 0.2], 0.001);
    same('albedo fallback', {albedo: [0.8, 0.5, 0.2], color: [0, 0, 0]}, {color: [0.8, 0.5, 0.2]});

    // Blended with glass, a white body matches the ordinary diffuse blend.
    const glass: Body = {ior: 1.5, transmission: 0.5, albedo: white};
    same('half glass, against diffuse', glass, {...glass, strength: 0});

    // Only the ratio of radius to size matters.
    same('ten times larger', wax, {...wax, scale: 10, radius: [1.6, 0.2, 0.13]});
    // Random stopping changes the noise, not the mean.
    same('roulette on and off', wax, {...wax, roulette: false});
    // Fields that overestimate or underestimate depth, and a body split into overlapping parts.
    same('field reads 1.8× too deep', wax, {...wax, shape: 'sdSphere(p, 1.0) * (sdSphere(p, 1.0) < 0.0 ? 1.8 : 1.0)'});
    same('field reads half depth', wax, {...wax, shape: 'sdSphere(p, 1.0) * 0.5'});
    same('overlapping parts', wax, {...wax, shape: 'min(sdSphere(p, 1.0), sdSphere(p - vec3(0.2, 0, 0), 0.8))'});

    if (failures.length) throw Error([...lines, 'Failed: ' + failures.join(', ')].join('\n'));
    return lines.join('\n');
}
