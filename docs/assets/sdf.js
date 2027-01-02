// A 2D slice of the hard union test. A circle's distance can change by at most
// the half-diagonal between a cell's center and any point in it.
{
    const figure = document.querySelector('#candidates');
    const svg = figure.querySelector('svg'), slider = figure.querySelector('input[type=range]');
    const grid = figure.querySelector('input[type=checkbox]');
    function draw(tag, attributes) {
        const element = document.createElementNS(svg.namespaceURI, tag);
        for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
        svg.append(element);
        return element;
    }
    const cell = draw('rect', {width: 40, height: 40, fill: '#ffe6c4'});
    const lines = draw('path', {d: [
        ...Array.from({length: 23}, (_, i) => `M${(i + 1) * 40} 0v400`),
        ...Array.from({length: 9}, (_, i) => `M0 ${(i + 1) * 40}h960`),
    ].join(''), stroke: '#ddd'});
    const circles = Array.from({length: 60}, (_, i) => {
        const cx = 40 + 80 * (i % 12) + 12 * Math.sin(i * 3.5);
        const cy = 40 + 80 * Math.floor(i / 12) + 13 * Math.cos(i * 5.2);
        const r = 19 + 7 * Math.cos(i * 0.9);
        return {
            shape: draw('circle', {cx, cy, r}),
            distance: (x, y) => Math.hypot(x - cx, y - cy) - r,
        };
    });
    const point = draw('circle', {r: 7, fill: '#102211', stroke: 'white', 'stroke-width': 2});
    let y = 174;
    function update() {
        const x = Number(slider.value), left = x - x % 40, top = y - y % 40;
        cell.setAttribute('x', left);
        cell.setAttribute('y', top);
        cell.style.display = lines.style.display = grid.checked ? '' : 'none';
        point.setAttribute('cx', x);
        point.setAttribute('cy', y);
        const centers = circles.map(c => c.distance(left + 20, top + 20));
        const limit = Math.min(...centers) + Math.hypot(20, 20);
        let nearest, best = Infinity, count = 0;
        for (const [i, {shape, distance}] of circles.entries()) {
            const test = !grid.checked || centers[i] - Math.hypot(20, 20) <= limit;
            shape.setAttribute('class', test ? 'lamp' : 'solid');
            shape.removeAttribute('stroke');
            if (!test) continue;
            count++;
            const d = distance(x, y);
            if (d <= best) { best = d; nearest = shape; }
        }
        nearest.setAttribute('stroke', '#102211');
        nearest.setAttribute('stroke-width', 4);
        figure.querySelector('output').textContent = x;
        figure.querySelector('.status').textContent = `${count} of ${circles.length} tested · distance ${best.toFixed(1)}`;
    }
    function choose(event) {
        const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
        slider.value = Math.round(p.x);
        y = Math.min(399, Math.max(0, Math.round(p.y)));
        update();
    }
    svg.style.cursor = 'crosshair';
    svg.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        svg.setPointerCapture(event.pointerId);
        choose(event);
    });
    svg.addEventListener('pointermove', event => {
        if (svg.hasPointerCapture(event.pointerId)) choose(event);
    });
    slider.addEventListener('input', update);
    grid.addEventListener('change', update);
    update();
}
