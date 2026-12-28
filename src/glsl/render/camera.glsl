uniform vec3 uCameraPosition;
uniform vec3 uCameraLookAt;
uniform float uFocalLength;
uniform float uSensorHeight;
uniform float uApertureRadius;
uniform float uFocusDistance;
uniform float uOrthoScale;
uniform float uViewOffset;
uniform float uFilmShift;
uniform vec4 uLens; // columns under a lens, left edge of the first lens, distance between viewpoints a whole lens apart, and film shift for each unit of offset
uniform float uLensViews; // separate views under a lens, or 0 for a viewpoint of its own for every column

// Viewpoint of this column of pixels. Without a lens, every column has the same.
float lensOffset = 0.0;

// Under a lens, a column shows one view of everything that the lens covers. The lens turns its columns around: the leftmost is seen
// from the right. Strips rarely end between two columns, so a column shares its samples between the strips that it covers.
float placeUnderLens(float column, float jitter) {
    if (uLens.x <= 0.0) return column + jitter;
    // Where the column starts and ends, counted in strips from the left edge of its lens.
    float edge = column - 0.5 - uLens.y, lens = floor(edge / uLens.x), strips = max(uLensViews, 1.0);
    vec2 covers = (edge - lens * uLens.x + vec2(0, 1)) * strips / uLens.x;
    float at = mix(covers.x, covers.y, jitter + 0.5), strip = floor(at), next = floor(strip / strips);
    vec2 part = vec2(max(strip, covers.x), min(strip + 1.0, covers.y));
    // The jitter is still even within the strip that it picked, so it also picks the place across the lens.
    float across = clamp((at - part.x) / max(part.y - part.x, 1e-6), 0.0, 1.0);
    float view = uLensViews > 0.0 ? strip + 0.5 : 0.5 * (part.x + part.y);
    lensOffset = (0.5 - view / strips + next) * uLens.z;
    return (lens + next + across) * uLens.x + uLens.y;
}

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
        rayOrigin = uCameraPosition + right * (uViewOffset + lensOffset);
        film.x += uFilmShift + lensOffset * uLens.w;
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
