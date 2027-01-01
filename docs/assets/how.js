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
/** Pick a point on press and follow it until the pointer is released or cancelled. */
function onPoint(root, choose) {
    root.style.cursor = 'crosshair';
    root.style.touchAction = 'pinch-zoom';
    const update = event => {
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(root.getScreenCTM().inverse());
        choose(Math.min(960, Math.max(0, point.x)), Math.min(400, Math.max(0, point.y)));
    };
    root.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        event.preventDefault();
        root.setPointerCapture(event.pointerId);
        update(event);
    });
    root.addEventListener('pointermove', event => {
        if (event.isPrimary && (event.buttons & 1) && root.hasPointerCapture(event.pointerId)) update(event);
    });
}

// 1. Distance to the nearest surface.
{
    const {root, marks, status} = drawScene(document.querySelector('#distance'));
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
    onPoint(root, ask);
    ask(300, 170);
}

// 2. One ray, step by step.
{
    const figure = document.querySelector('#march');
    const {root, marks, status} = drawScene(figure);
    const input = figure.querySelector('input'), output = figure.querySelector('output');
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
    onPoint(root, (x, y) => {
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
    let random, randomOnLight, sent, found;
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
    const reset = () => {
        // In the opening six, the first path hits the lamp and the third and fourth hit the sphere.
        random = numbers(11817);
        // Sampling the lamp must not change the sequence of bounces.
        randomOnLight = numbers(4);
        sent = found = 0;
        marks.replaceChildren(eye());
        status.textContent = 'No paths yet';
    };
    function send() {
        const aim = Math.atan2(GROUND - EYE.y, 260 - EYE.x);
        let x = EYE.x, y = EYE.y, dx = Math.cos(aim), dy = Math.sin(aim);
        const points = [`${x} ${y}`];
        let lastLit = 0, toLamp = '';
        for (let bounce = 0; bounce < 5; bounce++) {
            const spot = land(x, y, dx, dy);
            const point = `${spot.x.toFixed(1)} ${spot.y.toFixed(1)}`;
            points.push(point);
            if (spot.name === 'lamp') {
                // This path already reached the lamp. Draw it exactly as it was without sampling.
                lastLit = points.length - 1;
                toLamp = '';
                break;
            }
            if (!spot.name) break;
            const [nx, ny] = normal(spot.x, spot.y);
            x = spot.x + nx * 1.5; y = spot.y + ny * 1.5;
            if (check.checked) {
                const tx = LAMP.x + LAMP.w * (2 * randomOnLight() - 1), ty = LAMP.y + LAMP.h, length = Math.hypot(tx - x, ty - y);
                if (land(x, y, (tx - x) / length, (ty - y) / length).name === 'lamp') {
                    // Show one connection per path, keeping as many of its original bounces as possible.
                    lastLit = points.length - 1;
                    toLamp = `L${tx.toFixed(1)} ${ty}`;
                }
            }
            // Bounce off a matte surface: more often straight out than along it.
            const s = 2 * random() - 1, c = Math.sqrt(1 - s * s);
            dx = nx * c - ny * s; dy = ny * c + nx * s;
        }
        sent++;
        if (lastLit) found++;
        // Without a direct connection to the lamp, the entire ray is solid, even on a miss.
        const solidEnd = lastLit || points.length - 1;
        if (solidEnd < points.length - 1) {
            const d = 'M' + points.slice(solidEnd).join('L');
            const alternative = svg('path', {d, stroke: '#262626', 'stroke-opacity': .5, 'stroke-width': 1.75, 'stroke-dasharray': '0 6'});
            marks.prepend(alternative);
            if (!still.matches) alternative.animate([{opacity: 0}, {opacity: 1}], {duration: 350});
        }
        const d = 'M' + points.slice(0, solidEnd + 1).join('L') + toLamp;
        const path = svg('path', {d, stroke: lastLit ? '#e07904' : '#262626', 'stroke-opacity': lastLit ? 1 : .3, 'stroke-width': lastLit ? 2.25 : 1.25});
        if (lastLit) marks.insertBefore(path, marks.lastChild);
        else marks.prepend(path);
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
