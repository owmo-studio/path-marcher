// Keep the handles so WebGL itself can confirm they are dead, even when delete was called while bound.
function trackHandles(gl) {
    const methods = {};
    const handles = new Map();
    const deleted = new Set();
    for (const kind of ['Texture', 'Framebuffer', 'Buffer', 'VertexArray', 'Shader', 'Program', 'Sync']) {
        const create = kind === 'Sync' ? 'fenceSync' : 'create' + kind;
        const destroy = 'delete' + kind;
        methods[create] = (...args) => {
            const handle = gl[create](...args);
            if (handle) handles.set(handle, kind);
            return handle;
        };
        methods[destroy] = handle => {
            if (handle) {
                if (!handles.has(handle) || deleted.has(handle)) throw Error('Unexpected ' + destroy);
                deleted.add(handle);
            }
            gl[destroy](handle);
        };
    }
    // Setup failures must also be recoverable when this optional extension is unavailable.
    methods.getExtension = name => name === 'WEBGL_lose_context' ? null : gl.getExtension(name);
    const context = new Proxy(gl, {
        get(target, key) {
            const value = methods[key] ?? target[key];
            return typeof value === 'function' ? value.bind(target) : value;
        },
    });
    return {
        context, methods,
        assertReleased(stage) {
            if (gl.isContextLost() || gl.getParameter(gl.CURRENT_PROGRAM)) throw Error(stage + ': context lost or program still bound');
            for (const [handle, kind] of handles) {
                if (!deleted.has(handle) || gl['is' + kind](handle)) throw Error(stage + ': surviving ' + kind);
            }
            if (gl.getError() !== gl.NO_ERROR) throw Error(stage + ': unexpected GL error');
            handles.clear();
            deleted.clear();
        },
    };
}

// The adapter requests the lean context: no multisampling, depth or stencil buffers.
export function testAdapterContext(attachToEngine, attributes) {
    const canvas = document.createElement('canvas');
    canvas.width = 9;
    canvas.height = 7;
    let entity;
    const attach = renderMethod => attachToEngine({
        canvas,
        config: {renderMethod, samples: Infinity},
        entityManager: {register(registered) { entity = registered; }},
        inputsHandler: {bind() {}},
        finishAndExport() {},
        shutdown() {},
    }, () => ({}), {maxSamples: 1});

    // The adapter only drives offline renders.
    attach('realtime');
    let error;
    try { entity.start(); } catch (cause) { error = cause; }
    if (!/renderMethod: 'offline'/.test(error?.message ?? '')) throw Error('Adapter accepted a realtime engine: ' + error);

    const attached = attach('offline');
    try { error = undefined; attached.renderer; } catch (cause) { error = cause; }
    if (!/created when the engine starts/.test(error?.message ?? '')) throw Error('Adapter gave out a renderer too early: ' + error);
    entity.start();
    try {
        if (typeof attached.renderer.step !== 'function') throw Error('Adapter did not give out its renderer');
        const actual = canvas.getContext('webgl2').getContextAttributes();
        for (const key of ['preserveDrawingBuffer', 'antialias', 'depth', 'stencil']) {
            if (actual[key] !== attributes[key]) throw Error(`Adapter context ${key} is ${actual[key]}, expected ${attributes[key]}`);
        }
    } finally {
        entity.destroy();
    }
}

// With runWhenHidden, the engine lets the ticks of a hidden page follow each other without a pause. The adapter then has to wait
// for the GPU, or the page asks a hundred thousand times a second whether a draw has finished.
export async function testAdapterHidden(attachToEngine) {
    const canvas = Object.assign(document.createElement('canvas'), {width: 48, height: 48});
    let entity, finished = false, reports = 0, ticks = 0;
    attachToEngine({
        canvas,
        config: {renderMethod: 'offline', samples: Infinity},
        entityManager: {register(registered) { entity = registered; }},
        inputsHandler: {bind() {}},
        finishAndExport() { finished = true; },
        shutdown() {},
    }, () => ({}), {maxSamples: 64, onProgress() { reports++; }});
    const nextTask = () => new Promise(resolve => {
        const {port1, port2} = new MessageChannel();
        port1.onmessage = () => { port1.close(); resolve(); };
        port2.postMessage(0);
    });
    Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'hidden'});
    // The adapter waits on a pixel of its own, and frees it when the engine shuts down.
    const own = {made: 0, freed: 0};
    try {
        entity.start();
        const gl = canvas.getContext('webgl2');
        gl.createRenderbuffer = () => (own.made++, WebGL2RenderingContext.prototype.createRenderbuffer.call(gl));
        gl.deleteRenderbuffer = buffer => (own.freed++, WebGL2RenderingContext.prototype.deleteRenderbuffer.call(gl, buffer));
        while (!finished) {
            if (++ticks > 100000) throw Error(`A hidden page had ${ticks} ticks for ${reports} reports of progress, so it doesn't wait for the GPU`);
            entity.execute();
            await nextTask();
        }
    } finally {
        delete document.visibilityState;
        entity.destroy();
    }
    if (document.visibilityState !== 'visible') throw Error('The test left the page hidden');
    if (own.made !== 1 || own.freed !== 1) throw Error(`The adapter made ${own.made} pixels of its own to wait on, and freed ${own.freed}`);
    if (ticks > 20 * (reports + 1)) throw Error(`A hidden page had ${ticks} ticks for ${reports} reports of progress, so it doesn't wait for the GPU`);
    return `A hidden page takes ${ticks} ticks for ${reports} reports of progress.`;
}

export async function testLifecycle(createRenderer, attributes) {
    const canvas = document.createElement('canvas');
    canvas.width = 17;
    canvas.height = 13;
    const gl = canvas.getContext('webgl2', attributes);
    if (!gl) throw Error('WebGL 2 required');
    const {context, methods, assertReleased} = trackHandles(gl);
    // The renderer gets the tracked context when it asks the canvas for one.
    canvas.getContext = () => context;
    const options = {
        maxSamples: 3, tileSize: 8,
        scene: {
            map: 'SDF map(vec3 p) { return SDF(float(MAX_DISTANCE), vec3(0)); }',
            environment: 'vec3 environment(vec3 d) { return vec3(0.25, 1.0, 4.0); }',
        },
    };
    const draws = Math.ceil(canvas.width / options.tileSize) * Math.ceil(canvas.height / options.tileSize) * options.maxSamples;

    async function render(stage, progressive, steps, complete) {
        let issued = 0;
        const renderer = createRenderer(canvas, {...options, progressive, onProgress: () => issued++});
        try {
            const stepDeadline = performance.now() + 5000;
            while (issued < steps) {
                const before = issued;
                if (renderer.step()) throw Error(stage + ': premature completion');
                // Fences signal only between tasks, so a second step now must wait instead of queueing work.
                const queued = issued;
                if (queued > before && queued < steps && (renderer.step() || issued !== queued)) {
                    throw Error(stage + ': queued work past the limit');
                }
                if (performance.now() > stepDeadline) throw Error(stage + ': tile fence did not signal');
                await new Promise(resolve => setTimeout(resolve, 0));
            }
            if (complete) {
                const deadline = performance.now() + 5000;
                while (!renderer.step()) {
                    if (performance.now() > deadline) throw Error('Final fence did not signal');
                    await new Promise(resolve => setTimeout(resolve, 5));
                }
                const rgba = new Uint8Array(4);
                gl.readPixels(16, 12, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
                if (![124, 188, 231, 255].every((v, i) => Math.abs(rgba[i] - v) <= 1)) throw Error(stage + ': wrong final pixel');
            }
        } finally {
            renderer.dispose();
            renderer.dispose();
        }
        assertReleased(stage);
    }

    function checkResize(axis, steps) {
        const initial = canvas[axis];
        const renderer = createRenderer(canvas, options);
        try {
            for (let i = 0; i < steps; i++) renderer.step();
            canvas[axis] = initial + 1;
            // A mismatched render must neither present another tile nor accept a pending fence.
            methods.drawElements = methods.clientWaitSync = () => { throw Error('GPU work after resize'); };
            let error;
            try { renderer.step(); } catch (cause) { error = cause; }
            if (!error?.message.startsWith('Drawing buffer resized')) throw Error('Resize was not rejected: ' + error);
            assertReleased('drawing-buffer resize');
        } finally {
            delete methods.drawElements;
            delete methods.clientWaitSync;
            renderer.dispose();
            canvas[axis] = initial;
        }
    }

    function expectSetupFailure(stage, overrides, expected, failAt) {
        let original;
        if (failAt) {
            const {method, occurrence, value} = failAt;
            original = methods[method];
            const run = original ?? gl[method].bind(gl);
            let calls = 0;
            methods[method] = (...args) => ++calls === occurrence ? value : run(...args);
        }
        let error, renderer;
        try {
            renderer = createRenderer(canvas, {...options, ...overrides});
        } catch (cause) {
            error = cause;
        } finally {
            if (failAt) methods[failAt.method] = original;
            renderer?.dispose();
        }
        if (!expected.test(error?.message ?? '')) throw Error(stage + ': unexpected setup outcome: ' + error);
        assertReleased(stage);
    }

    // Above the browser's limit, the drawing buffer is smaller than the canvas. That must not become a picture with other proportions.
    function checkOversized(axis) {
        const initial = canvas[axis];
        canvas[axis] = gl.getParameter(gl.MAX_TEXTURE_SIZE) + 1;
        try {
            const buffer = `${gl.drawingBufferWidth}×${gl.drawingBufferHeight}`, size = `${canvas.width}×${canvas.height}`;
            if (buffer === size) throw Error('The browser allowed a canvas above its limit: ' + size);
            expectSetupFailure('oversized ' + axis, {}, RegExp(`canvas is ${size} pixels.* drawing buffer of ${buffer}`));
        } finally {
            canvas[axis] = initial;
        }
    }

    try {
        for (let session = 0; session < 3; session++) {
            await render('progressive completion', true, draws, true);
            await render('serial completion', false, draws, true);
            await render('cancel before first draw', true, 0, false);
            await render('cancel mid-sweep', true, 1, false);
            await render('cancel with final fence outstanding', true, draws, false);
        }
        checkResize('width', 1);
        checkResize('height', draws);
        checkOversized('width');
        checkOversized('height');
        expectSetupFailure('invalid sample count', {maxSamples: Infinity}, /maxSamples must be an integer/);
        expectSetupFailure('invalid camera', {scene: {...options.scene, camera: {focusAt: [0, 0, 9]}}}, /focusAt/);
        expectSetupFailure('fragment compilation', {postShader: 'invalid shader'}, /createShader/);
        expectSetupFailure('tile history allocation', {}, /texture/, {method: 'createTexture', occurrence: 2, value: null});
        expectSetupFailure('last buffer allocation', {}, /buffer/, {method: 'createBuffer', occurrence: 9, value: null});
        expectSetupFailure('progressive framebuffer', {}, /progressive preview history/,
            {method: 'checkFramebufferStatus', occurrence: 1, value: gl.FRAMEBUFFER_INCOMPLETE_ATTACHMENT});
        expectSetupFailure('display framebuffer', {}, /post-processing image/,
            {method: 'checkFramebufferStatus', occurrence: 2, value: gl.FRAMEBUFFER_INCOMPLETE_ATTACHMENT});
        // bufferData and texture storage can report allocation errors without throwing in JavaScript.
        const bufferData = gl.bufferData.bind(gl);
        methods.bufferData = (target, data) => bufferData(target, data, gl.TRIANGLES);
        try {
            expectSetupFailure('buffer storage', {}, /WebGL setup failed/);
            expectSetupFailure('GL error during failed allocation', {}, /buffer .*WebGL 0x500/,
                {method: 'createBuffer', occurrence: 9, value: null});
        } finally {
            delete methods.bufferData;
        }
        await render('reuse after failed setup', true, draws, true);

        // render() frees everything by itself, and so does showing a picture after it.
        const complete = createRenderer(canvas, {...options, passes: ['beauty']});
        const {beauty} = await complete.render();
        assertReleased('render()');
        complete.present(beauty);
        assertReleased('present() after render()');

        // Passes are released too, after reading and handing back beauty partway through.
        options.passes = ['beauty'];
        await render('passes completion', true, draws, true);
        await render('serial passes completion', false, draws, true);
        const reader = createRenderer(canvas, options);
        reader.step();
        reader.present(reader.readPasses().beauty);
        reader.dispose();
        assertReleased('passes read partway');
        expectSetupFailure('passes framebuffer', {progressive: false}, /the passes/,
            {method: 'checkFramebufferStatus', occurrence: 1, value: gl.FRAMEBUFFER_INCOMPLETE_ATTACHMENT});
        delete options.passes;

        // Scene textures are released too, after a finished render and after each way that setup can fail.
        const plain = options.scene;
        const paint = {data: new Float32Array(8).fill(1), width: 2, height: 2, depth: 2, format: 'r16f'};
        options.scene = {...plain, environment: 'vec3 environment(vec3 d) { return vec3(0.25, 1.0, 4.0) * texture(paint, d).r; }', textures: {paint, second: paint}};
        await render('textured completion', true, draws, true);
        await render('textured cancellation', true, 1, false);
        expectSetupFailure('second texture allocation', {}, /Could not create a WebGL texture/, {method: 'createTexture', occurrence: 2, value: null});
        expectSetupFailure('failure after textures', {postShader: 'invalid shader'}, /createShader/);
        const texStorage3D = gl.texStorage3D.bind(gl);
        methods.texStorage3D = (target, levels, format, ...size) => texStorage3D(target, levels, gl.RGBA, ...size);
        try {
            expectSetupFailure('refused texture', {}, /textures\.paint: the GPU refused it \(0x500\)/);
        } finally {
            delete methods.texStorage3D;
            options.scene = plain;
        }

        // A lost context names the likely cause. This ends the session's use of the context.
        const lost = createRenderer(canvas, options);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        let lostError;
        try { lost.step(); } catch (cause) { lostError = cause; }
        lost.dispose();
        if (gl.isContextLost() && !/smaller tileSize/.test(lostError?.message ?? '')) throw Error('Unclear context-loss error: ' + lostError);
        return 'Repeated completion, cancellation, partial setup failures, and same-context recovery passed.';
    } finally {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
}
