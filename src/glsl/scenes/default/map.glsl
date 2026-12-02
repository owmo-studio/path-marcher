SDF map(vec3 point) {
    return SDF(sdSphere(point, 1.0), vec3(0.0));
}
