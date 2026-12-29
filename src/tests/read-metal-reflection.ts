import {readMaterialSamples} from './read-material-samples';

// Samples the facet model alone, one bounce off the bumps, which has exact references. The light
// that bounces between the bumps is left out here; rough-metal.ts checks it.
export function readMetalReflection(gl: WebGL2RenderingContext, vertex: string, drawShader: string,
    viewX: number, viewZ: number, width: number, anisotropy: number) {
    const oneBounce = drawShader.replace(/s\.metalLoss = [^;]+;/, 's.metalLoss = 0.0;');
    if (oneBounce === drawShader) throw Error('Could not leave out the light lost between bumps');
    const fragment = oneBounce.replace('void main()', 'void originalMain()') + `
        void main() {
            uvec2 pixel = uvec2(vTexcoord * 32.0);
            startSobol(pixel, uint(uSample));
            Ray ray;
            ray.normal = vec3(0.0, 0.0, 1.0);
            Trace trace = newTrace();
            Material mat = newMaterial(); mat.ior = 1.0;
            mat.metallic = 1.0;
            mat.albedo = vec3(1.0);
            mat.roughness = sqrt(${width.toFixed(12)});
            mat.anisotropy = ${anisotropy.toFixed(12)};
            vec3 outgoing;
            vec4 s = BSDF(vec3(${viewX.toFixed(12)}, 0.0, ${viewZ.toFixed(12)}), outgoing, ray, mat, trace);
            out_rgba = vec4(outgoing.x, outgoing.z, s.a, s.r);
        }`;
    return readMaterialSamples(gl, vertex, fragment, 64);
}
