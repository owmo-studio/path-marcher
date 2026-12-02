vec3 environment(vec3 direction) {
    vec3 sky = mix(vec3(0.12), vec3(0.35, 0.50, 0.75), 0.5 + 0.5 * direction.y);
    vec3 toSun = normalize(vec3(-0.6, 0.8, 0.75));
    float sun = smoothstep(0.95, 0.98, dot(direction, toSun));
    return sky + vec3(5.0) * sun;
}
