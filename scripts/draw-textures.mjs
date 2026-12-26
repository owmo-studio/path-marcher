// Draw the pictures that the Textures page puts on things: layered fans that tile, in color and as a height map.
//
//   node scripts/draw-textures.mjs
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {crc32, deflateSync} from 'node:zlib';

const out = fileURLToPath(new URL('../docs/assets/textures/', import.meta.url));
const SIZE = 1024, COLUMNS = 4, R = 0.5 / COLUMNS, ROWS = 2 / R, TINY = 4;
const CREAM = [236, 224, 200], COLORS = [[31, 52, 84], [30, 104, 104], [193, 84, 42], [222, 158, 56], [24, 52, 40], [120, 160, 150]];

/** A repeatable random number from 0 to 1. */
const random = (a, b, c) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };
const wrap = (a, n) => ((a % n) + n) % n;
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

/** The front fan at a place: how far out from its center, from 0 to 1, and its number. Lower rows lie in front. */
function fan(x, y) {
    for (let row = Math.floor((y - R) / (R / 2)); ; row++) {
        const cy = row * R / 2, shift = wrap(row, 2) * R, column = Math.round((x - shift) / (2 * R));
        const reach = Math.hypot(x - shift - column * 2 * R, y - cy) / R;
        if (reach < 1) return {reach, column: wrap(column, COLUMNS), row: wrap(row, ROWS)};
    }
}

function color(x, y) {
    const {reach, column, row} = fan(x, y);
    const main = COLORS[Math.floor(random(column, row, 1) * COLORS.length)], other = COLORS[Math.floor(random(column, row, 2) * COLORS.length)];
    if (reach > 0.94) return CREAM;
    if (reach > 0.72) return main;
    if (reach > 0.67) return CREAM;
    if (reach > 0.46) return random(column, row, 3) < 0.5 ? main : other;
    if (reach > 0.41) return CREAM;
    return reach > 0.18 ? other : CREAM;
}

/** Each fan rises toward its rim, with a groove at every ring. */
function height(x, y) {
    const {reach} = fan(x, y);
    const groove = (at, width) => 1 - smooth(0, width, Math.abs(reach - at));
    return 0.3 + 0.5 * smooth(0, 1, reach) - 0.22 * groove(0.695, 0.07) - 0.2 * groove(0.435, 0.07) - 0.3 * smooth(0.93, 1, reach);
}

function png(name, channels, pixels) {
    const chunk = (type, data) => {
        const body = Buffer.concat([Buffer.from(type), data]), size = Buffer.alloc(4), sum = Buffer.alloc(4);
        size.writeUInt32BE(data.length);
        sum.writeUInt32BE(crc32(body));
        return Buffer.concat([size, body, sum]);
    };
    const header = Buffer.alloc(13), rows = Buffer.alloc(SIZE * (SIZE * channels + 1));
    header.writeUInt32BE(SIZE, 0);
    header.writeUInt32BE(SIZE, 4);
    header.set([8, channels === 1 ? 0 : 2, 0, 0, 0], 8);
    // Each row starts with a filter type. Type 1 stores how much each pixel differs from the last, which packs smaller.
    for (let y = 0; y < SIZE; y++) {
        const row = y * (SIZE * channels + 1);
        rows[row] = 1;
        for (let i = 0; i < SIZE * channels; i++) rows[row + 1 + i] = pixels[y * SIZE * channels + i] - (i < channels ? 0 : pixels[y * SIZE * channels + i - channels]);
    }
    fs.mkdirSync(out, {recursive: true});
    fs.writeFileSync(out + name, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows, {level: 9})), chunk('IEND', Buffer.alloc(0))]));
}

const fans = new Uint8Array(SIZE * SIZE * 3), relief = new Uint8Array(SIZE * SIZE);
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const sum = [0, 0, 0];
    let high = 0;
    for (let j = 0; j < TINY; j++) for (let i = 0; i < TINY; i++) {
        const u = (x + (i + 0.5) / TINY) / SIZE, v = 1 - (y + (j + 0.5) / TINY) / SIZE;
        color(u, v).forEach((c, k) => { sum[k] += c; });
        high += height(u, v);
    }
    sum.forEach((c, k) => { fans[3 * (y * SIZE + x) + k] = Math.round(c / TINY ** 2); });
    relief[y * SIZE + x] = Math.round(255 * high / TINY ** 2);
}
png('fans.png', 3, fans);
png('fans-height.png', 1, relief);
