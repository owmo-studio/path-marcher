// Clean images: clear glass under a small sun, with and without the bright dots.
import {dial, float} from './tools.js';

const terrace = code => ({
    map: `
SDF map(vec3 p) {
    SDF scene = opUnion(SDF(p.y, vec3(0.0)), SDF(p.z + 3.2, vec3(1.0)));
    scene = opUnion(scene, SDF(sdSphere(p - vec3(-0.75, 0.96, -0.2), 0.95), vec3(2.0)));
    return opUnion(scene, SDF(sdSphere(p - vec3(1.15, 0.61, 0.5), 0.6), vec3(2.0)));
}`,
    surfaceMaterial: code,
    environment: `vec3 environment(vec3 direction) { return vec3(0.42, 0.5, 0.62) * (0.5 + 0.5 * max(direction.y, 0.0)); }`,
    lights: [{type: 'sun', direction: [-0.8, 0.72, 0.16], angle: 2, radiance: [3600, 3200, 2600]}],
    camera: {position: [0, 2.3, 6.4], lookAt: [0.1, 0.62, 0.1], focalLength: 48, sensorHeight: 24, fStop: 0},
});

export const clean = {
    'clean-dots': dial({
        setting: 'roughness after a matte landing', values: [0, 0.7], start: 1, alt: 'Two clear glass balls in the sun at 1,024 samples, with',
        code: v => `bool spread = false;

Material getMaterial(Hit hit) {
    if (hit.bounce == 0) spread = false;
    Material mat = newMaterial(hit.matID);
    if (hit.matID.x > 1.5) {
        mat.transmission = 1.0;
        mat.ior = 1.5;
        mat.albedo = vec3(1.0);
        mat.roughness = spread ? ${float(v)} : 0.0;
    } else {
        mat.roughness = 0.9;
        mat.albedo = mix(vec3(0.42, 0.36, 0.32),
            vec3(0.2, 0.36, 0.38), hit.matID.x);
        spread = true;
    }
    return mat;
}`,
        scene: terrace,
    }),
};
// Their dots are the point, so both get the same samples.
clean['clean-dots'].images.forEach(image => { image.samples = 1024; image.exact = true; });
