// The display curve every picture in the documentation uses: the ACES film look by Krzysztof Narkowicz, CC0 or MIT.
// https://knarkowicz.wordpress.com/2016/01/06/aces-filmic-tone-mapping-curve/
export const film = `
vec3 displayTransform(vec4 hdr) {
    vec3 x = max(hdr.rgb, vec3(0.0)) * 0.6;
    x = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14);
    x = clamp(x, 0.0, 1.0);
    vec3 bright = 1.055 * pow(x, vec3(1.0 / 2.4)) - 0.055;
    return mix(12.92 * x, bright, step(vec3(0.0031308), x));
}`;
