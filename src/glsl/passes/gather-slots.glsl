// One tile of the picture, with the samples that its blocks took in their slots. Other blocks stay as they are.
layout(location = 0) out vec4 out_rgba;

uniform sampler2D uSlots;
uniform sampler2D uTable; // for each block: its first slot, how many it has, its samples so far, and those in each slot
uniform int uSlotsAcross;
uniform ivec2 uFirstBlock;
uniform ivec2 uCorner; // of the tile in uTexture

void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy), block = pixel / BLOCK_SIZE, inside = pixel - block * BLOCK_SIZE;
    ivec4 entry = ivec4(texelFetch(uTable, uFirstBlock + block, 0));
    out_rgba = texelFetch(uTexture, uCorner + pixel, 0);
    if (entry.y == 0) return;
    vec4 sum = vec4(0.0);
    for (int slot = entry.x; slot < entry.x + entry.y; slot++) sum += texelFetch(uSlots, ivec2(slot % uSlotsAcross, slot / uSlotsAcross) * BLOCK_SIZE + inside, 0);
    float added = float(entry.y * entry.w);
    out_rgba += (sum / float(entry.y) - out_rgba) * (added / (float(entry.z) + added));
}
