import {createRenderer, type Renderer, type RenderOptions, type RenderProgress, type Scene} from './path-marcher.js';

// Host capabilities used by the @owmo/engine adapter.
interface EngineHost {
    readonly canvas: HTMLCanvasElement;
    readonly config: {
        samples: number;
        logRenderInfo: boolean;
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

export type AdapterOptions = Pick<RenderOptions, 'tileSize' | 'progressive' | 'printView' | 'bounceLimits' | 'presentation'>;

/** Attach after Engine.init() and before Engine.run(). The scene factory runs at startup. */
export function attachToEngine(engine: EngineHost, createScene: () => Scene, options: AdapterOptions = {}) {
    const {progressive = true} = options;
    let renderer: Renderer | undefined;
    let restoreConfig: (() => void) | undefined;

    function logProgress(progress: RenderProgress) {
        const {sample, samplesPerTile, tileIndex, tileCount, sweep, totalSweeps, sweepStart, sweepEnd} = progress;
        const range = sweepStart === sweepEnd ? String(sweepEnd) : `${sweepStart}–${sweepEnd}`;
        const phase = progressive ? `Sweep ${sweep}/${totalSweeps} (samples ${range})` : 'Serial';
        console.log(`Render > ${phase} | tile ${tileIndex + 1}/${tileCount} | ${sample}/${samplesPerTile} samples per pixel`);
    }

    engine.entityManager.register({
        start() {
            const {samples, logRenderInfo} = engine.config;
            const scene = createScene();
            const gl = engine.canvas.getContext('webgl2', {preserveDrawingBuffer: true});
            if (!gl) throw Error('GL context could not be initialized');
            renderer = createRenderer(gl, {...options, scene, samples, onProgress: logRenderInfo ? logProgress : undefined});
            // The renderer counts samples per pixel. Engine supplies ticks until the final GPU fence signals.
            restoreConfig = () => {
                engine.config.samples = samples;
                engine.config.logRenderInfo = logRenderInfo;
                restoreConfig = undefined;
            };
            engine.config.samples = Infinity;
            engine.config.logRenderInfo = false;
        },
        execute({elapsedTime}) {
            if (renderer?.step(elapsedTime)) {
                restoreConfig?.();
                engine.finishAndExport();
            }
        },
        destroy() {
            restoreConfig?.();
            renderer?.dispose();
        },
    });
    engine.inputsHandler.bind({
        input: 'Escape',
        keyAction: 'down',
        command: {execute: () => engine.shutdown()},
    });
}
