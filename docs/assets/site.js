// The navigation lives in one list. Pages without a link aren't part of the mockup yet.
const sections = [
    ['Start', [['How it works', 'how-it-works.html'], ['Your first scene']]],
    ['Build a scene', [['Shapes'], ['Materials'], ['Glass', 'glass.html'], ['Light'], ['Fog'], ['Camera']]],
    ['Material studies', [['Shader ball gallery']]],
    ['Render', [['Clean images'], ['Speed']]],
    ['Reference', [['Settings'], ['GLSL helpers']]],
];
const here = location.pathname.split('/').pop() || 'index.html';
const wide = matchMedia('(min-width: 60.01rem)');
document.currentScript.insertAdjacentHTML('afterend', `<nav class="site" aria-label="Documentation">
    <details ${wide.matches ? 'open' : ''}>
        <summary>Menu</summary>
        ${sections.map(([title, pages]) => `<p class="label">${title}</p><ul>${pages.map(([name, url]) => url
            ? `<li><a href="${url}"${url === here ? ' aria-current="page"' : ''}>${name}</a></li>`
            : `<li><span class="later">${name}</span></li>`).join('')}</ul>`).join('')}
    </details>
</nav>`);
const menu = document.querySelector('nav.site details');
menu.insertAdjacentHTML('beforebegin', '<a class="name" href="index.html">Path Marcher</a>');
wide.addEventListener('change', () => { menu.open = wide.matches; });

document.addEventListener('DOMContentLoaded', () => {
    // Sliders: data-dial names the image set, data-values lists its settings.
    for (const dial of document.querySelectorAll('[data-dial]')) {
        const values = dial.dataset.values.split(' '), name = dial.dataset.dial;
        const input = dial.querySelector('input'), output = dial.querySelector('output'), image = dial.querySelector('img');
        const code = document.querySelector(`[data-value="${name}"]`);
        const source = i => `assets/img/${name}-${i}.jpg`;
        const show = () => {
            const value = values[input.value];
            image.src = source(input.value);
            image.alt = `${dial.dataset.alt} ${dial.dataset.setting ?? name} ${value}.`;
            output.textContent = value;
            input.setAttribute('aria-valuetext', value);
            if (code) code.textContent = /\./.test(value) ? value : value + '.0';
        };
        input.max = values.length - 1;
        input.addEventListener('input', show);
        show();
        // Load the other frames once the slider is close, so moving it never flashes.
        new IntersectionObserver((entries, observer) => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            observer.disconnect();
            values.forEach((_, i) => { new Image().src = source(i); });
        }, {rootMargin: '600px'}).observe(dial);
    }
    for (const block of document.querySelectorAll('.code')) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Copy';
        button.addEventListener('click', async () => {
            const text = block.querySelector('pre').textContent;
            try {
                await navigator.clipboard.writeText(text);
            } catch {
                // Browsers only allow the clipboard on https and localhost. Select the text instead.
                getSelection().selectAllChildren(block.querySelector('pre'));
                button.textContent = 'Selected';
                return;
            }
            button.textContent = 'Copied';
            setTimeout(() => { button.textContent = 'Copy'; }, 1500);
        });
        block.append(button);
    }
});
