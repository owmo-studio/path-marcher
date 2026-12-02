import { type RenderOptions, type Scene } from './path-marcher.js';
interface EngineHost {
    readonly canvas: HTMLCanvasElement;
    readonly config: {
        fitMode: string;
        width: number;
        height: number;
        devicePixelRatio: number;
        samples: number;
        logRenderInfo: boolean;
    };
    entityManager: {
        register(entity: {
            resize?(): void;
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
export type AdapterOptions = Pick<RenderOptions, 'tileSize' | 'progressive' | 'printView' | 'bounceLimits' | 'presentation'>;
/** Attach after Engine.init() and before Engine.run(). The scene factory runs at startup. */
export declare function attachToEngine(engine: EngineHost, createScene: () => Scene, options?: AdapterOptions): void;
export {};
