#ifndef VERTEX_SHADER
// For displayTransform and postShader: where this pixel is in the picture, from 0 to 1 across and up. With `region`, that is
// its place in the whole picture.
vec2 imageUV() { return (uCanvasCorner + gl_FragCoord.xy) / uPictureSize; }
#endif
