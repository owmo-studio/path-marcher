import { type RenderOptions, type Scene } from './path-marcher.js';
interface EngineHost {
    readonly canvas: HTMLCanvasElement;
    readonly config: {
        readonly renderMethod: 'offline' | 'realtime';
        readonly samples: number;
    };
    entityManager: {
        register(entity: {
            start?(): void;
            execute?(frame: {
                elapsedTime: number;
            }): void;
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
/** Attach after Engine.init() and before Engine.run(). The scene factory runs at startup. */
export declare function attachToEngine(engine: EngineHost, createScene: () => Scene, options: AdapterOptions): void;
export {};
