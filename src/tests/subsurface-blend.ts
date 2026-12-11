import {assembleShader} from '../ts/shaders';
import {fresnelReflectance} from './dielectric-interface';
import {readMaterialSamples} from './read-material-samples';

const slabDepth = 0.35;

function slabFragment(strength: number, {albedo = 'vec3(1)', tint = 'vec3(1)', ior = 1, incidence = 0, travelLimit = 1} = {}) {
    const map = `SDF map(vec3 p) { return SDF(max(p.z, -${slabDepth} - p.z), vec3(0)); }`;
    return assembleShader(`
        layout(location = 0) out vec4 out_rgba;
        #include <random>
        #include <vectors>
        #include <materials>
        Material getMaterial(vec3 id, int steps, float facing, vec3 point, vec3 normal) {
            Material m = newMaterial();
            m.ior = ${ior.toFixed(6)};
            m.roughness = 0.0;
            m.albedo = ${albedo};
            m.subsurface = ${strength.toFixed(1)};
            m.subsurfaceColor = ${tint};
            m.subsurfaceThickness = ${travelLimit.toFixed(6)};
            m.scatterCoefficient = 0.0;
            m.absorptionCoefficient = 0.0;
            return m;
        }
        // Both sides emit unit radiance. Record which side the path reaches.
        float exitSide = 0.0;
        vec3 environment(vec3 direction) {
            exitSide = sign(direction.z);
            return vec3(1.0);
        }
        #include <pathTrace>
        void main() {
            uvec2 pixel = uvec2(gl_FragCoord.xy);
            startSobol(pixel, uint(uSample));
            vec3 direction = vec3(${Math.sin(incidence).toFixed(12)}, 0, -${Math.cos(incidence).toFixed(12)});
            vec3 light = pathTrace(vec3(0, 0, 0.5), direction).rgb;
            out_rgba = vec4(light, exitSide);
        }`, {modules: {map}});
}

export function testSubsurfaceBlend(gl: WebGL2RenderingContext, vertex: string) {
    const reports: string[] = [], failures: string[] = [];
    for (const [label, degrees, ior, strength] of [
        ['0° off', 0, 1, 0], ['0° half', 0, 1, 0.5], ['0° full', 0, 1, 1],
        ['60° half', 60, 1.5, 0.5], ['60° full', 60, 1.5, 1], ['75° full', 75, 1.5, 1],
    ] as const) {
        const incidence = degrees * Math.PI / 180;
        const travelLimit = 4;
        const fragment = slabFragment(strength, {ior, incidence, travelLimit});
        const pixels = readMaterialSamples(gl, vertex, fragment, ior === 1 ? 8 : 32);
        const count = pixels.length / 4;
        let total = 0, totalSquares = 0, far = 0, farSquares = 0;
        let absorbed = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            const light = pixels[i], side = pixels[i + 3];
            if (!(Number.isFinite(light) && light >= 0 && light === pixels[i + 1] && light === pixels[i + 2])) {
                throw Error(`Invalid white slab light at ${label}, path ${i / 4}`);
            }
            // A near-tangent diffuse exit can exhaust the march beside this infinite slab and
            // end as absorbed. Allow those rare zero-weight paths and count them below.
            if (ior === 1 && light === 0 && side === 0) {
                absorbed++;
            } else if (ior === 1 && Math.abs(light - 1) > 1e-5) {
                throw Error(`Expected unit weight at matched IOR, path ${i / 4}`);
            }
            if (Math.abs(side) !== 1 && !(side === 0 && light === 0)) throw Error(`Invalid exit at ${label}, path ${i / 4}`);
            total += light;
            totalSquares += light * light;
            if (side < 0) {
                far += light;
                farSquares += light * light;
            }
        }
        if (absorbed > count * 1e-3) failures.push(`${label} absorbed ${absorbed}/${count} exhausted marches`);
        // A smooth parallel slab has the same Fresnel reflectance in both directions.
        // Odd crossings reach the far face. Light left inside at the travel limit is lost.
        const reflectance = fresnelReflectance(Math.cos(incidence), ior);
        const cosInside = Math.sqrt(1 - (Math.sin(incidence) / ior) ** 2);
        const crossings = Math.floor(travelLimit * cosInside / slabDepth);
        let inside = strength * (1 - reflectance), expectedFar = 0;
        for (let crossing = 1; crossing <= crossings; crossing++) {
            if (crossing % 2 === 1) expectedFar += inside * (1 - reflectance);
            inside *= reflectance;
        }
        for (const [metric, sum, squares, expected] of [
            ['total', total, totalSquares, 1 - inside], ['far', far, farSquares, expectedFar],
        ] as const) {
            const mean = sum / count;
            const se = Math.sqrt(Math.max(0, squares / count - mean ** 2) / (count - 1));
            if (Math.abs(mean - expected) > 5 * se + 1e-5) failures.push(`${label} ${metric}`);
            reports.push(`${label} white slab ${metric}: ${mean.toFixed(6)}, reference ${expected.toFixed(6)} (SE ${se.toFixed(6)}, ${count} paths).`);
        }
    }
    for (const [label, albedo, tint, expected] of [
        ['explicit tint', 'vec3(0)', 'vec3(2, 0.5, -0.5)', [1, 0.25, 0]],
        ['white wax tint', 'vec3(0)', 'vec3(1)', [1, 1, 1]],
        ['albedo fallback', 'vec3(0.8, 0.5, 0.2)', 'vec3(0)', [0.8, 0.5, 0.2]],
    ] as const) {
        const pixels = readMaterialSamples(gl, vertex, slabFragment(1, {albedo, tint}));
        let maxError = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            for (let c = 0; c < 3; c++) maxError = Math.max(maxError, Math.abs(pixels[i + c] - expected[c]));
            if (pixels[i + 3] !== -1) maxError = Infinity;
        }
        if (!(maxError < 1e-5)) failures.push(label);
        reports.push(`Subsurface ${label}: expected RGB (${expected.join(', ')}), maximum error ${maxError.toExponential(2)}.`);
    }
    if (failures.length) throw Error([...reports, 'Failed: ' + failures.join(', ')].join('\n'));
    return reports.join('\n');
}
