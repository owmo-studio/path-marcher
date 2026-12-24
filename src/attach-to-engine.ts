import {CONTEXT_ATTRIBUTES, createRenderer, type Renderer, type RenderOptions, type Scene} from './path-marcher.js';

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
export function attachToEngine(engine: EngineHost, createScene: () => Scene, options: AdapterOptions): AttachedRenderer {
    let renderer: Renderer | undefined;

    engine.entityManager.register({
        start() {
            if (engine.config.renderMethod !== 'offline') {
                throw Error("attachToEngine renders offline. Initialize the engine with renderMethod: 'offline'");
            }
            if (engine.config.samples !== Infinity) {
                throw Error('Initialize the offline engine with samples: Infinity and pass the finite sample count to attachToEngine');
            }
            const scene = createScene();
            const gl = engine.canvas.getContext('webgl2', CONTEXT_ATTRIBUTES);
            if (!gl) throw Error('GL context could not be initialized');
            renderer = createRenderer(gl, {...options, scene});
        },
        execute() {
            if (renderer?.step()) {
                engine.finishAndExport();
            }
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
