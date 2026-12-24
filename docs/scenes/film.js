// The display curve every picture in the documentation uses. It rolls bright areas off softly, like film.
export const film = `
vec3 displayTransform(vec4 hdr) {
    vec3 x = max(hdr.rgb, vec3(0.0)) * 0.6;
    x = clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    return mix(12.92 * x, 1.055 * pow(x, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), x));
}`;
