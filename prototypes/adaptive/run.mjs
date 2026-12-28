// node prototypes/adaptive/run.mjs <folder> <job.json or inline JSON>
// Each job is {id, name, samples, ...options of page.js}. Writes <id>.json, .png and .f16 files (light as 16-bit floats). Skips jobs that are done.
import fs from 'node:fs';
import path from 'node:path';
import {openPage} from '../../stress/browser.mjs';

const [folder, plan] = process.argv.slice(2);
const jobs = JSON.parse(plan.trim().startsWith('[') ? plan : fs.readFileSync(plan, 'utf8'));
fs.mkdirSync(folder, {recursive: true});
const browser = await openPage('prototypes/adaptive/page.html');
const save = (name, data) => fs.writeFileSync(path.join(folder, name), Buffer.from(data, 'base64'));
try {
    for (const {id, ...job} of jobs) {
        if (fs.existsSync(path.join(folder, `${id}.json`))) continue;
        const {light, frames, url, noise, ...rest} = await browser.inPage(page => page.evaluate(job => window.renderPicture(job), job));
        if (light) save(`${id}.f16`, light);
        for (const [sample, data] of Object.entries(frames)) save(`${id}-${sample}.f16`, data);
        save(`${id}.png`, url.slice(url.indexOf(',') + 1));
        if (noise) { save(`${id}.samples.i32`, noise.samples); save(`${id}.noise.f32`, noise.noise); }
        const about = {id, ...job, ...rest, ...noise && {blockSize: noise.blockSize, columns: noise.columns, rows: noise.rows}};
        fs.writeFileSync(path.join(folder, `${id}.json`), JSON.stringify(about, null, 1));
        console.log(id, rest.width, 'x', rest.height, rest.seconds.toFixed(2), 's', 'last', rest.last, 'submissions', rest.submissions, 'rounds', rest.rounds.length);
    }
} finally {
    await browser.close();
}
