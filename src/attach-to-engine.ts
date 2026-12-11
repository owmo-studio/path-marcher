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
        execute?(frame: {elapsedTime: number}): void;
        destroy?(): void;
    }): void};
    inputsHandler: {bind(binding: {input: 'Escape'; keyAction: 'down'; command: {execute(): void}}): void};
    finishAndExport(): void;
    shutdown(): void;
}

export type AdapterOptions = Omit<RenderOptions, 'scene'>;

/** Attach after Engine.init() and before Engine.run(). The scene factory runs at startup. */
export function attachToEngine(engine: EngineHost, createScene: () => Scene, options: AdapterOptions) {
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
        execute({elapsedTime}) {
            if (renderer?.step(elapsedTime)) {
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
}
