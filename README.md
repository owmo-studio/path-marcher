# Path Marcher

A WebGL 2 path tracer that renders signed distance field scenes using ray marching.

## Getting started

Install the tested Git tag with npm.

```sh
npm install git+https://github.com/owmo-studio/path-marcher.git#baseline-7
```

```js
import {createRenderer, defineScene} from '@owmo/path-marcher';

const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl2', {preserveDrawingBuffer: true});
const scene = defineScene(); // Grey sphere, broad sun and sky.
const renderer = createRenderer(gl, {scene, samples: 32});

function draw(elapsedTimeMs) {
    if (renderer.step(elapsedTimeMs)) {
        renderer.dispose();
    } else {
        requestAnimationFrame(draw);
    }
}
requestAnimationFrame(draw);
```

Set the canvas backing size before creating the renderer. Use a dedicated WebGL 2
context with floating-point color buffers. Each tick draws at most one tile sample.
A completed step signals that the canvas is ready to capture. Dispose the renderer
on completion, cancellation, or error. If the drawing-buffer dimensions change,
`step()` releases the render resources and throws. Create a new renderer to
start a render at the new size.

Tiles default to 512 pixels per side (64 in the `baseline-4` release). To use
larger tiles, pass `tileSize: 1024` or another positive integer to `createRenderer`.
Progressive previews reach 1, 2, 4, and 8 samples per pixel, then add up to
8 samples per pixel per sweep until the render reaches its requested total.

Path Marcher uses per-pixel Owen-scrambled Sobol samples for pixel jitter, the
lens, surface directions, material-lobe selection, roulette, and subsurface
scattering. Each event has a fixed coordinate. The pixel and sample index
determine its value across tile sizes, traversal orders, and progressive sweeps.

By default a path can evaluate up to 64 surface hits, counting the camera’s
first hit as one. Russian roulette can first terminate the path after hit four.
The renderer collects emission at the final hit. Set `bounceLimits.maxSurfaceHits`
and `bounceLimits.rouletteDepth` to override these defaults. `samples` and both bounce limits must
be integers from 1 to 2,147,483,647. `createRenderer` throws for anything else.

Each ray segment marches up to 2,048 sphere-tracing steps and 128 scene units from
its origin. A segment that reaches the distance is a miss and samples the environment.
A segment that runs out of steps first ends its path as absorbed, and other samples fill
the pixel in. Grazing views that end too early, or scenes larger than the march
distance, can raise `marchLimits.maxSteps` (an integer from 1 to 2,147,483,647) and
`marchLimits.maxDistance` (a positive number of scene units).

Pass GLSL strings to `defineScene` to override any of the defaults.

| Option | GLSL function or setting |
| --- | --- |
| `map` | `SDF map(vec3 point)` returns signed distance and a material ID. |
| `surfaceMaterial` | `Material getMaterial(vec3 id, int steps, float facingRatio, vec3 point, vec3 normal)` builds on `newMaterial(id)`. |
| `environment` | `vec3 environment(vec3 direction)` returns linear RGB radiance on a miss. |
| `nextCutFace` | Optional `vec4 nextCutFace(vec3 point, vec3 direction)` supplies a cell-plane normal and forward distance for discontinuous geometry. |
| `camera` | Position, look-at point, focal length, sensor height, f-stop and optional orthographic scale. |

The package includes renderer GLSL, default display and full-image post passes,
and TypeScript declarations. Supply a display transform or post shader through
the renderer's `presentation` option.

## Host adapters

Adapters connect a host’s render loop and capture lifecycle to the renderer’s
`step()` and `dispose()` methods. With `@owmo/engine` 1.x, initialize an offline render
with `samples: Infinity`. Pass the finite samples-per-pixel target to the
adapter. It requests export when the last tile is ready for capture.

```ts
await engine.init({renderMethod: 'offline', samples: Infinity});
attachToEngine(engine, () => scene, {samples: 32});
await engine.run();
```

Import `attachToEngine` from `@owmo/path-marcher/attach-to-engine`. Supply
`onProgress` in its options for tile progress. Engine's optional
`consoleReporter.onExportComplete` reports the total duration.

## Development

Run `npm ci`, then `npm run dev` to open the full browser suite at
`/tests/materials.html`. Append `?case=unit-sphere` for a single check. The suite
uses self-contained material and geometry fixtures and requires hardware WebGL 2.
Open `/tests/lifecycle.html` to check repeated teardown, cancellation, and recovery
from partial setup failures on one WebGL context.
Run `npm run build` and commit the resulting `dist/` alongside source changes so
Git installations include the compiled ES modules, bundled GLSL, and declarations.
