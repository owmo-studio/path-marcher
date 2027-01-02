// Boolean. Each function returns at its end only. With an early return, the software renderer of Chrome 160 takes
// minutes to compile a scene that joins a few shapes.
SDF opUnion(SDF a, SDF b) {
#ifdef KEEPS_PIECES
    if (a.piece == 0) a.piece = ++pieceCount;
    if (b.piece == 0) b.piece = ++pieceCount;
    // Where both overlap, b takes the place of a. So inside a, the distance is to where a ends or b starts. Shapes that
    // are one piece have no such border, but leaveGlass() sees to that, since comparing material IDs here is slow.
    if (inGlass && a.dist < 0.0) a.dist = max(a.dist, -abs(b.dist));
#endif
    if (a.dist < b.dist) b = a;
    return b;
}

SDF opUnionSmooth(SDF a, SDF b, float k) {
    float h = clamp(0.5 + 0.5 * (b.dist - a.dist) / k, 0.0, 1.0);
    float dist = mix(b.dist, a.dist, h) - k * h * (1.0 - h);
    vec3 mat = mix(b.matID, a.matID, h);
    return SDF(dist, mat);
}

SDF opIntersection(SDF a, SDF b) {
#ifdef KEEPS_PIECES
    // Cutting a shape leaves it the same piece.
    a.piece = b.piece = a.piece != 0 ? a.piece : b.piece;
#endif
    if (a.dist > b.dist) b = a;
    return b;
}

SDF opIntersectionSmooth(SDF a, SDF b, float k) {
    float h = clamp(0.5 - 0.5 * (b.dist - a.dist) / k, 0.0, 1.0);
    float dist = mix(b.dist, a.dist, h) + k * h * (1.0 - h);
    vec3 mat = mix(b.matID, a.matID, h);
    return SDF(dist, mat);
}

SDF opSubtract(SDF a, SDF b) {
    b.dist = -b.dist;
    return opIntersection(a, b);
}

SDF opSubtractSmooth(SDF a, SDF b, float k) {
    b.dist = -b.dist;
    return opIntersectionSmooth(a, b, k);
}
