uniform vec3 uCameraPosition;
uniform vec3 uCameraLookAt;
uniform float uFocalLength;
uniform float uSensorHeight;
uniform float uApertureRadius;
uniform float uFocusDistance;
uniform float uOrthoScale;
uniform float uViewDistance; // from the camera to the paper or the screen
uniform vec3 uLens; // columns under a lens, left edge of the first lens, and distance between viewpoints a whole lens apart
uniform float uLensViews; // separate views under a lens, or 0 for a viewpoint of its own for every column
uniform vec4 uGrid; // columns and rows of separate views, their proportions, and the angle from the first viewpoint to the last

// Viewpoint of this pixel in a stereo image. Without one, every pixel has the same.
float stereoOffset = 0.0;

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
    stereoOffset = (0.5 - view / strips + next) * uLens.z;
    return (lens + next + across) * uLens.x + uLens.y;
}

// Where a sample lands in its view: from the middle, in heights of the view.
vec2 placeInView(vec2 pixel, vec2 jitter) {
    if (uGrid.x > 0.0) {
        // The first view is in the lower left corner. They go to the right and then up, in even angles around the picture.
        vec2 scale = uGrid.xy / uCanvasResolution, at = pixel * scale, view = floor(at);
        stereoOffset = tan(((view.y * uGrid.x + view.x) / max(uGrid.x * uGrid.y - 1.0, 1.0) - 0.5) * uGrid.w) * uViewDistance;
        return (at - view + jitter * scale - 0.5) * vec2(uGrid.z, 1.0);
    }
    vec2 place = vec2(placeUnderLens(pixel.x, jitter.x), pixel.y + jitter.y);
    return (place - 0.5 * uCanvasResolution) / uCanvasResolution.y;
}

void cameraRayProjection(vec2 uv, out vec3 rayOrigin, out vec3 rayDirection) {
    vec3 forward = normalize(uCameraLookAt - uCameraPosition);
    // Straight up or down, the picture keeps the turn that it has for a camera that tilts there from the front, where z is high:
    // x goes to the right. Looking down, the top of the picture is toward -z, and looking up, toward +z.
    vec3 worldUp = (forward.x == 0.0 && forward.z == 0.0) ? vec3(0.0, 0.0, forward.y) : vec3(0.0, 1.0, 0.0);
    vec3 right = normalize(cross(forward, worldUp));
    vec3 up = normalize(cross(right, forward));
    if (uOrthoScale > 0.0) {
        rayOrigin = uCameraPosition + right * uv.x * uOrthoScale + up * uv.y * uOrthoScale;
        rayDirection = normalize(forward);
        if (stereoOffset != 0.0) {
            // Each view looks from its own angle, with the paper or the screen in place.
            rayOrigin += right * stereoOffset;
            rayDirection = normalize(forward - right * (stereoOffset / uViewDistance));
        }
        return;
    }

    // uv spans one image height vertically. Map it onto the image plane at unit distance.
    vec2 film = uv * (uSensorHeight / uFocalLength);
    // Translate the eye along the image axis. The opposite film shift keeps the paper or the screen in place.
    vec3 eye = uCameraPosition + right * stereoOffset;
    film.x -= stereoOffset / uViewDistance;
    vec3 direction = mat3(right, up, -forward) * normalize(vec3(film, -1.0));
    if (uApertureRadius <= 0.0) {
        rayOrigin = eye;
        rayDirection = direction;
        return;
    }

    vec2 lens = sampleHexagonalLens() * uApertureRadius;
    vec3 apertureOffset = -right * lens.x + up * lens.y;
    rayOrigin = eye + apertureOffset;
    // Focus on a plane parallel to the sensor, as a lens does: scale by depth, not ray length.
    vec3 focalPoint = eye + direction * (uFocusDistance / dot(direction, forward));
    rayDirection = normalize(focalPoint - rayOrigin);
}
