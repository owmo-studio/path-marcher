/*
Fresnel Reflectance "F"
- Property of determining how much light is reflected (reflect) vs transmitted (refract)
- Dielectrics: diffuse and specular, more specular means less diffuse
- Metals: no diffuse, only specular (F0 is derived from albedo)
- mat.metallic blends the dielectric (0) and metal (1) responses by coverage.
- IOR > used to determine angles
*/

// Unpolarized Fresnel power reflectance at a dielectric interface.
float F_Dielectric(float cosIncident, float iorIncident, float iorTransmitted) {
    if (iorIncident == iorTransmitted) return 0.0;

    float eta = iorIncident / iorTransmitted;
    float sinTransmitted2 = eta * eta * (1.0 - cosIncident) * (1.0 + cosIncident);
    if (sinTransmitted2 >= 1.0) return 1.0;

    float cosTransmitted = sqrt(1.0 - sinTransmitted2);
    float rs = (iorIncident * cosIncident - iorTransmitted * cosTransmitted)
             / (iorIncident * cosIncident + iorTransmitted * cosTransmitted);
    float rp = (iorTransmitted * cosIncident - iorIncident * cosTransmitted)
             / (iorTransmitted * cosIncident + iorIncident * cosTransmitted);
    return 0.5 * (rs * rs + rp * rp);
}

// Schlick's Approximation
float F_Schlick(float cosTheta, float F0) {
    return F0 + (1.0 - F0) * pow(1.0 - CL01(cosTheta), 5.0); //
}

vec3 F_Schlick(float cosTheta, vec3 F0) {
    return F0 + (vec3(1.0) - F0) * pow(1.0 - CL01(cosTheta), 5.0); //
}
