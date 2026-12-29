uniform int uSample; // how many samples the running averages have with the current one
uniform vec2 uResolution;
uniform sampler2D uTexture;
// Set while the picture is shown: the place of the canvas in the whole picture, and the size of that.
uniform vec2 uCanvasCorner;
uniform vec2 uPictureSize;