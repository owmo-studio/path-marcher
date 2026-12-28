// node prototypes/adaptive/analyze.mjs <folder> [scene …]
// Compares adaptive renders with even ones, for the runs of jobs.json. Noise is the difference from an independent
// reference, as it looks on screen, in steps of 255. The reference's own noise is taken out.
import fs from 'node:fs';
import path from 'node:path';

const [folder, ...only] = process.argv.slice(2), SIDE = 16;
const read = name => { const data = fs.readFileSync(path.join(folder, name)); return data.buffer.slice(data.byteOffset, data.byteOffset + data.length); };
const about = id => JSON.parse(fs.readFileSync(path.join(folder, `${id}.json`), 'utf8'));
const float = Float32Array.from({length: 65536}, (_, bits) => {
    const exponent = bits >> 10 & 31, fraction = bits & 1023;
    return (exponent ? (1 + fraction / 1024) * 2 ** (exponent - 15) : fraction * 2 ** -24) * (bits >> 15 ? -1 : 1);
});
const shownAs = float.map(light => {
    const x = Math.max(light, 0) * 0.6, y = Math.min(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 1);
    return 255 * (y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055);
});
const load = name => new Uint16Array(read(`${name}.f16`));

/** Mean square difference on screen in blocks of 16 × 16 pixels. */
function difference(a, b, {width, height}) {
    const blocks = [];
    for (let top = 0; top + SIDE <= height; top += SIDE) for (let left = 0; left + SIDE <= width; left += SIDE) {
        let sum = 0;
        for (let y = top; y < top + SIDE; y++) for (let i = (y * width + left) * 3; i < (y * width + left + SIDE) * 3; i++) sum += (shownAs[a[i]] - shownAs[b[i]]) ** 2;
        blocks.push(sum / (3 * SIDE ** 2));
    }
    return blocks;
}
const rms = list => Math.sqrt(list.reduce((sum, value) => sum + value, 0) / list.length);
const at = (list, share) => Math.sqrt([...list].sort((a, b) => a - b)[Math.floor(list.length * share)]);
const brightness = light => light.reduce((sum, bits) => sum + float[bits], 0) / light.length;
/** Pixels per million at least 10 steps above all but the brightest of their neighbors, where the reference has no such peak. */
function dots(light, ref, {width, height}) {
    const gray = [light, ref].map(l => Float32Array.from({length: width * height}, (_, i) => (shownAs[l[3 * i]] + shownAs[l[3 * i + 1]] + shownAs[l[3 * i + 2]]) / 3));
    const steps = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1];
    const above = (values, i) => values[i] - steps.map(step => values[i + step]).sort((a, b) => a - b)[6];
    let count = 0;
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) { const i = y * width + x; if (above(gray[0], i) > 10 && above(gray[1], i) < 5) count++; }
    return count / (width * height) * 1e6;
}
const f = (value, digits = 2) => value.toFixed(digits);

const scenes = [...new Set(fs.readdirSync(folder).filter(name => name.endsWith('.ref.json')).map(name => name.slice(0, -9)))].filter(name => !only.length || only.includes(name));
for (const scene of scenes) {
    const even = about(`${scene}.even`), ref = load(`${scene}.ref`), runs = [...even.marks.map(([samples, seconds]) => ({samples, seconds, light: load(`${scene}.even-${samples}`)})), {samples: even.samples, seconds: even.seconds, light: load(`${scene}.even`)}];
    // The reference has as many samples as the longest even render, so half of their difference is its own.
    const own = difference(runs.at(-1).light, ref, even).map(value => value / 2);
    const measure = light => {
        const blocks = difference(light, ref, even).map((value, i) => Math.max(value - own[i], 0));
        return {all: rms(blocks), p95: at(blocks, 0.95), worst: at(blocks, 0.999), dots: dots(light, ref, even), bright: brightness(light)};
    };
    for (const run of runs) Object.assign(run, measure(run.light));
    console.log(`\n${scene} ${even.width} × ${even.height}, ${f(even.seconds / even.samples * 1000, 1)} ms a sample`);
    console.log('samples  seconds  noise: all  p95  worst  dots  brightness');
    for (const {samples, seconds, all, p95, worst, dots, bright} of runs) console.log(String(samples).padStart(7), f(seconds, 1).padStart(8), f(all).padStart(11), f(p95), f(worst), f(dots, 0).padStart(5), f(bright, 5));
    const others = fs.readdirSync(folder).filter(name => name.startsWith(`${scene}.`) && name.endsWith('.samples.i32')).map(name => name.slice(scene.length + 1, -12)).sort();
    for (const suffix of others) {
        const info = about(`${scene}.${suffix}`), mine = measure(load(`${scene}.${suffix}`)), counts = new Int32Array(read(`${scene}.${suffix}.samples.i32`));
        /** Seconds that an even render takes to get as clean, from the renders on either side. */
        const same = key => {
            const i = runs.findIndex(run => run[key] <= mine[key]);
            if (i < 1) return i ? `over ${f(runs.at(-1).seconds, 0)}` : `under ${f(runs[0].seconds, 0)}`;
            const [a, b] = [runs[i - 1], runs[i]], t = Math.log(a[key] / mine[key]) / Math.log(a[key] / b[key]), seconds = a.seconds * (b.seconds / a.seconds) ** t;
            return `${f(seconds, 0)} (${f(seconds / info.seconds, 2)}×)`;
        };
        const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
        console.log(`${suffix}: ${f(info.seconds, 1)} s, ${f(mean, 0)} samples on average, ${f(100 * counts.filter(c => c >= info.samples).length / counts.length, 1)}% of blocks reached the limit`);
        console.log(`   noise: all ${f(mine.all)}, p95 ${f(mine.p95)}, worst ${f(mine.worst)}, dots ${f(mine.dots, 0)}, brightness ${f(mine.bright, 5)} (${f(100 * (mine.bright / brightness(ref) - 1), 2)}% against the reference)`);
        console.log(`   even rendering is as clean after: all ${same('all')}, p95 ${same('p95')}, worst ${same('worst')}, dots ${same('dots')} s`);
    }
}
