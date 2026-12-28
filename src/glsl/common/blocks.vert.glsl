// One point for each block of pixels that still takes samples. A point covers its square exactly once, where two
// triangles would shade the pixels along their shared edge twice.
in vec4 aBlock; // center in the tile in pixels, then the samples that the block had before this round

uniform int uRoundSamples; // samples that this round has taken before this draw

flat out int blockSample;

void main() {
    gl_Position = vec4(aBlock.xy / uResolution * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = float(BLOCK_SIZE);
    blockSample = int(aBlock.z) + uRoundSamples + 1;
}
