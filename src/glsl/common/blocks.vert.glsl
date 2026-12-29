// One point for each slot that takes samples. A point covers its square exactly once, where two triangles would shade
// the pixels along their shared edge twice.
in vec4 aBlock; // number of the slot, column and row of its block on the canvas, and the samples before the slot's first

uniform bool uWholeTile; // Whether to draw a tile in place of slots. aBlock then has a corner of a triangle, and the tile's place on the canvas.

uniform int uSlotsAcross;

flat out vec2 blockShift; // from a place in the slots to the pixel of the whole picture
flat out int blockSamples;

void main() {
    if (uWholeTile) {
        gl_Position = vec4(aBlock.xy, 0.0, 1.0);
        blockShift = uCanvasCorner + aBlock.zw;
        blockSamples = 0;
        return;
    }
    int slot = int(aBlock.x);
    vec2 corner = vec2(slot % uSlotsAcross, slot / uSlotsAcross);
    float across = float(uSlotsAcross);
    gl_Position = vec4((corner + 0.5) / across * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = float(BLOCK_SIZE);
    blockShift = uCanvasCorner + (aBlock.yz - corner) * float(BLOCK_SIZE);
    blockSamples = int(aBlock.w);
}
