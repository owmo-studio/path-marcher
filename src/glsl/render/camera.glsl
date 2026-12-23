uniform vec3 uCameraPosition;
uniform vec3 uCameraLookAt;
uniform float uFocalLength;
uniform float uSensorHeight;
uniform float uApertureRadius;
uniform float uFocusDistance;
uniform float uOrthoScale;
uniform float uViewOffset;
uniform float uFilmShift;

void cameraRayProjection(vec2 uv, out vec3 rayOrigin, out vec3 rayDirection) {
    vec3 forward = normalize(uCameraLookAt - uCameraPosition);
    vec3 worldUp = (forward.x == 0.0 && forward.z == 0.0) ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
    vec3 right = normalize(cross(forward, worldUp));
    vec3 up = normalize(cross(right, forward));
    if (uOrthoScale > 0.0) {
        rayOrigin = uCameraPosition + right * uv.x * uOrthoScale + up * uv.y * uOrthoScale;
        rayDirection = normalize(forward);
        return;
    }

    // uv spans one image height vertically. Map it onto the image plane at unit distance.
    vec2 film = uv * (uSensorHeight / uFocalLength);
    mat3 cameraToWorld = mat3(right, up, -forward);
    if (uApertureRadius <= 0.0) {
        // Translate the eye along the image axis. The opposite film shift registers the print plane.
        rayOrigin = uCameraPosition + right * uViewOffset;
        film.x += uFilmShift;
        rayDirection = cameraToWorld * normalize(vec3(film, -1.0));
        return;
    }

    vec3 direction = cameraToWorld * normalize(vec3(film, -1.0));
    vec2 lens = sampleHexagonalLens() * uApertureRadius;
    vec3 apertureOffset = -right * lens.x + up * lens.y;
    rayOrigin = uCameraPosition + apertureOffset;
    // Focus on a plane parallel to the sensor, as a lens does: scale by depth, not ray length.
    vec3 focalPoint = uCameraPosition + direction * (uFocusDistance / dot(direction, forward));
    rayDirection = normalize(focalPoint - rayOrigin);
}
