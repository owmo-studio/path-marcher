# Working on Path Marcher

To use Path Marcher, read the [documentation](https://owmo-studio.github.io/path-marcher/). This file is
for changing the renderer, its tests or the documentation itself.

## Workflow

- **Standalone change:** branch from `main` and open a pull request (PR) back to `main`.
- **Coordinated release:** the release owner creates `release/<version>` from `main` before feature work starts.
  Check the [milestone](https://github.com/owmo-studio/path-marcher/milestones) and any linked issue first.
  The milestone names the owner, lists what ships (including work without issues) and gives the default PR target.
  Branch from that release branch and open your PR back to it unless the issue says otherwise.

Use a short branch name starting with `feature/`, `fix/`, `refactor/`, `experiment/`, `docs/` or `chore/`.
Keep each PR focused. Link the issue if there is one, explain why the change is needed and say how you checked it.
Review the diff against the target branch and check CI before and after merging.

The release owner opens one draft PR from the release branch to `main` for combined checks. Once the planned
work is in, stabilisation begins: only fixes, release preparation and documentation go into the release branch.
The owner sets the version, finalises the changelog and accounts for any changes on `main`. Merging to `main`
publishes the documentation, so get release approval before merging. Recheck the merged result if it differs
from what was tested. The owner tags the exact verified revision, publishes the release, checks the published
install and retires the release branch.

## Build and test

Run `npm ci` first. Start with the smallest test that covers your change.

| Command | What it does |
| --- | --- |
| `npm run dev` | Opens the test suite in your browser, on your GPU. Add `?case=unit-sphere` for one test. |
| `npm run test:browser` | Runs every test in headless Chromium with software WebGL, as CI does. |
| `npm run build` | Builds `dist/`. |
| `npm run test:sdf` | Checks the built SDF package and its cell lists on the CPU. Build first. |

CI runs on PRs and pushes to `main` and `release/*`. To repeat its checks after `npm ci`:

```sh
npm run build
npm run test:sdf
git diff --exit-code -- dist
npx playwright install --with-deps chromium
npm run test:browser
```

Commit `dist/` along with source changes, because installs from Git use it as it is.
`/tests/lifecycle.html` checks teardown, cancellation and recovery on one WebGL context.

Before a release that changes the renderer, build `dist/` and run the [hardware stress test](stress/README.md)
separately from CI. For hardware WebGL checks, use a dedicated browser with an external timeout, release
resources and close the browser when done.

Record user-visible changes under Unreleased in `CHANGELOG.md`. Until that section gets a version number,
the documentation installs the newest code instead of a version. The command in `README.md` needs its tag by hand.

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
| `node scripts/draw-pitch-tests.mjs` | Draws the pitch test pages for Lenticulars. |

Each page needs a card with a render on `docs/pages/index.html`, in the order of the menu,
except the pages under Adapters.

To add an image, add a scene to a file in `docs/scenes/` and place it on a page with `<shot name="…">`, or
`<demo name="…" title="…">` for one with a slider and code. Rendering all images takes most of a day on a
laptop. Pass `--samples 32 --scale 0.5 --out drafts` for quick drafts.

Performance and Troubleshooting come last on a page, in that order. Keep them general: their advice should apply
to any scene, not to one example or material on the page.

## How the renderer behaves

These notes matter when you connect the renderer to another program.

**Canvas.** `createRenderer` makes the WebGL 2 context itself (`src/ts/context.ts`). It keeps the finished image for
capture, asks for the fast GPU, and has no antialiasing, depth or stencil. The renderer never uses those, and they can cost
several times the canvas memory at print sizes. Whoever calls `getContext` first decides the attributes, so a canvas whose
context doesn't keep the image gives an error. The canvas must be set to its size before, unless `region` or `stereo` do
that. Above its size limit, the browser quietly makes the drawing buffer smaller than the canvas, so `createRenderer`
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
- `noiseThreshold: 0`, or no more `maxSamples` than `minSamples`, takes the plain path below.

**Steps.** `render()` calls `step()` once a frame until the image is ready to capture, then releases everything. In a hidden
tab, where the browser gives no frames and slows timers down, it waits for the GPU itself between steps. For that it clears
and reads a pixel of its own: on Metal, reading a pixel of the canvas returns at once, as does `gl.finish()`. A program with a loop of its own can call `step()` itself
until it returns `true`, and has to dispose the renderer when it finishes, stops early or fails. If the canvas changes
size, `step()` releases everything and throws, so create a new renderer.

**Order.** Tiles are 512 pixels wide by default. With `noiseThreshold: 0`, progressive rendering reaches 1, 2, 4 and 8 samples per
pixel, then adds up to 8 at a time. With `exportEvery`, all tiles also stop at each multiple of it. Two draws
stay queued so that the GPU doesn't wait between frames, and `onProgress` counts a sample when it's queued, not
when it's done.

**Random numbers.** Each pixel uses its own scrambled Sobol sequence, and each event in a path has a fixed
place in it. The pixel and the sample number decide every value, so tile size and order never change the
samples of a pixel.

**Bounces.** A path can hit up to 64 surfaces, including the first (`maxBounces`). After the fourth (`minBounces`), dim
paths may stop early, which keeps the average brightness. A scatter in fog also counts as a hit.

**Rays.** A ray that reaches `maxDistance` shows the sky. One that runs out of steps first ends its path,
and other samples fill in the pixel. Surfaces lose accuracy far from the origin: about 1° at
50 to 100 units, and a few degrees past 200. A `maxDistance` above 200 widens the tolerances.

**Cell walls.** `nextCellWall` is for grids whose neighbors don't line up. Within `cellWallReach` of a
surface, rays stop at every cell wall. A lower value is faster, but too low a value tears shapes. Tune it
by testing: render a spread of scenes at 15 and at lower values, and keep the lowest that matches, plus
some margin. OrthoMaps uses 8, which matched on all 46 artworks tested. `bounds` saves the
stops in the empty space around the shapes.

**Limits inside materials.** A walk through wax ends after 1,024 scatters or 8,192 distance checks, and one
through cloudy glass after 1,024 scatters. Only large, nearly white objects reach that, and they come out
slightly darker.

**With `@owmo/engine`.** See the [adapter guide](https://owmo-studio.github.io/path-marcher/engine.html) for setup
and examples. The engine has its own loop and reads passes in `engine.export`, so `attachToEngine` uses `step()`
instead of `render()`. It asks the engine to export once the last tile is ready. With `runWhenHidden: true`, the
engine ticks without a pause in a hidden tab, so the adapter waits for the GPU after each step there.

**Old names.** Settings and GLSL that were renamed give an error with the new name (`src/ts/old-names.ts`). Add an entry
there when a name changes, because a setting that nobody reads would do nothing, without a word.
