import {createRenderer, type Renderer, type RenderOptions, type Scene} from './path-marcher.js';

// Host capabilities used by the @owmo/engine adapter.
interface EngineHost {
    readonly canvas: HTMLCanvasElement;
    readonly config: {
        readonly renderMethod: 'offline' | 'realtime';
        readonly samples: number;
    };
    entityManager: {register(entity: {
        start?(): void;
        execute?(): void;
        destroy?(): void;
    }): void};
    inputsHandler: {bind(binding: {input: 'Escape'; keyAction: 'down'; command: {execute(): void}}): void};
    finishAndExport(): void;
    shutdown(): void;
}

export type AdapterOptions = Omit<RenderOptions, 'scene'>;

export interface AttachedRenderer {
    /** The renderer, from the engine's start until it shuts down. Use it in engine.export to read the passes or replace the picture. */
    readonly renderer: Renderer;
}

/** Attach after Engine.init() and before Engine.run(). The scene factory runs at startup. */
export function attachToEngine(engine: EngineHost, createScene: () => Scene, options: AdapterOptions = {}): AttachedRenderer {
    let renderer: Renderer | undefined;
    const pixel = new Uint8Array(4);
    // With runWhenHidden, the engine lets the ticks of a hidden page follow each other without a pause. Reading a pixel returns
    // once the GPU has finished what is queued, so the page waits there instead of asking again and again whether a draw is done.
    function waitForGPU() {
        const gl = engine.canvas.getContext('webgl2');
        if (!gl || gl.isContextLost()) return;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    }

    engine.entityManager.register({
        start() {
            if (engine.config.renderMethod !== 'offline') {
                throw Error("attachToEngine renders offline. Initialize the engine with renderMethod: 'offline'");
            }
            if (engine.config.samples !== Infinity) {
                throw Error('Initialize the offline engine with samples: Infinity. maxSamples in attachToEngine sets how many a pixel gets');
            }
            renderer = createRenderer(engine.canvas, {...options, scene: createScene()});
        },
        // The engine has a loop of its own, and reads the passes in engine.export after the render, so render() doesn't fit here.
        execute() {
            if (!renderer) return;
            if (renderer.step()) engine.finishAndExport();
            else if (document.visibilityState === 'hidden') waitForGPU();
        },
        destroy() {
            renderer?.dispose();
        },
    });
    engine.inputsHandler.bind({
        input: 'Escape',
        keyAction: 'down',
        command: {execute: () => engine.shutdown()},
    });
    return {
        get renderer() {
            if (!renderer) throw Error('The renderer is created when the engine starts');
            return renderer;
        },
    };
}
