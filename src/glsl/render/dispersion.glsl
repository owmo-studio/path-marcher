#ifdef DISPERSIVE_GLASS
// Glass bends short wavelengths more than long ones. A path picks one wavelength at the first glass
// that spreads colors, and keeps it. Wavelengths are in nanometers.

// How red, green and blue divide up the spectrum: the eye's response (CIE 1931) in linear sRGB, with
// colors outside sRGB clipped. Each channel is fitted with two bands, which puts 97% of it or more in the
// right place, and red also has a small violet end. The shares of a channel add up to 1, so all
// wavelengths together are exactly white.
struct Band { float center, width, share; int channel; };
const Band BANDS[7] = Band[](
    Band(435.2, 8.0, 0.043, 0), Band(435.2, 7.6, 0.303, 2), Band(459.3, 11.8, 0.697, 2), Band(528.1, 14.7, 0.656, 1),
    Band(562.7, 11.8, 0.344, 1), Band(590.6, 10.6, 0.292, 0), Band(616.6, 15.2, 0.665, 0));

// Pick a wavelength as often as the three channels hold it on average. Returns its color, which
// averages to white.
vec3 pickWavelength(vec2 random, out float wavelength) {
    float pick = 3.0 * random.x;
    int band = 0;
    while (band < 6 && pick >= BANDS[band].share) pick -= BANDS[band++].share;
    float within = clamp(random.y, 1e-6, 1.0 - 1e-6);
    wavelength = BANDS[band].center + BANDS[band].width * log(within / (1.0 - within));
    vec3 color = vec3(0.0);
    for (int i = 0; i < 7; i++) {
        float fall = exp(-abs(wavelength - BANDS[i].center) / BANDS[i].width);
        color[BANDS[i].channel] += BANDS[i].share * fall / (BANDS[i].width * (1.0 + fall) * (1.0 + fall));
    }
    return 3.0 * color / (color.r + color.g + color.b);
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
