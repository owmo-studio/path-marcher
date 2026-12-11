import type {Renderer} from '../path-marcher.js';

// WebGL updates fence status only between tasks, so yield until the final fence signals.
export async function completeRender(renderer: Renderer, timeoutMs = 60_000) {
    const deadline = performance.now() + timeoutMs;
    while (!renderer.step(0)) {
        if (performance.now() > deadline) throw Error('Render did not complete');
        await new Promise(resolve => setTimeout(resolve, 0));
    }
}
