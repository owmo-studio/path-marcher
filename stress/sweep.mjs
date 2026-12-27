// Run the pair sweep on this computer's GPU: every feature alone and with every other feature, then random mixtures.
//
//   node stress/sweep.mjs --out DIR                      every pair without a result yet
//   node stress/sweep.mjs --out DIR "fog + wax" glass    only names that contain one of these
//   node stress/sweep.mjs --out DIR --samples 64 --scale 0.25
//   node stress/sweep.mjs --out DIR --part 1/4           a quarter of the list, to share the work
//
// Each result is a JSON file and a PNG in DIR.
import fs from 'node:fs';
import path from 'node:path';
import {openPage} from './browser.mjs';
import {lists, mixes} from './features.js';

const flags = {samples: 256, scale: 1}, wanted = [];
for (let args = process.argv.slice(2); args.length;) {
    const word = args.shift();
    if (word === '--again') flags.again = true;
    else if (word.startsWith('--')) flags[word.slice(2)] = args.shift();
    else wanted.push(word);
}
if (!flags.out) throw Error('Say where the results go, such as --out results');
fs.mkdirSync(flags.out, {recursive: true});
const [part, parts] = (flags.part ?? '1/1').split('/').map(Number);
const names = Object.keys({...lists, ...mixes}).filter(name => !wanted.length || wanted.some(word => name.includes(word))).filter((_, i) => i % parts === part - 1);

const {inPage, close} = await openPage('stress/page.html');
try {
    for (const name of names) {
        const file = path.join(flags.out, name.replaceAll(/[ :,]+/g, '-'));
        if (fs.existsSync(`${file}.json`) && !flags.again) continue;
        try {
            const {url, white, ...result} = await inPage(page => page.evaluate(([name, settings]) => window.pair(name, settings), [name, {samples: Number(flags.samples), scale: Number(flags.scale)}]));
            const save = (to, url) => fs.writeFileSync(to, Buffer.from(url.split(',')[1], 'base64'));
            save(`${file}.png`, url);
            if (white?.odd.length) save(`${file}-white.png`, white.url);
            fs.writeFileSync(`${file}.json`, JSON.stringify({name, ...result, ...white && {white: {...white, url: undefined}}}));
            console.log(`${name}: ${(100 * result.brighter).toFixed(2)}% (${result.unlikely.toFixed(1)}), ${result.odd.length} odd, needs ${Math.round(result.needs)}, ${Math.round(result.dots)} dots, ${result.invalid} invalid, ${(100 * result.exhausted).toFixed(2)}% out of steps, tiles ${Math.max(result.tiles.handed, result.tiles.screen / 255).toExponential(1)}${white ? `, white ${(100 * white.brighter).toFixed(2)}% ${white.odd.length} odd` : ''}, ${(result.setup + result.seconds).toFixed(1)} s`);
        } catch (error) {
            console.log(`FAILED ${name}: ${String(error).slice(0, 900)}`);
            fs.writeFileSync(`${file}.failed`, String(error));
        }
    }
} finally {
    await close();
}
