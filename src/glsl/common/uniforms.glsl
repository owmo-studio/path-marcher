#ifdef DRAWS_BLOCKS
// Blocks of pixels can have different numbers of samples, so each one brings its own.
flat in int blockSample;
#define uSample blockSample
#define vTexcoord (gl_FragCoord.xy / uResolution)
#else
uniform int uSample;      // the first sample of this draw, counted from 1
#endif
uniform int uSampleCount; // how many it takes
uniform vec2 uResolution;
uniform sampler2D uTexture;
// Set while the picture is shown, in displayTransform and postShader: the place of the canvas in the whole picture, and its size.
uniform vec2 uRegionCorner;
uniform vec2 uFullSize;
