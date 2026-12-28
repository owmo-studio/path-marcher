uniform int uSample;      // the first sample of this draw, counted from 1
uniform int uSampleCount; // how many it takes
uniform vec2 uResolution;
uniform sampler2D uTexture;
// Set while the picture is shown, in displayTransform and postShader: the place of the canvas in the whole picture, and its size.
uniform vec2 uRegionCorner;
uniform vec2 uFullSize;