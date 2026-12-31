vec3 displayLinearToSRGB(vec3 rgb) {
    rgb = clamp(rgb, 0., 1.);
    return mix(pow(rgb, vec3(1. / 2.4)) * 1.055 - .055, rgb * 12.92, lessThan(rgb, vec3(0.0031308)));
}

#include <displayTransform>

// Measure noise in the same colors that reach the canvas. The fourth channel is facing, not light.
uniform float uExposureScale;

vec3 displayWithExposure(vec4 hdr) {
    hdr.rgb *= uExposureScale;
    return displayTransform(hdr);
}
