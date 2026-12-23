import {readMaterialSamples} from './read-material-samples';

// Unpolarized Fresnel reflectance, with IOR expressed as transmitted / incident.
export function fresnelReflectance(cosIncident: number, relativeIor: number) {
    const sinTransmitted2 = (1 - cosIncident ** 2) / relativeIor ** 2;
    if (sinTransmitted2 >= 1) return 1;
    const cosTransmitted = Math.sqrt(1 - sinTransmitted2);
    const rs = (cosIncident - relativeIor * cosTransmitted) / (cosIncident + relativeIor * cosTransmitted);
    const rp = (relativeIor * cosIncident - cosTransmitted) / (relativeIor * cosIncident + cosTransmitted);
    return (rs * rs + rp * rp) / 2;
}

export function readDielectricInterface(gl: WebGL2RenderingContext, vertex: string, drawShader: string,
    radians: number, ior: number, output: string, insideGlass = false) {
    const fragment = drawShader.replace('void main()', 'void originalMain()') + `
        void main() {
            uvec2 pixel = uvec2(vTexcoord * 32.0);
            startSobol(pixel, uint(uSample));
            Ray ray;
            ray.normal = vec3(0.0, 0.0, 1.0);
            Trace trace = newTrace();
            trace.isRefracted = ${insideGlass};
            trace.lastIOR = ${insideGlass ? ior.toFixed(12) : '1.0'};
            Material mat = newMaterial();
            mat.ior = ${ior};
            mat.transmission = 1.0;
            mat.roughness = 0.0;
            vec3 outgoing;
            vec4 s = BSDF(vec3(${Math.sin(radians).toFixed(12)}, 0.0, ${Math.cos(radians).toFixed(12)}), outgoing, ray, mat, trace);
            ${output}
        }`;
    return readMaterialSamples(gl, vertex, fragment, 64);
}
