import { type Renderer, type RenderOptions, type Scene } from './path-marcher.js';
interface EngineHost {
    readonly canvas: HTMLCanvasElement;
    readonly config: {
        readonly renderMethod: 'offline' | 'realtime';
        readonly samples: number;
    };
    entityManager: {
        register(entity: {
            start?(): void;
            execute?(): void;
            destroy?(): void;
        }): void;
    };
    inputsHandler: {
        bind(binding: {
            input: 'Escape';
            keyAction: 'down';
            command: {
                execute(): void;
            };
        }): void;
    };
    finishAndExport(): void;
    shutdown(): void;
}
export type AdapterOptions = Omit<RenderOptions, 'scene'>;
export interface AttachedRenderer {
    /** The renderer, from the engine's start until it shuts down. Use it in engine.export to read the passes or replace the picture. */
    readonly renderer: Renderer;
}
/** Attach after Engine.init() and before Engine.run(). The scene factory runs at startup. */
export declare function attachToEngine(engine: EngineHost, createScene: () => Scene, options?: AdapterOptions): AttachedRenderer;
export {};
