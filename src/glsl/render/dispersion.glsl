#ifdef DISPERSIVE_GLASS
// Glass bends short wavelengths more than long ones. A path picks one wavelength at the first glass
// that spreads colors, and keeps it. Wavelengths are in nanometers.

// How red, green and blue divide up the spectrum: the eye's response (CIE 1931) in linear sRGB, with
// colors outside sRGB clipped, fitted with one band each. Red also has a small violet end. Every channel
// adds up to 1, so all wavelengths together are exactly white.
const vec4 BAND_CENTER = vec4(609.2, 540.7, 451.8, 435.0); // red, green, blue, violet end of red
const vec4 BAND_WIDTH = vec4(14.2, 15.4, 11.7, 6.9);
const float VIOLET_SHARE = 0.046;

vec3 colorBands(float wavelength) {
    vec4 fall = exp(-abs(wavelength - BAND_CENTER) / BAND_WIDTH);
    vec4 bands = fall / (BAND_WIDTH * (1.0 + fall) * (1.0 + fall));
    return vec3(mix(bands.r, bands.a, VIOLET_SHARE), bands.g, bands.b);
}

// Pick a wavelength as often as the three channels hold it on average. Returns its color, which
// averages to white.
vec3 pickWavelength(vec2 random, out float wavelength) {
    float channel = 3.0 * random.x;
    int band = channel < VIOLET_SHARE ? 3 : min(int(channel), 2);
    float within = clamp(random.y, 1e-6, 1.0 - 1e-6);
    wavelength = BAND_CENTER[band] + BAND_WIDTH[band] * log(within / (1.0 - within));
    vec3 bands = colorBands(wavelength);
    return 3.0 * bands / (bands.r + bands.g + bands.b);
}

// Index of refraction at one wavelength, from Cauchy's equation. `ior` is the value for yellow light
// (587.6 nm). `dispersion` is 20 divided by the Abbe number, which compares blue and red (486.1 and
// 656.3 nm) with yellow.
float iorAt(in Material mat, float wavelength) {
    const float YELLOW = 1.0 / (0.5876 * 0.5876), BLUE = 1.0 / (0.4861 * 0.4861), RED = 1.0 / (0.6563 * 0.6563);
    float micrometers = clamp(wavelength, 380.0, 750.0) * 1e-3;
    float spread = (mat.ior - 1.0) * max(mat.dispersion, 0.0) / 20.0;
    return mat.ior + spread * (1.0 / (micrometers * micrometers) - YELLOW) / (BLUE - RED);
}
#endif
