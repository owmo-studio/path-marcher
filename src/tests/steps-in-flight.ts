import {createRenderer} from '../path-marcher.js';
import {completeRender} from './complete-render';

// The renderer keeps two tile samples queued, in schedule order, and never more.
export async function testStepsInFlight(gl: WebGL2RenderingContext) {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const tiles = Math.ceil(width / 16) * Math.ceil(height / 16);
    const render = async (drain: boolean) => {
        let issued = 0, most = 0;
        const renderer = createRenderer(gl.canvas, {maxSamples: 6, tileSize: 16, onProgress: () => issued++});
        try {
            const deadline = performance.now() + 60_000;
            for (;;) {
                const before = issued;
                const done = renderer.step();
                most = Math.max(most, issued - before);
                if (before === 0 && issued !== 2) throw Error(`The first step queued ${issued} samples`);
                // Fences signal only between tasks, so a second call now has no room to queue more.
                if (before === 0 && (renderer.step() || issued !== 2)) throw Error('A full queue accepted more work');
                if (done) break;
                if (performance.now() > deadline) throw Error('Render did not complete');
                if (drain) gl.finish();
                await new Promise(resolve => setTimeout(resolve, 0));
            }
            if (most !== 2) throw Error(`One step queued ${most} samples`);
            if (issued !== tiles * 6) throw Error(`Queued ${issued} samples, expected ${tiles * 6}`);
            const rgba = new Uint8Array(width * height * 4);
            gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
            return rgba;
        } finally {
            renderer.dispose();
        }
    };
    // Emptying the queue after every step must not change the image.
    const queued = await render(false), drained = await render(true);
    if (!queued.every((v, i) => v === drained[i])) throw Error('Queueing changed the image');

    // Fewer samples than queue slots, then disposal with work still pending.
    const short = createRenderer(gl.canvas, {maxSamples: 1, tileSize: Math.max(width, height)});
    await completeRender(short);
    short.dispose();
    const abandoned = createRenderer(gl.canvas, {maxSamples: 6, tileSize: 16});
    abandoned.step();
    abandoned.dispose();
    if (gl.getError() !== gl.NO_ERROR) throw Error('Disposing with queued samples raised a WebGL error');
    return 'Two samples stay queued with the same image, and disposal is clean with work pending.';
}
