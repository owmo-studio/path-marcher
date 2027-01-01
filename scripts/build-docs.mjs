// Build the documentation's pages: docs/pages/*.html become docs/*.html.
//
//   npm run docs:build
//
// A page is plain HTML plus a few tags. Pictures, slider values and most code come from docs/scenes, the same
// files the pictures are rendered from, so the page always shows the code that made the picture.
//
//   <hero name="fog-hero">                    a wide picture
//   <shot name="first-map">                   a picture, or <shot-only> inside a <figure> with a caption
//   <demo name="glass-tint" title="Tint">…    a section: text and code beside a picture or a slider
//   <glsl>…</glsl>  <js>…</js>  <sh>…</sh>    code
//   <scene-code name="first-map">             the code of one picture
//   <helper name="film">                      a whole helper or file from docs/scenes
//   <studies>, <setups>                       the shader balls and the lighting setups
//   <study-groups>                            links to the groups of shader balls
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {demos, images} from '../docs/scenes/index.js';
import {film} from '../docs/scenes/film.js';
import {setups} from '../docs/scenes/lighting.js';
import {sdfExamples} from '../docs/scenes/sdf.js';
import {engineProgram, firstProgram} from '../docs/scenes/start.js';
import {studies} from '../docs/scenes/studies.js';
import {knotMap} from '../docs/scenes/textures.js';

const docs = fileURLToPath(new URL('../docs/', import.meta.url));
const {version} = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url)));
// The pages describe the newest code. Until that has a version, they install it without one.
const unreleased = /^## Unreleased$/m.test(fs.readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'));
const repository = 'https://github.com/owmo-studio/path-marcher';

const sections = [
    ['Start', ['how-it-works', 'first-scene']],
    ['Build a scene', ['shapes', 'materials', 'tricks', 'textures', 'glass', 'light', 'fog']],
    ['SDF Library', ['sdf', 'sdf-composition', 'sdf-custom']],
    ['Cameras', ['camera', 'stereo']],
    ['Render', ['tonemapping', 'passes', 'clean-images', 'regions', 'speed']],
    ['Printing', ['prints', 'lenticular']],
    ['Gallery', ['studies', 'setups']],
    ['Reference', ['units', 'settings', 'sdf-api', 'glsl-helpers']],
    ['Adapters', ['engine']],
];
const order = ['index', ...sections.flatMap(([, names]) => names)];

const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const quote = text => escape(text).replaceAll('"', '&quot;');
/** Escaped code with its comments dimmed. */
const highlight = text => escape(text).replace(/(?<!:)\/\/.*$/gm, '<i>$&</i>');
const code = (html, tag = '') => `<div class="code"${tag}><pre>${html}</pre></div>`;
const plain = html => (html ?? '').replace(/<[^>]+>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
const trim = text => text.replace(/^\n+|\s+$/g, '');

// Review the text and slider code before spending time on renders. Rebuilding with the
// images present automatically replaces the plans, including the cards on the home page.
const missing = new Set();
function ready(name) {
    const file = `assets/img/${name}.webp`;
    if (!fs.existsSync(docs + file)) missing.add(file);
    return !missing.has(file);
}
function picture(name, {lazy = true, planned = false} = {}) {
    const image = images[name];
    if (!image) throw Error(`No picture called ${name}`);
    if (planned || !ready(name)) return `<span class="render-plan"><span class="label">Planned render</span><span>${escape(image.alt)}</span></span>`;
    return `<img src="assets/img/${name}.webp" alt="${quote(image.alt)}" width="${image.width}" height="${image.height}"${lazy ? ' loading="lazy"' : ''}>`;
}

/** Where a slider's code changes: the shared start and end, and the part in between for each value. */
function varying(texts) {
    let start = 0, end = 0;
    const [first] = texts, shortest = Math.min(...texts.map(text => text.length));
    while (start < shortest && texts.every(text => text[start] === first[start])) start++;
    while (start > 0 && /[\w.-]/.test(first[start - 1])) start--;
    while (end < shortest - start && texts.every(text => text.at(-1 - end) === first.at(-1 - end))) end++;
    while (end > 0 && /[\w.]/.test(first[first.length - end])) end--;
    return {before: first.slice(0, start), after: first.slice(first.length - end), parts: texts.map(text => text.slice(start, text.length - end))};
}

function demo(name) {
    const entry = demos[name];
    if (!entry) throw Error(`No demo called ${name}`);
    if (entry.image) return {code: entry.code && code(highlight(entry.code)), picture: `<figure>${picture(name)}</figure>`};
    const {values, start, setting} = entry;
    const {before, after, parts} = varying(values.map(entry.code));
    const planned = values.map((_, i) => ready(`${name}-${i}`)).includes(false);
    const frames = values.map((value, i) => ({value: String(value), code: parts[i], src: planned ? undefined : `assets/img/${name}-${i}.webp`, alt: entry.images[i].alt}));
    return {
        code: parts[start] && code(`${highlight(before)}<b>${escape(parts[start])}</b>${highlight(after)}`, ` data-for="${name}"`),
        picture: `<figure class="dial" id="${name}" data-frames="${quote(JSON.stringify(frames))}">
        ${picture(`${name}-${start}`, {planned})}
        <div class="controls"><label for="d-${name}">${setting}</label><input id="d-${name}" type="range" min="0" max="${values.length - 1}" value="${start}" aria-valuetext="${values[start]}"><output for="d-${name}">${values[start]}</output></div>
    </figure>`,
    };
}

const helpers = {...sdfExamples, film: film.trim(), 'first-program': firstProgram.trim(), 'engine-program': engineProgram.trim(), 'knot-map': knotMap};

const groupId = group => 'group-' + group.toLowerCase().replace(/\W+/g, '-');

const gallery = groups => groups.map(({group, list}) => `<section id="${groupId(group)}">
    <h2>${group}</h2>
    <div class="studies">
${list.map(({image, title, code}) => {
    const id = image.replace(/^(study|setup)-/, '');
    return `        <a class="study" id="${id}" href="#${id}">${picture(image)}<span>${title}</span><pre hidden>${highlight(code)}</pre></a>`;
}).join('\n')}
    </div>
</section>`).join('\n\n');

function expand(body) {
    return body
        .replace(/<hero name="([\w-]+)">/g, (_, name) => `<figure class="wide">${picture(name, {lazy: false})}</figure>`)
        .replace(/<shot name="([\w-]+)">/g, (_, name) => `<figure>${picture(name)}</figure>`)
        .replace(/<shot-only name="([\w-]+)">/g, (_, name) => picture(name))
        .replace(/<scene-code name="([\w-]+)">/g, (_, name) => demo(name).code)
        .replace(/<helper name="([\w-]+)">/g, (_, name) => code(highlight(helpers[name])))
        .replace(/<demo name="([\w-]+)" title="([^"]+)">\n([\s\S]*?)<\/demo>/g, (_, name, title, text) => {
            const {code, picture} = demo(name);
            // Short code sits beside the picture, and longer lines go below it, where there's more room.
            const beside = Math.max(...plain(code).split('\n').map(line => line.length)) <= 36;
            // A very wide picture, such as a stereo pair, needs the whole width of the page.
            const {width, height} = images[demos[name].image ? name : `${name}-${demos[name].start}`], wide = width > 2.5 * height;
            return `<section class="split${wide ? ' stacked' : ''}" id="${name}-demo">
    <div>
        <h2>${title}</h2>
${text.trimEnd()}${beside && code ? `\n        ${code}` : ''}
    </div>
    <div>
    ${picture}${beside || !code ? '' : `\n    ${code}`}
    </div>
</section>`;
        })
        .replace(/<(glsl|js)>([\s\S]*?)<\/\1>/g, (_, kind, text) => code(highlight(trim(text))))
        .replace(/<sh>([\s\S]*?)<\/sh>/g, (_, text) => code(escape(trim(text))))
        .replace('<study-groups>', () => `<p class="jump">${studies.map(({group}) => `<a href="#${groupId(group)}">${group}</a>`).join(' ')}</p>`)
        .replace('<studies>', () => gallery(studies))
        .replace('<setups>', () => gallery(setups))
        .replaceAll('{tag}', unreleased ? '' : `#v${version}`);
}

const pages = Object.fromEntries(order.map(name => {
    const source = fs.readFileSync(`${docs}pages/${name}.html`, 'utf8');
    const [, head, body] = source.match(/^<!--\n([\s\S]*?)\n-->\n([\s\S]*)$/) ?? [];
    if (!head) throw Error(`${name}.html needs a title and description at the top`);
    return [name, {...Object.fromEntries(head.split('\n').map(line => line.split(/: (.*)/).slice(0, 2))), body}];
}));

/** The pages before and after this one, at the bottom left and right. */
const turn = (label, name) => name ? `\n    <a class="${label.toLowerCase()}" href="${name}.html"><span class="label">${label}</span>${pages[name].title}</a>` : '';

const menu = here => sections.map(([title, names]) => `<p class="label">${title}</p>
        <ul>
${names.map(name => `            <li><a href="${name}.html"${name === here ? ' aria-current="page"' : ''}>${pages[name].title}</a></li>`).join('\n')}
        </ul>`).join('\n        ');

// Give a changed diagram script a new URL even when the docs version hasn't changed.
function pageScript(file) {
    const hash = createHash('sha256').update(fs.readFileSync(`${docs}assets/${file}`)).digest('hex').slice(0, 12);
    return `\n    <script src="assets/${file}?v=${hash}" defer></script>`;
}

for (const [i, name] of order.entries()) {
    const {title, description, script, body} = pages[name];
    const home = name === 'index';
    fs.writeFileSync(`${docs}${name}.html`, `<!doctype html>
<!-- Built from docs/pages/${name}.html by npm run docs:build. Edit that file instead. -->
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${home ? 'Path Marcher' : `${title} · Path Marcher`}</title>
    <meta name="description" content="${quote(description)}">
    <link rel="icon" href="data:,">
    <link rel="stylesheet" href="assets/site.css">
    <script src="assets/site.js" defer></script>${script ? pageScript(script) : ''}
</head>
<body>
<div class="shell">
<nav class="site" aria-label="Documentation">
    <a class="name" href="index.html"${home ? ' aria-current="page"' : ''}>Path Marcher</a>
    <button class="menu" type="button" aria-expanded="false" aria-controls="menu">Menu</button>
    <div id="menu">
        ${menu(name)}
    </div>
</nav>
<main>
${expand(body).trim()}
${home ? '' : `\n<nav class="turn" aria-label="Previous and next page">${turn('Previous', order[i - 1])}${turn('Next', order[i + 1])}\n</nav>\n`}
<footer class="small"><span>Path Marcher ${version}</span><a href="${repository}">Code on GitHub</a><a href="${repository}/blob/main/CHANGELOG.md">What’s changed</a></footer>
</main>
</div>
</body>
</html>
`);
}

// Pictures that a page asks for but nobody has rendered yet.
for (const name of order) {
    const html = fs.readFileSync(`${docs}${name}.html`, 'utf8').replaceAll('&quot;', '"');
    for (const [, file] of html.matchAll(/(assets\/img\/[\w-]+\.webp)/g)) if (!fs.existsSync(docs + file)) missing.add(file);
}
console.log(`Built ${order.length} pages.`);
if (missing.size) console.log(`${missing.size} pictures still to render: ${[...missing].slice(0, 8).join(', ')}${missing.size > 8 ? ' …' : ''}`);
