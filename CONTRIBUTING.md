# Working on Path Marcher

To use Path Marcher, read the [documentation](https://owmo-studio.github.io/path-marcher/). This file is
for changing the renderer, its tests or the documentation itself.

## Build and test

Run `npm ci` first.

| Command | What it does |
| --- | --- |
| `npm run dev` | Opens the test suite in your browser, on your GPU. Add `?case=unit-sphere` for one test. |
| `npm run test:browser` | Runs every test in headless Chromium with software WebGL, as CI does. |
| `npm run build` | Builds `dist/`. |

Commit `dist/` along with source changes, because installs from Git use it as it is. CI checks that it's
current. `/tests/lifecycle.html` checks teardown, cancellation and recovery on one WebGL context.

Note changes that users can see in `CHANGELOG.md` before you tag a version.

## Documentation

The site in `docs/` is plain HTML, and nothing in it goes into the package.

| Path | What it holds |
| --- | --- |
| `docs/pages/` | The text of each page |
| `docs/scenes/` | Every scene. The code on a page comes from the same file as its image. |
| `docs/assets/img/` | The final images |
| `docs/*.html` | Built pages. Don't edit these. |

| Command | What it does |
| --- | --- |
| `npm run docs:build` | Builds the pages. Run it after changing a page or a scene's code, and after changing the version. |
| `npm run docs:render` | Renders missing images. It measures the noise of each one first to choose the sample count. |
| `npm run docs:render -- --again fog-` | Renders every image whose name starts with `fog-` again. |

To add an image, add a scene to a file in `docs/scenes/` and place it on a page with `<shot name="…">`, or
`<demo name="…" title="…">` for one with a slider and code. Rendering all images takes most of a day on a
laptop. Pass `--samples 32 --scale 0.5 --out drafts` for quick drafts.

Keep the Performance and Troubleshooting sections general. Their advice should apply to any scene, not to one
example or material on the page.

## How the renderer behaves

These notes matter when you connect the renderer to another program.

**Canvas.** Set its size before creating the renderer, and use a WebGL 2 context of its own with
floating-point color buffers. `CONTEXT_ATTRIBUTES` keeps the finished image for capture, asks for the
fast GPU, and turns off antialiasing, depth and stencil. The renderer never uses those, and they can cost
several times the canvas memory at print sizes. Whoever calls `getContext` first decides the attributes.
Above its size limit, the browser quietly makes the drawing buffer smaller than the canvas, so `createRenderer`
compares the two and throws if it is smaller.

**Regions.** With `region`, the canvas shows one part of a larger image. The camera, the random numbers and the grain that
blends color steps count pixels in the whole image, so regions join without a seam. Their place reaches the shaders as
uniforms, never as constants: every region then runs the same program and rounds in the same way.

**Noise.** By default, blocks of 8 × 8 pixels stop once they are clean (`src/ts/adaptive-render.ts`). Every pixel takes
its samples in the usual order, so a block that stopped at 512 matches a render of 512 samples. In fog on a
Mac's GPU, a few paths go another way, most likely because the two shaders round differently. How it works:

- All blocks take 64 samples first, in short rounds so that the picture shows up soon. After each later round, a shader
  measures how much a block changed on screen, after `displayTransform`. From that follow the noise that is left and
  the samples that are missing. Single bright dots count for more than their share, or they would stay in "clean" blocks.
- A block counts as clean together with the ones around it. Judged alone, blocks that happened to look clean stopped too soon.
- The noisy blocks of the whole canvas are drawn side by side, as points in one texture. When few are left, each gets
  many places there and takes different samples in each. A draw takes as long as its longest path, so a small draw would leave
  the GPU idle. Drawing them in place took twice as long.
- While a round would skip less than 15% of its samples, all blocks take it, and whole tiles are drawn as on the plain
  path. Blocks side by side took up to 1.2 times as long for the same samples, in fog. The noise is still measured, so
  blocks stop as soon as it is worth it. Light beams in fog never get there, and take about as long as without the checks.
- The measurements come back through a buffer behind a fence. Waiting for them directly took 91% of the time in an early
  try.
- With `progressive: false`, each tile is judged by itself, so that nothing larger than a tile has to be kept. Regions are
  judged by themselves too. Blocks at their edges can then stop at other counts.
- `noiseThreshold: 0`, or no more `samples` than `minSamples`, takes the plain path below.

**Steps.** Each `step()` draws at most one tile, with one sample per pixel or up to `samplesPerDraw`, and
returns `true` once the image is ready to capture. Dispose the renderer when it finishes, stops early or
fails. If the canvas changes size, `step()` releases everything and throws, so create a new renderer.

**Order.** Tiles are 512 pixels wide by default. With `noiseThreshold: 0`, progressive rendering reaches 1, 2, 4 and 8 samples per
pixel, then adds up to 8 at a time. With `exportEvery`, all tiles also stop at each multiple of it. Two draws
stay queued so that the GPU doesn't wait between frames, and `onProgress` reports a sample when it's queued, not
when it's done.

**Several samples per draw.** With `noiseThreshold: 0` and `samplesPerDraw` above 1, rays march 64 steps at a time and a pixel starts its
next sample as soon as a path ends. GLSL variables that a scene keeps outside its functions then carry over from one
sample to the next, so set them again at bounce 0. The renderer times its draws and keeps each one under about a
quarter of a second. Scenes with fog always take one sample per draw. More than one lost the WebGL context there on
an M1 Pro, even with 128 pixel tiles, and nobody knows why yet.

**Random numbers.** Each pixel uses its own scrambled Sobol sequence, and each event in a path has a fixed
place in it. The pixel and the sample number decide every value, so tile size and order never change the
samples of a pixel.

**Bounces.** A path can hit up to 64 surfaces, including the first. After the fourth, dim paths may stop early,
which keeps the average brightness. A scatter in fog also counts as a hit.

**Rays.** A ray that reaches `maxDistance` shows the sky. One that runs out of steps first ends its path,
and other samples fill in the pixel. Surfaces lose accuracy far from the origin: about 1° at
50 to 100 units, and a few degrees past 200. A `maxDistance` above 200 widens the tolerances.

**Cell walls.** `nextCutFace` is for grids whose neighbors don't line up. Within `cutFaceReach` of a
surface, rays stop at every cell wall. A lower value is faster, but too low a value tears shapes. Tune it
by testing: render a spread of scenes at 15 and at lower values, and keep the lowest that matches, plus
some margin. OrthoMaps uses 8, which matched on all 46 artworks tested. `bounds` saves the
stops in the empty space around the shapes.

**Limits inside materials.** A walk through wax ends after 1,024 scatters or 8,192 distance checks, and one
through cloudy glass after 1,024 scatters. Only large, nearly white objects reach that, and they come out
slightly darker.

**With `@owmo/engine`.** `attachToEngine` from `@owmo/path-marcher/attach-to-engine` connects the renderer to
version 1.x of [`@owmo/engine`](https://github.com/owmo-studio/engine). Start the engine with
`renderMethod: 'offline'` and `samples: Infinity`, and give the real sample count to `attachToEngine`. It asks the
engine to export once the last tile is ready.
