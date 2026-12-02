vec3 displayTransform(vec4 hdr) {
    vec3 radiance = max(hdr.rgb, vec3(0.0));
    return displayLinearToSRGB(radiance / (1.0 + radiance));
}
