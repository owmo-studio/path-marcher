// The three drawings on "How it works". They use the same distance rules as a real scene, in 2D.
const GROUND = 352, BALL = {x: 520, y: 262, r: 90}, BOX = {x: 780, y: 277, w: 62, h: 75};
const LAMP = {x: 430, y: 40, w: 34, h: 7}, EYE = {x: 70, y: 190}, UNIT = 90;

const box = (x, y, b) => {
    const qx = Math.abs(x - b.x) - b.w, qy = Math.abs(y - b.y) - b.h;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
};
const shapes = [
    ['the ground', (x, y) => GROUND - y],
    ['the sphere', (x, y) => Math.hypot(x - BALL.x, y - BALL.y) - BALL.r],
    ['the box', (x, y) => box(x, y, BOX)],
];
const nearest = (x, y, list = shapes) => list.map(([name, f]) => ({name, d: f(x, y)})).reduce((a, b) => b.d < a.d ? b : a);

const svg = (name, attributes) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const key in attributes) element.setAttribute(key, attributes[key]);
    return element;
};
function drawScene(figure, lamp) {
    const root = figure.querySelector('svg');
    root.append(
        svg('rect', {class: 'solid', x: 0, y: GROUND, width: 960, height: 400 - GROUND}),
        svg('circle', {class: 'solid', cx: BALL.x, cy: BALL.y, r: BALL.r}),
        svg('rect', {class: 'solid', x: BOX.x - BOX.w, y: BOX.y - BOX.h, width: 2 * BOX.w, height: 2 * BOX.h}),
    );
    if (lamp) root.append(svg('rect', {class: 'lamp', x: LAMP.x - LAMP.w, y: LAMP.y - LAMP.h, width: 2 * LAMP.w, height: 2 * LAMP.h}));
    const marks = svg('g', {fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'});
    root.append(marks);
    return {root, marks, status: figure.querySelector('.status')};
}
const eye = () => svg('path', {d: `M${EYE.x - 34} ${EYE.y - 15}h24v30h-24zM${EYE.x - 10} ${EYE.y - 5}l14-9v28l-14-9z`, fill: '#262626', stroke: 'none'});
function pointer(root, move) {
    const report = event => {
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(root.getScreenCTM().inverse());
        move(Math.min(960, Math.max(0, point.x)), Math.min(400, Math.max(0, point.y)));
    };
    root.addEventListener('pointerdown', event => { root.setPointerCapture(event.pointerId); report(event); });
    root.addEventListener('pointermove', event => { if (event.pointerType === 'mouse' || event.buttons) report(event); });
}

// 1. Distance to the nearest surface.
{
    const {root, marks, status} = drawScene(document.querySelector('#distance'));
    root.style.cursor = 'crosshair';
    const ask = (x, y) => {
        const {name, d} = nearest(x, y);
        marks.replaceChildren(
            svg('circle', {cx: x, cy: y, r: Math.abs(d), stroke: '#102211', 'stroke-width': 2, 'stroke-dasharray': d < 0 ? '2 7' : 'none'}),
            svg('circle', {cx: x, cy: y, r: 5, fill: '#e07904'}),
        );
        status.textContent = d < 0
            ? `${(d / UNIT).toFixed(2)}: inside ${name}, so the distance is negative`
            : `${(d / UNIT).toFixed(2)} to ${name}`;
    };
    pointer(root, ask);
    ask(300, 170);
}

// 2. One ray, step by step.
{
    const figure = document.querySelector('#march');
    const {root, marks, status} = drawScene(figure);
    const input = figure.querySelector('input'), output = figure.querySelector('output');
    root.style.cursor = 'crosshair';
    const march = degrees => {
        const dx = Math.cos(degrees * Math.PI / 180), dy = -Math.sin(degrees * Math.PI / 180);
        let x = EYE.x, y = EYE.y, steps = 0, hit = null;
        const circles = [], dots = [];
        while (steps < 200 && x < 1100 && y > -200) {
            const {name, d} = nearest(x, y);
            if (d < 0.4) { hit = name; break; }
            circles.push(svg('circle', {cx: x, cy: y, r: d, stroke: '#888', 'stroke-width': 1.25}));
            x += dx * d; y += dy * d; steps++;
            dots.push(svg('circle', {cx: x, cy: y, r: 3.5, fill: '#102211'}));
        }
        marks.replaceChildren(...circles, svg('path', {d: `M${EYE.x} ${EYE.y}L${x} ${y}`, stroke: '#102211', 'stroke-width': 2}), ...dots,
            ...(hit ? [svg('circle', {cx: x, cy: y, r: 7, fill: '#e07904'})] : []), eye());
        output.textContent = `${degrees.toFixed(1)}°`;
        status.textContent = hit ? `${steps} steps, then the ray hits ${hit}` : `${steps} steps, then the ray leaves the scene and returns the sky color`;
    };
    input.addEventListener('input', () => march(+input.value));
    pointer(root, (x, y) => {
        input.value = Math.atan2(EYE.y - y, Math.max(1, x - EYE.x)) * 180 / Math.PI;
        march(+input.value);
    });
    input.value = 2.25;
    march(+input.value);
}

// 3. Many paths from one pixel.
{
    const figure = document.querySelector('#paths');
    const {marks, status} = drawScene(figure, true);
    const check = figure.querySelector('input'), still = matchMedia('(prefers-reduced-motion: reduce)');
    const world = [...shapes, ['lamp', (x, y) => box(x, y, LAMP)]];
    const numbers = seed => () => {
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    // Points on the light have their own numbers, so the paths are the same with and without light sampling.
    let random = numbers(3), randomOnLight = numbers(4), sent = 0, found = 0;
    const land = (x, y, dx, dy) => {
        for (let k = 0; k < 400 && x > -60 && x < 1020 && y > -60; k++) {
            const {name, d} = nearest(x, y, world);
            if (d < 0.3) return {x, y, name};
            x += dx * d; y += dy * d;
        }
        return {x, y, name: null};
    };
    const normal = (x, y) => {
        const e = 0.01, nx = nearest(x + e, y, world).d - nearest(x - e, y, world).d, ny = nearest(x, y + e, world).d - nearest(x, y - e, world).d;
        const length = Math.hypot(nx, ny) || 1;
        return [nx / length, ny / length];
    };
    const reset = () => { random = numbers(3); sent = found = 0; marks.replaceChildren(eye()); status.textContent = 'No paths yet'; };
    function send() {
        const aim = Math.atan2(GROUND - EYE.y, 260 - EYE.x);
        let x = EYE.x, y = EYE.y, dx = Math.cos(aim), dy = Math.sin(aim), d = `M${x} ${y}`, lit = false;
        const checks = [];
        for (let bounce = 0; bounce < 5; bounce++) {
            const spot = land(x, y, dx, dy);
            d += `L${spot.x.toFixed(1)} ${spot.y.toFixed(1)}`;
            if (spot.name === 'lamp') { lit = true; break; }
            if (!spot.name) break;
            const [nx, ny] = normal(spot.x, spot.y);
            x = spot.x + nx * 1.5; y = spot.y + ny * 1.5;
            if (check.checked) {
                const tx = LAMP.x + LAMP.w * (2 * randomOnLight() - 1), ty = LAMP.y + LAMP.h, length = Math.hypot(tx - x, ty - y);
                if (land(x, y, (tx - x) / length, (ty - y) / length).name === 'lamp') checks.push(`M${x.toFixed(1)} ${y.toFixed(1)}L${tx.toFixed(1)} ${ty}`);
            }
            // Bounce off a matte surface: more often straight out than along it.
            const s = 2 * random() - 1, c = Math.sqrt(1 - s * s);
            dx = nx * c - ny * s; dy = ny * c + nx * s;
        }
        const reached = lit || checks.length > 0;
        sent++;
        if (reached) found++;
        const path = svg('path', {d, stroke: lit ? '#e07904' : '#262626', 'stroke-opacity': lit ? 1 : .3, 'stroke-width': lit ? 2.25 : 1.25});
        marks.prepend(path);
        if (checks.length) marks.append(svg('path', {d: checks.join(''), stroke: '#e07904', 'stroke-width': 1.25, 'stroke-dasharray': '1 5'}));
        if (!still.matches) {
            const length = path.getTotalLength();
            path.animate([{strokeDasharray: length, strokeDashoffset: length}, {strokeDasharray: length, strokeDashoffset: 0}], {duration: Math.min(900, length * .8), easing: 'ease-out'});
        }
        status.textContent = `${found} of ${sent} ${sent === 1 ? 'path' : 'paths'} received light from the light source`;
    }
    for (const button of figure.querySelectorAll('[data-send]')) button.addEventListener('click', () => { for (let k = 0; k < +button.dataset.send; k++) send(); });
    figure.querySelector('[data-clear]').addEventListener('click', reset);
    check.addEventListener('change', () => {
        const count = sent;
        reset();
        for (let k = 0; k < count; k++) send();
    });
    reset();
    for (let k = 0; k < 6; k++) send();
}
