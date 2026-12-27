// Put the parts of one finished-quality picture together and look for faults in it. Needs no GPU:
//   node stress/combine.mjs <where to save> <folder of part 1> <folder of part 2> …
// Each folder holds the light.bin and results.json that stress/picture.html saved. Give an even number of parts.
// Writes <name>.png and <name>.json.
import fs from 'node:fs';
import path from 'node:path';
import {deflateSync} from 'node:zlib';

const [out, ...folders] = process.argv.slice(2), TILE = 512;
const parts = folders.map(folder => {
    const data = fs.readFileSync(path.join(folder, 'light.bin'));
    return {...JSON.parse(fs.readFileSync(path.join(folder, 'results.json'), 'utf8')), light: new Uint16Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length))};
}).sort((a, b) => a.part - b.part);
const [{name, samples, width, height}] = parts, count = width * height;
if (parts.length % 2 || parts.some((part, i) => part.name !== name || part.part !== i + 1 || part.parts !== parts.length || part.samples !== samples || part.light.length !== count * 3)) throw Error('These are not all the parts of one picture');

const float = Float32Array.from({length: 65536}, (_, bits) => {
    const exponent = bits >> 10 & 31, fraction = bits & 1023;
    return (exponent ? (1 + fraction / 1024) * 2 ** (exponent - 15) : fraction * 2 ** -24) * (bits >> 15 ? -1 : 1);
});
/** The average of some parts, as it looks on the screen, from 0 to 255. */
const shown = parts => new Float32Array(count * 3).map((_, i) => {
    const x = Math.max(parts.reduce((sum, {light}) => sum + float[light[i]], 0) / parts.length, 0) * 0.6;
    const y = Math.min(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 1);
    return 255 * (y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055);
});
const gray = picture => new Float32Array(count).map((_, i) => (picture[3 * i] + picture[3 * i + 1] + picture[3 * i + 2]) / 3);

/** How far each pixel is above the second brightest of its eight neighbors, where that is much more than they differ. */
function peaks(picture) {
    const steps = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1], around = new Float32Array(8), over = new Float32Array(count);
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        steps.forEach((step, k) => { around[k] = picture[i + step]; });
        around.sort();
        const above = picture[i] - around[6];
        if (above > 8 && above > around[6] - around[0]) over[i] = above;
    }
    return over;
}
const perMillion = over => Math.round(over.reduce((sum, value) => sum + (value > 0), 0) * 1e6 / count);

const half = parts.length / 2, all = shown(parts), early = shown(parts.slice(0, half)), late = shown(parts.slice(half)), picture = gray(all);
// The halves share no samples. A dot that both have is a real sparkle or a fault, and more samples won't remove it.
const [a, b, whole] = [early, late, all].map(light => peaks(gray(light))), steady = [];
whole.forEach((over, i) => { if (over > 0 && a[i] > 0 && b[i] > 0) steady.push({x: i % width, y: Math.floor(i / width), over: Math.round(over)}); });
steady.sort((a, b) => b.over - a.over);
const brightest = [];
whole.forEach((over, i) => { if (over > 0) brightest.push({x: i % width, y: Math.floor(i / width), over: Math.round(over)}); });
brightest.sort((a, b) => b.over - a.over);

// Grain, from how much the halves differ. The full picture has half of that. Taken where 95 of 100 blocks are better.
const grain = [];
for (let top = 0; top + 16 <= height; top += 16) for (let left = 0; left + 16 <= width; left += 16) {
    let sum = 0;
    for (let y = top; y < top + 16; y++) for (let i = 3 * (y * width + left); i < 3 * (y * width + left + 16); i++) sum += (early[i] - late[i]) ** 2;
    grain.push(Math.sqrt(sum / 768) / 2);
}
grain.sort((a, b) => a - b);

/** How much brighter one side of each line between pixels is, on average along the line. Compares tile edges with the others. */
function seams(lines, along, stepAcross, stepAlong) {
    const change = Array.from({length: lines - 1}, (_, line) => {
        let sum = 0;
        for (let k = 0; k < along; k++) sum += picture[(line + 1) * stepAcross + k * stepAlong] - picture[line * stepAcross + k * stepAlong];
        return Math.abs(sum / along);
    });
    return {usual: [...change].sort((a, b) => a - b)[lines >> 1], atTiles: change.filter((_, i) => (i + 1) % TILE === 0), afterTiles: change.filter((_, i) => i % TILE === 0 && i)};
}

/** A PNG file, 8 bits a color. */
function png() {
    const chunk = (type, data) => {
        const body = Buffer.concat([Buffer.from(type), data]), size = Buffer.alloc(4), check = Buffer.alloc(4);
        size.writeUInt32BE(data.length);
        let crc = ~0;
        for (const byte of body) { crc ^= byte; for (let k = 0; k < 8; k++) crc = crc >>> 1 ^ (crc & 1 ? 0xedb88320 : 0); }
        check.writeUInt32BE(~crc >>> 0);
        return Buffer.concat([size, body, check]);
    };
    const header = Buffer.alloc(13), rows = Buffer.alloc((width * 3 + 1) * height);
    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);
    header.set([8, 2, 0, 0, 0], 8);
    for (let y = 0; y < height; y++) for (let k = 0; k < width * 3; k++) rows[y * (width * 3 + 1) + 1 + k] = Math.round(all[y * width * 3 + k]);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

const result = {
    name, samples: samples * parts.length, width, height, minutes: parts.reduce((sum, {seconds}) => sum + seconds, 0) / 60, invalid: parts.reduce((sum, {invalid}) => sum + invalid, 0),
    grain: grain[Math.floor(grain.length * 0.95)],
    dots: {onePart: perMillion(peaks(gray(shown(parts.slice(0, 1))))), half: perMillion(a), all: perMillion(whole), steady: Math.round(steady.length * 1e6 / count)},
    brightest: brightest.slice(0, 40), steady: steady.slice(0, 40),
    seams: {across: seams(width, height, 1, width), down: seams(height, width, width, 1)},
};
fs.mkdirSync(out, {recursive: true});
fs.writeFileSync(path.join(out, `${name}.png`), png());
fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(result));
console.log(`${name}: ${result.samples} samples, grain ${result.grain.toFixed(2)}, dots per million ${JSON.stringify(result.dots)}, invalid ${result.invalid}`);
