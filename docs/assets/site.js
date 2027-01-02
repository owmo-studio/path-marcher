// The menu on phones.
const menuButton = document.querySelector('.menu');
menuButton.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', open);
});

// Sliders move through finished pictures, and the code beside them follows.
for (const dial of document.querySelectorAll('.dial')) {
    const frames = JSON.parse(dial.dataset.frames);
    const input = dial.querySelector('input'), output = dial.querySelector('output'), image = dial.querySelector('img');
    const value = document.querySelector(`[data-for="${dial.id}"] b`);
    const show = () => {
        const frame = frames[input.value];
        if (image) {
            image.src = frame.src;
            image.alt = frame.alt;
        } else {
            dial.querySelector('.render-plan span:last-child').textContent = frame.alt;
        }
        output.textContent = frame.value;
        input.setAttribute('aria-valuetext', frame.value);
        if (value) value.textContent = frame.code;
    };
    input.addEventListener('input', show);
    show(); // Browsers keep a slider's place when a page reloads.
    if (!image) continue;
    // Load the other frames once the slider is close, so moving it never flashes.
    new IntersectionObserver((entries, observer) => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        for (const {src} of frames) new Image().src = src;
    }, {rootMargin: '600px'}).observe(dial);
}

// Copy buttons.
function addCopy(block) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Copy';
    button.addEventListener('click', async () => {
        const pre = block.querySelector('pre');
        try {
            await navigator.clipboard.writeText(pre.textContent);
        } catch {
            // Browsers only allow the clipboard on https and localhost. Select the text instead.
            getSelection().selectAllChildren(pre);
            button.textContent = 'Selected';
            return;
        }
        button.textContent = 'Copied';
        setTimeout(() => { button.textContent = 'Copy'; }, 1500);
    });
    block.append(button);
}
document.querySelectorAll('.code').forEach(addCopy);

// The material gallery: click a picture to see it large, next to its code.
const studies = [...document.querySelectorAll('.study')];
if (studies.length) {
    const viewer = document.createElement('dialog');
    viewer.className = 'viewer';
    viewer.setAttribute('aria-labelledby', 'viewer-title');
    viewer.innerHTML = `<img alt=""><div>
        <h2 id="viewer-title"></h2>
        <div class="code"><pre></pre></div>
        <div class="actions"><button class="button" type="button" data-step="-1">Previous</button><button class="button" type="button" data-step="1">Next</button><button class="button" type="button" data-close>Close</button></div>
    </div>`;
    document.body.append(viewer);
    addCopy(viewer.querySelector('.code'));
    let current = 0;
    const show = index => {
        current = (index + studies.length) % studies.length;
        const study = studies[current], image = study.querySelector('img');
        viewer.querySelector('img').src = image.src;
        viewer.querySelector('img').alt = image.alt;
        viewer.querySelector('h2').textContent = study.querySelector('span').textContent;
        viewer.querySelector('pre').innerHTML = study.querySelector('pre').innerHTML;
        viewer.querySelector('pre').scrollTo(0, 0);
        viewer.querySelector('.code button').textContent = 'Copy';
        history.replaceState(null, '', `#${study.id}`);
        if (!viewer.open) viewer.showModal();
        viewer.scrollTo(0, 0);
    };
    studies.forEach((study, i) => study.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey) return;
        event.preventDefault();
        show(i);
    }));
    viewer.addEventListener('click', event => {
        const {step, close} = event.target.dataset;
        if (step) show(current + Number(step));
        else if (close !== undefined || event.target === viewer) viewer.close();
    });
    viewer.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight') show(current + 1);
        if (event.key === 'ArrowLeft') show(current - 1);
    });
    viewer.addEventListener('close', () => {
        history.replaceState(null, '', location.pathname);
        studies[current].focus();
    });
    const linked = studies.findIndex(study => `#${study.id}` === location.hash);
    if (linked >= 0) show(linked);
}
