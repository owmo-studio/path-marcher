# Changelog

Install a version with `npm install git+https://github.com/owmo-studio/path-marcher.git#<tag>`.

## Unreleased

- **Compatibility:** We still aim to keep existing scenes working, but no longer guarantee that every 1.x
  release will do so. Minor releases can include breaking changes. We document what changed and how to
  update your scene, including when the same inputs produce a different image.

- **Fixed** panorama directions on the sideways axis. On affected GPUs, rays with `z == 0`
  could sample the opposite side of the photo. No scene changes are needed.

- **Breaking:** omit `scene.touchingGlass: true` (contact tracing stays on by default). Replace
  `touchingGlass: false` with `disableContactTracing: true`. Without tracing, transmission across
  touching or overlapping surfaces can lose material transitions. This setting does not control map optimisation.

- **Breaking:** use `imageUV()` in place of `placeInImage()`. Coordinates still cover the full picture
  from the lower left. Replace `pow2(x)` with `x * x`, and `dot2(v)` or `lenSQ(v)` with `dot(v, v)`.
  Supply `fOpUnionStairs` and `opUnionStairs` in artwork that needs a stepped union; the former
  [definitions and credits](https://github.com/owmo-studio/genart-orthomaps/issues/16) belong with the artwork.

- **Added** automatic map optimisation for large bounded unions and smooth union chains. Use
  `optimizeMap: false` to compare with exhaustive evaluation, `sdf.enableMapOptimization` or
  `sdf.disableMapOptimization` for local overrides, and `onOptimizationReport` for decisions.
  Large runs use a nearest-filtered 2D `rgba32f` texture in both modes to preserve single precision.
  Hard unions can skip an entire indexed group of built-in shapes when its enclosing box
  cannot beat the current surface. Packed smooth unions copy the winning distance and
  material exactly outside the blend, avoiding small rounding differences when pruning.

- **Added** optional scene composition: import `* as sdf` from `@owmo/path-marcher/sdf` and pass
  `sdf.compile({geometry, getMaterial, ...})` as the scene. Shapes, custom fields, Boolean operations,
  material overrides, transforms, mirrors and repetitions compile to a normal map. Handwritten maps
  need no builder. The SDF library adds `sdTorus`, `opSubtract`, `opSubtractSmooth` and `SDFBounds`;
  rename local definitions with the same signatures.

- **Added** `exposure` in stops. `1` doubles the light before `displayTransform`, `-1` halves it, and the default of `0`
  keeps the same picture. The noise check includes exposure. Debug views and the light in render passes stay unscaled.
  Use `renderer.present(beauty, {exposure: 1})` to try another exposure without rendering again.
- **Added** `scene.samplingTargets` to aim some bounces at a rectangle, sphere or tube without adding light or
  geometry. Use it for a lens, an opening or a glowing shape. Listing the shape in `lights` without `emission`
  still works.

## 1.0.0

The first stable version. The versions before it were first released as 1.0.0 to 1.6.1 and are now called
0.0.0 to 0.6.1. Their code is the same, so their `package.json` still has the old number.

Clearer names and defaults that need no setup, so existing scenes have to change. Every old name gives an error that says what to
use now. With the old defaults set in a scene, its pictures stay the same.

```js
const renderer = createRenderer(canvas, {scene});
await renderer.render();
```

- **Changed** `createRenderer`, which takes the canvas instead of a WebGL context. It makes the context itself, and sets the
  size of the canvas for `region` and `stereo`. `CONTEXT_ATTRIBUTES` is gone.
- **Added** `render()`, which renders to the end, cleans up and returns the passes. `step()` and `dispose()` are now only for
  programs with a loop of their own, such as `@owmo/engine`. `dispose()` also stops `render()` early, which then rejects with
  an error named `AbortError`.
- **Changed** these names:

  | Before | Now |
  | --- | --- |
  | `samples` | `maxSamples` |
  | `bounceLimits: {rouletteDepth, maxSurfaceHits}` | `minBounces`, `maxBounces` |
  | `presentation: {displayTransform, postShader}` | `displayTransform`, `postShader` |
  | `marchLimits` | `rayMarching` |
  | `marchLimits.cutFaceReach` | `rayMarching.cellWallReach` |
  | `defines: {DEBUG_DRAW_NORMALS: true}` | `debugView: 'normals'`, and the same for `matIDs`, `facing`, `steps` and `exhausted` |
  | `DEBUG_DRAW_STITCH` | `debugView: 'tiles'` |
  | `surfaceMaterial` in the scene | `getMaterial` |
  | `nextCutFace` in the scene | `nextCellWall` |
  | `newMaterial(hit.matID)` | `newMaterial()` |
  | `MAX_DIST` in GLSL | `MAX_DISTANCE`, like the setting `maxDistance` |
  | `mat.specularTint` | `mat.specularColor` |
  | `mat.absorptionCoefficient` | `mat.absorption` |
  | `mat.albedo` as the color of glass | `mat.transmissionColor` |
  | `radiance` of a light | `emission` |
  | `center`, `u`, `v` of a rect light | `position`, `lookAt`, `width`, `height` |
  | `direction`, `angle` of a spot | `lookAt`, `spread` |

- **Changed** these defaults. A scene that relied on an old one has to set it to look the same.

  | Setting | Before | Now |
  | --- | --- | --- |
  | `mat.ior` | 1, without reflections | 1.5, like plastic and glass |
  | `mat.clearcoatRoughness` | 0.3 | 0.03 |
  | `mat.sheenRoughness` | 0.1 | 0.5 |
  | `mat.specularColor`, `mat.sheenColor` | `vec3(0)`, which meant white | `vec3(1)`. Black now means black. |
  | `mat.absorptionCoefficient`, now `mat.absorption` | 0.01 | 1, with a `transmissionColor` of `vec3(1)`, which is clear |

- **Added** an error for a setting that doesn't exist, such as a misspelled `maxSample` or `fstop`. It names the closest setting and
  lists the ones there are. Before, such a setting did nothing, without a word.
- **Changed** how glass gets its color. White light now has exactly the `transmissionColor` after 1 / `absorption` scene units
  of glass, as in glTF and OpenPBR, and a channel at 0 lets no light through. Before, glass stayed paler than its color. A scene
  keeps its look with `exp(c - 1)` for each channel `c` of the old color: 0.25 becomes 0.472.
- **Changed** settings that were required and are now optional: `maxSamples` (1,024), all camera settings, and the `angle` of a sun
  (0.53, like the real one).
- **Changed** `onProgress`, which now gives only `done`, the share of the render that is done, and `sweeps`, roughly how many times
  the render has gone over the whole image.
- **Removed** `printView`, because `stereo` renders all views at once, and `samplesPerDraw`, because `noiseThreshold` saves more
  time. Also `defineScene`, the `DEFAULT_…` constants, the form of `getMaterial` with five arguments, and `roughnessX` and
  `roughnessY` of a material, which the renderer kept there for its own use.
- **Changed** how samples are spent. Clean parts of an image now stop early, and the time goes to the noisy parts, so `maxSamples`
  is the most that a pixel gets, and `samples` in the render passes is the most that any pixel has. Artworks look the same and
  usually render faster, but don't match older renders pixel for pixel. `noiseThreshold: 0` gives every pixel all samples, as
  before. Where hardly anything would stop, such as with light beams in fog, the image renders that way by itself.
- **Added** `noiseThreshold`, how much noise may be left. The default of 1 suits most scenes, 0.5 leaves half the noise and 2 is
  faster. `minSamples` sets the fewest samples per pixel, and `readNoise()` tells where the samples went.
- **Added** `stereo`, a stereo camera that renders every view of a scene at once. `layout` picks a side-by-side image for 3D
  TVs, a quilt for Looking Glass displays, or a finished lenticular print that matches a lens sheet. Depth of field and
  orthographic cameras work in every view. `stereoSize` gives the size of the canvas, and `createStereoFile` saves a PNG
  with the size or the name that the printer or display needs.
- **Changed** a camera that looks straight down. It showed the picture upside down, compared with a camera that tilts down
  almost that far. Now x goes to the right and -z is at the top, as it does for the tilted camera.
- **Added** `focusAt` to the camera, the point to focus on. `lookAt` still aims the camera, so the focus can sit anywhere in
  the frame without changing the framing. Without `focusAt`, the camera focuses on `lookAt` as before.
- **Added** `region`, which renders one part of a larger image, for images that are too large for one canvas or one computer.
  Regions join without visible edges, and with `noiseThreshold: 0` into exactly the image of one full render. `listRegions`
  divides an image into columns and rows, and `npx join-regions` joins their PNG files. Without `region`, nothing changes.
- **Added** `placeInImage()` to `displayTransform` and `postShader`, the place in the image from 0 to 1, for effects such as a
  vignette.
- **Added** `exportEvery` and `onExport`, which hand over the render passes every so many samples during a render, such as
  for a denoiser. The finished picture stays the same, and nothing changes without them.
- **Added** light from 360° photos. `loadTexture` now loads `.hdr` files, and `readPanorama(photo, direction)` reads one in
  `environment`. The renderer finds the bright parts of a photo by itself, so rooms and studios with many lamps stay
  clean too.
- **Added** `isCameraRay` for `environment`, which is true for what the camera sees directly. The sky can then light the
  scene without being the background.
- **Fixed** `render()` in a tab that isn't shown, where it took about 15 times as long. A hidden page gets no frames and only
  one timer a second, so the render now waits for the GPU itself there. It also goes on as soon as a slow `onExport` is done.
- **Fixed** a render through `attachToEngine` in a hidden tab, which `@owmo/engine` 1.3.1 keeps going with
  `runWhenHidden: true`. The page asked about 100,000 times a second whether the GPU had finished. It now waits for the GPU
  there, as `render()` does.
- **Fixed** a rect light that shines straight up or down and turned by 90 degrees. It happened when its `position` and
  `lookAt` differed by a rounding error, as `0.1 + 0.2` and `0.3` do. Its width now stays along x.

## 0.6.1

- **Fixed** slow renders of glass in grids with `nextCutFace`, up to about 16 times slower than with `touchingGlass: false`.
  It happened where a material ID changes gradually within a glass shape, such as with height. Every cell wall then
  counted as the start of a new shape. Glass in such shapes could also miss a real contact at a cell wall and take on the
  wrong tint. Shapes with one ID per cell render as before.
- **Fixed** pictures with the wrong size and proportions from a canvas larger than the browser allows. `createRenderer` now
  throws an error that names both sizes.

## 0.6.0

Glass shows what touches it, without a gap. Detailed scenes render faster, most of all grids with `nextCutFace`, and a
render can be split into its light and saved as one EXR file. Pictures stay the same, apart from glass that touches
something and the changes under **Fixed**.

- **Added** light passes: `background`, `emission`, `volume`, `diffuse`, `specular` and `transmission`. They add up to
  `beauty`.
- **Added** the pass `alpha`, the share of a pixel that a surface covers.
- **Added** `@owmo/path-marcher/save-passes`, which writes all passes of a render to one OpenEXR file, also tile by
  tile for large prints.
- **Added** `renderer.renders`, the number of renders that the passes take. It's more than 1 where the GPU can't write
  all the light at once.
- **Added** `bounds` to the scene, a box that contains every shape. Rays skip the space outside it, which makes
  grids with `nextCutFace` up to about 1.4 times as fast.
- **Added** `samplesPerDraw`. With 8, detailed shapes render up to about 1.3 times as fast, and glass gains less. Very
  simple scenes and rooms with many lamps get slower, so it's 1 by default. Scenes with fog always use 1.
- **Added** `marchLimits.longerSteps`, which lets rays try longer steps. It's off by default, because deformed shapes
  can lose thin parts and edges.
- **Added** glass that shows what touches it: a floor it stands on, a drink inside it, an object set in it, or a cell
  wall that cuts it. This used to need a gap of 0.01, or it came out black. It works for shapes that `opUnion` joins,
  without changing the scene. Where two shapes overlap, the second one now replaces the first. Scenes with glass take
  about 1.1 to 1.3 times as long, and look the same where nothing touches the glass. `touchingGlass: false` in the scene
  turns it off.
- **Faster** scenes with `nextCutFace`, by about 1.4 to 1.5 times without changing anything. Rays read `map` once at
  most cell walls instead of twice.
- **Fixed** rough plastics and rough clear coats losing light. Seen head-on, a white surface with an `ior` of 1.5
  returned 98% of its light at `roughness` 0.6 and 92% at 1.0, and less at a higher `ior`. Now it returns all of
  it, so these materials look slightly brighter, by up to 8% at an `ior` of 1.5. Smooth materials, bare metals,
  glass, and materials without an `ior` or `clearcoat` render as before.
- **Fixed** light wax rendering darker than its `subsurfaceColor`. A thick body with a color of 0.9 returned 87% of its
  light, and pure white 93%. Now they return 90% and 96%. Colors up to 0.8 change by less than 1%.
- **Fixed** a black line at the horizon with the camera close to a large floor, or with a high `maxDistance`. Rays
  almost along the floor ran out of steps just above it, and now they land on it. Mirror-like floors can still need
  more `maxSteps`.
- **Fixed** materials with a `transmission` between 0 and 1 losing light and rendering with bright dots. A white polished
  ball with a `transmission` of 0.2 returned 87% of its light, and now returns all of it with far less noise. Strong
  colors get darker and richer. Full glass and materials without `transmission` render as before.
- **Fixed** brushed metal rendering too dark. A white metal with a `roughness` of 0.35 and an `anisotropy` of 0.8 returned
  about 91% of its light seen head-on, and now returns 95%. Metals without `anisotropy` render as before.
- **Fixed** metal going dark where a pattern pushes its `roughness` above 1. Values outside 0 to 1 now count as 0 or 1. It
  returned about half its light at 1.3.
- **Fixed** very milky glass rendering too dark. With a `cloudiness` of 60, a slab one unit thick lost 9% of its light, and
  too little came through. Now it loses none. Glass that light scatters in less than about 250 times renders as before.
- **Fixed** thin lines on surfaces that use `snoise`, most of all polished ones. The noise jumped slightly between two
  cells, and now it's smooth. Its pattern keeps its size, strength and place, but shapes and textures made with it change
  a little. To keep an old artwork exactly as it was, stay on the version it was made with.

## 0.5.0

**Scenes with fog render darker.** Light now scatters once in fog by default. To keep the previous result, set
`maxScatters: 64` in `fog`.

- **Added** the [documentation](https://owmo-studio.github.io/path-marcher/), with explanations, a gallery of
  materials and lighting setups, and a reference of all settings. It replaces the guides in the README.
- **Added** `maxScatters` to `fog`, the maximum number of times a path can scatter in fog.
- **Changed** the default number of scatters in fog to 1. This removes most of the bright dots around lights and
  beams, and each sample is faster. Haze is about 2% darker, fog in daylight 20 to 40%, and very thick fog more
  than 50%. For fog in daylight, set `maxScatters` to 4, or to 8 for very thick fog.
- **Changed** the default material to the `getMaterial(Hit hit)` form. The result is the same, and scenes that
  use the older form still work.
- **Reduced noise** in fog. Thin fog and light beams need about half the render time for the same noise level, and
  thick fog about three quarters. The glow around lights and very thin haze take as long as before. Average
  brightness doesn't change. Scenes without `fog` render as before.
- **Fixed** visible steps in smooth backgrounds, caused by the 256 brightness levels of the canvas. The output is
  now dithered, which changes a color by at most one level. Colors that the canvas can show exactly, such as pure
  black, don't change. PNG files of images with little noise get larger. `beauty` and the other passes don't change.

## 0.4.0

Scenes can use data made elsewhere, renders can hand over more than a picture, and many materials have less
grain. Existing artworks work without changes. Where a scene uses something listed under **Less grain**, its
pixels change but its average brightness doesn't.

- **Added** `textures` to the scene, for 2D and 3D data that scene code reads by name, such as a photo, a
  scan or a simulation. Scenes without `textures` render as before.
- **Added** `@owmo/path-marcher/load-textures`, which loads PNG and raw files as scene textures. `framePath`
  picks the right file from a numbered sequence, so each frame of an animation can use its own.
- **Added** `surfaceNormal` to the scene, and the `measureNormal` helper, for clean highlights on shapes made
  from stored data. Scenes without `surfaceNormal` render as before.
- **Added** render passes. List them in `passes` and read them with `readPasses()`: `beauty` is the full render
  before the artwork's finish, in linear light. `albedo`, `normal` and `averageDepth` describe the surface that
  the camera sees first. All are off by default.
- **Added** `aovs` to the scene, for passes of its own under any label, such as a mask. A render can hold up to
  four numbers a pixel of them, such as one color and one value.
- **Added** `present()`, which shows a `beauty` pass that was changed outside the renderer, with the artwork's
  own finish. Together with `passes`, this allows denoising and grading.
- **Added** `onTile`, which hands over each tile's passes as it finishes. With `progressive: false`, large
  prints then need no full-size images on the GPU for them.
- **Changed** `attachToEngine` to return an object that gives access to its `renderer`.
- **Less grain:** wax, skin and other materials with `subsurface` now check `lights` from inside the body.
  In a studio with panel lights they need a quarter to a third of the render time for the same quality. Average
  brightness stays the same. Scenes without `subsurface` or without `lights` render exactly as before.
- **Less grain:** light leaving glass with some `roughness` now checks `lights` too. In tests, a small lamp
  behind it needed 14 to 50 times fewer samples for the same quality, a spot or sun about half as many, and a
  large panel about the same as before. Average brightness stays the same. Smooth glass renders exactly as before.
- **Less grain:** depth of field (`fStop`) now spreads its samples evenly over the lens. Small lamps far out of
  focus used to break up into a pattern of dots that more samples hardly removed. In a test with 13 such
  lamps, 256 samples now look cleaner than 1,024 did. Pictures without depth of field render exactly as before.
- **Less grain:** `sheen` no longer leaves scattered bright dots. A satin ball in a studio now needs about half
  to a third as many samples for the same quality. Average brightness stays the same. Materials without `sheen`
  render exactly as before.
- **Less grain:** very rough metal (`metallic` 1, `roughness` above about 0.8) leaves far fewer bright dots in
  corners. At `roughness` 1 it needs about half as many samples for the same quality. Average brightness stays
  the same. Materials with `metallic` below 1 render exactly as before.
- **Less grain:** metal, glass and wax now check a light even when only an edge of it is above their surface.
  This removes bands of grain where a light sets behind a curve. Brushed steel in a studio needs about a fifth
  fewer samples. Average brightness stays the same.

## 0.3.0

Lights, fog, milky glass and rainbow colors, plus brighter rough metals and rough glass.

**Existing artworks need a small change:** rough and shiny materials look different until you convert
them. `roughness` and `clearcoatRoughness` now use the same scale as Blender and glTF, which square the
number. Values between 0 and 1 look shinier than before. To keep a look, replace each value with its square
root, or write `mat.roughness = sqrt(0.3);`:

| Before | 0.05 | 0.1 | 0.2 | 0.3 | 0.5 | 0.8 |
| --- | --- | --- | --- | --- | --- | --- |
| **Now** | 0.22 | 0.32 | 0.45 | 0.55 | 0.71 | 0.89 |

If a scene mixes the `roughness` of several materials, mix the old values first and take the square root
last. The defaults changed from 0.5 to 0.7 and from 0.1 to 0.3, which look the same as before.
`sheenRoughness` keeps its scale.

- **Added** `lights` to the scene: `sphere`, `rect`, `tube`, `spot` and `sun`. With `radiance`, the
  renderer draws the light and checks it directly at each surface, so small lights stay clean. Without
  it, the entry aims bounces at a sun or glowing shape that the scene draws, which cuts grain for about
  the same render time. Neither changes average brightness. The camera doesn't see lights with
  `radiance` unless they set `visible: true`. Reflections always do. `feather` fades any of them toward
  its edge, and `rounded` rounds the corners of a `rect` or the ends of a `tube`. `spread` focuses a `rect`
  or a `tube`, down to a straight column of light. Scenes without `lights` render as before, apart from
  rounding.
- **Less grain:** when `environment` draws a sun, the renderer finds it and aims some bounces there. In
  tests, outdoor scenes needed about a fifth of the samples for the same grain. The average brightness
  stays the same. The default scene gets this too.
- **Added** `fog` to the scene: mist that thins with height, or even mist with a `falloff` of 0. `ground` sets
  where it lies, and `forward` makes it glow around lights as real fog does. It catches light from `lights`
  and from a sun in the sky, and stays out of glass. It adds render time and grain. Scenes without `fog`
  render as before.
- **Added** `Material.cloudiness`, which makes glass scatter light inside itself, for milky and hazy
  glass. At 0, the default, images don't change.
- **Added** `Material.dispersion`, which makes glass spread colors apart, for rainbow edges and fire in
  gems. At 0, the default, images don't change.
- **Changed** rough metals are brighter. They used to lose the light that bounces between their
  microscopic bumps: about 13% at `roughness` 0.55 and 67% at 1.0. Colored metals also get slightly
  richer. Materials without `metallic` render as before.
- **Fixed** rough glass losing light, clear or cloudy. A white block with an `ior` of 1.45 returned 94% of
  its light at `roughness` 0.45, 71% at 0.7 and 39% at 1.0. Now white glass returns all of it at any
  `roughness` and `ior`, so rough glass looks brighter. Smooth glass renders as before.

## 0.2.0

Renders are faster and cleaner, and materials can read more about where a ray landed. Existing
artworks work without changes, but their pixels differ slightly.

- **Faster:** the march reads the material ID once, at the hit. `map` is unchanged.
- **Faster:** the renderer keeps two tile samples queued, so the GPU stays busy between page frames.
  `onProgress` reports a sample when it is queued.
- **Less noise** on colored and partly metallic materials. Average brightness is the same, but
  individual pixels differ, and the facing total in the alpha channel is higher.
- **Added** `Material getMaterial(Hit hit)`. The older five-argument form still works. The renderer
  now defines a GLSL struct named `Hit`, so rename your own if you have one.
- **Added** `Material.tangent`, the direction for `anisotropy`.
- **Added** `marchLimits.stepScale`, which shortens march steps for distorted shapes.
- **Added** `marchLimits.cutFaceReach`, which can speed up scenes that supply `nextCutFace`.
- **Added** `udQuad(v1, v2, v3, v4, p, thickness)`. Without a thickness the quad is invisible.
- **Fixed** depth of field: the plane of focus is now flat, as on a real lens, instead of curved.
  Images with an `fStop` above 0 change slightly.
- **Fixed** sky showing through surfaces more than about 1,000 units along a ray. Applies when
  `marchLimits.maxDistance` is above 200.
- **Fixed** `DEBUG_DRAW_STEPS`, which was effectively black. Set it to a number to choose the scale.
- **Documented** every `Material` setting.

## 0.1.0

Subsurface scattering is now a random walk with a separate travel distance for red, green
and blue. It has no thickness cutoff, so the dark circle on thick shapes is gone.

- **Added** `subsurfaceRadius`, a `vec3` in scene units. See "Subsurface scattering" in the README.
- **Changed** `subsurfaceColor` is now the color of the light that comes back out, instead of a
  tint applied once. `anisotropy`, `absorptionCoefficient` and the bending from `ior` no
  longer affect subsurface light.
- **Breaking:** removed `subsurfaceThickness`, `scatterCoefficient` and `subsurfaceAbsorption`.
  Scenes that set them fail to compile. Use `subsurfaceRadius` for depth and color shift, and
  `subsurfaceColor` for color.

## 0.0.0

First versioned release.
