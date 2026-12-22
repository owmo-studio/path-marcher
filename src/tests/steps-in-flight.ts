import {createRenderer} from '../path-marcher.js';
import {completeRender} from './complete-render';

// Queuing more tile samples must change neither the image nor the order of progress reports.
export async function testStepsInFlight(gl: WebGL2RenderingContext) {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const render = async (stepsInFlight?: number) => {
        const progress: string[] = [];
        const renderer = createRenderer(gl, {
            samples: 6, tileSize: 16, stepsInFlight,
            onProgress: ({sweep, tileIndex, sample}) => progress.push(`${sweep}/${tileIndex}/${sample}`),
        });
        try {
            renderer.step();
            const queued = progress.length;
            await completeRender(renderer);
            const rgba = new Uint8Array(width * height * 4);
            gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
            return {rgba, progress, queued};
        } finally {
            renderer.dispose();
        }
    };
    const reference = await render();
    if (reference.queued !== 1) throw Error(`The default queued ${reference.queued} samples in one step`);
    // 8 exceeds what is left near the end of the schedule.
    for (const count of [1, 2, 3, 8]) {
        const {rgba, progress, queued} = await render(count);
        if (queued !== count) throw Error(`stepsInFlight ${count} queued ${queued} samples in one step`);
        if (progress.join() !== reference.progress.join()) throw Error(`stepsInFlight ${count} changed the schedule`);
        if (!rgba.every((v, i) => v === reference.rgba[i])) throw Error(`stepsInFlight ${count} changed the image`);
    }
    // More queue slots than samples, then disposal with work still pending.
    const short = createRenderer(gl, {samples: 1, tileSize: Math.max(width, height), stepsInFlight: 8});
    await completeRender(short);
    short.dispose();
    const abandoned = createRenderer(gl, {samples: 6, tileSize: 16, stepsInFlight: 4});
    abandoned.step();
    abandoned.dispose();
    if (gl.getError() !== gl.NO_ERROR) throw Error('Disposing with queued samples raised a WebGL error');
    for (const value of [0, 9, 1.5, NaN, Infinity]) {
        let message = '';
        try { createRenderer(gl, {samples: 1, stepsInFlight: value}).dispose(); } catch (error) { message = String(error); }
        if (!/stepsInFlight must be an integer from 1 to 8/.test(message)) throw Error(`Accepted stepsInFlight ${value}`);
    }
    return 'Queues of 1, 2, 3 and 8 gave the same image and schedule, and disposed cleanly with work pending.';
}
