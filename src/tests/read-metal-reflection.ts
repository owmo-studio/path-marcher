import {readMaterialSamples} from './read-material-samples';

export function readMetalReflection(gl: WebGL2RenderingContext, vertex: string, drawShader: string,
    viewX: number, viewZ: number, roughness: number, anisotropy: number) {
    const fragment = drawShader.replace('void main()', 'void originalMain()') + `
        void main() {
            uvec2 pixel = uvec2(vTexcoord * 32.0);
            uint seed = 18727u + uint(uSample) * 1024u + 32u * pixel.y + pixel.x;
            Ray ray;
            ray.normal = vec3(0.0, 0.0, 1.0);
            Trace trace = Trace(false, false, 1.0);
            Material mat = newMaterial();
            mat.metallic = 1.0;
            mat.albedo = vec3(1.0);
            mat.roughness = ${roughness.toFixed(12)};
            mat.anisotropy = ${anisotropy.toFixed(12)};
            vec3 outgoing;
            vec4 s = BSDF(vec3(${viewX.toFixed(12)}, 0.0, ${viewZ.toFixed(12)}), outgoing, ray, mat, trace, seed);
            out_rgba = vec4(outgoing.x, outgoing.z, s.a, s.r);
        }`;
    return readMaterialSamples(gl, vertex, fragment, 64);
}
