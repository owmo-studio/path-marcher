# Path Marcher

A WebGL 2 path tracer that renders signed distance field scenes using ray marching.

## Getting started

Install a version tag with npm. Each tag ships the built package, so no build step runs on install.

```sh
npm install git+https://github.com/owmo-studio/path-marcher.git#v1.4.0
```

```js
import {CONTEXT_ATTRIBUTES, createRenderer, defineScene} from '@owmo/path-marcher';

const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES);
const scene = defineScene(); // Grey sphere, broad sun and sky.
const renderer = createRenderer(gl, {scene, samples: 32});

function draw() {
    if (renderer.step()) {
        renderer.dispose();
    } else {
        requestAnimationFrame(draw);
    }
}
requestAnimationFrame(draw);
```

Set the canvas backing size before creating the renderer. Use a dedicated WebGL 2
context with floating-point color buffers. `CONTEXT_ATTRIBUTES` keeps the drawing buffer
for capture, turns off antialiasing, depth and stencil, which the renderer never uses and
which can cost several times the canvas memory at print sizes, and asks for the
high-performance GPU. Request the context with them before anything else calls
`getContext` on the canvas, because later calls return the existing context.

Each `step()` draws at most one tile sample and returns `true` once the canvas is ready
to capture. Dispose the renderer on completion, cancellation, or error. If the
drawing-buffer dimensions change, `step()` releases the render resources and throws.
Create a new renderer to start a render at the new size.

Tiles default to 512 pixels per side. Pass `tileSize` (a positive integer) to change it.
Progressive previews reach 1, 2, 4, and 8 samples per pixel, then add up to
8 samples per pixel per sweep until the render reaches its requested total.
Pass `progressive: false` to finish each tile in one pass instead.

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

Two more `marchLimits` settings trade speed against safety:

- `stepScale` (0.001 to 1, default 1) shortens every march step. Lower it when a heavily
  distorted `map` leaves holes or torn edges.
- `cutFaceReach` (scene units, default 15) only affects scenes with a `nextCutFace` query. Rays
  within this distance of a surface stop at every cell plane. A lower value renders faster.
  Too low a value skips geometry just past a cell boundary and tears shapes.
  **Tune it with a test suite, not from the cell size.** Render a spread of seeds that covers
  every cell layout at 15 and at lower values, then keep the lowest value that matches, plus
  some margin. The suggested value for OrthoMaps is 8, which matched the default on all 46
  artworks tested. Test again if its cells, shapes or scale change.

Build scenes near the origin and at a modest scale. Numbers get coarser with distance, so
surface normals slowly lose accuracy: roughly 1° at 50 to 100 units from the origin and a few
degrees beyond 200. A `maxDistance` above 200 widens the tolerances to keep distant surfaces solid.

Pass any of these to `defineScene` to override the defaults. All but `lights` and `camera` are GLSL strings.

| Option | GLSL function or setting |
| --- | --- |
| `map` | `SDF map(vec3 point)` returns signed distance and a material ID. |
| `surfaceMaterial` | `Material getMaterial(Hit hit)` builds on `newMaterial(hit.matID)`. See [Writing a material](#writing-a-material). |
| `environment` | `vec3 environment(vec3 direction)` returns linear RGB radiance on a miss. |
| `nextCutFace` | Optional `vec4 nextCutFace(vec3 point, vec3 direction)` supplies a cell-plane normal and forward distance for discontinuous geometry. |
| `lights` | Optional list of lamps and suns. See [Lights](#lights). |
| `camera` | Position, look-at point, focal length and sensor height (mm), f-stop, optional `sceneUnit` and optional orthographic scale. |

The camera is a thin lens focused on the look-at point. Focal length and sensor height
are in millimetres and set the vertical field of view. `sceneUnit` gives the length of
one scene unit in metres (default 1). The aperture is the real entrance pupil,
`focalLength / fStop` millimetres across, converted to scene units. So f-stops behave as
on a real lens at the scene's scale: a miniature modelled in centimetres
(`sceneUnit: 0.01`) gets shallow depth of field at f/8. Lens samples fill a regular
hexagon, which gives six-bladed bokeh. `fStop: 0` renders a pinhole. The renderer's
`printView` option shifts the eye sideways by `offset` scene units while keeping the
look-at plane registered, for stereo or lenticular views.

## Lights

```ts
defineScene({
    lights: [
        {type: 'rect', center: [0, 8, 0], u: [1, 0, 0], v: [0, 0, 1], radiance: [8, 8, 8]},
        {type: 'sphere', position: [2, 5, 0], radius: 0.3, radiance: [20, 18, 15]},
        {type: 'tube', from: [-3, 2, -2], to: [-1, 2, -2], radius: 0.05, radiance: [40, 12, 30]},
        {type: 'spot', position: [0, 6, 0], radius: 0.1, direction: [0, -1, 0], angle: 60, feather: 0.2, radiance: [50, 50, 50]},
        {type: 'sun', direction: [-0.6, 0.8, 0.75], angle: 6, radiance: [300, 280, 240]},
    ],
});
```

| Type | Settings |
| --- | --- |
| `sphere` | `position` and `radius`. |
| `rect` | `center`, plus `u` and `v` from the center to the middle of two neighboring edges. It shines toward `cross(u, v)` and is invisible from behind. `rounded` rounds its corners: 0 keeps them sharp, and 1 makes a circle or a pill. `spread` focuses its light. |
| `tube` | `from` and `to`, the middle of each end, and `radius`. `rounded` rounds its ends: 0 keeps them flat, and 1 makes half balls. The length stays the same. `spread` focuses its light. |
| `spot` | `position`, `radius`, and `direction` for the beam. `angle` is the degrees across the whole beam, as in Blender. It is invisible from outside the beam. |
| `sun` | `direction` from the scene toward the sun, and `angle`, the degrees across the whole sun, as in Blender. The real sun is about 0.5. |

`radiance` is the linear RGB brightness of the light's surface, so it sets both the color and the
strength. Values above 1 are fine, and there is no upper limit. A bigger light gives the scene more light:
twice the size gives about 4 times as much, unless you divide `radiance` by 4. Don't also draw the light in
`map` or `environment`, or it counts twice.

**`feather` fades any light toward its edge.** 0 is a hard edge, 0.5 fades over the outer half, and 1 fades
from the middle out. On a `spot`, it fades the beam toward the outer cone. It never makes a light bigger,
and what is behind a light shows through its faded edge.
`radiance` stays the brightness of the middle, so a feathered light gives less light: about 70% less from a
round light at 1. To soften shadows, make the light bigger instead.

**`spread` focuses a `rect` or a `tube`,** like a grid on a softbox. It is the degrees across the directions
that every point of the light shines in, up to 180, the default:

```ts
{type: 'rect', center: [0, 8, 0], u: [1, 0, 0], v: [0, 0, 1], spread: 20, radiance: [8, 8, 8]}
```

Light is strongest straight ahead and fades to nothing at the edge of the spread. Near 0, a panel gives a
straight column of light in its own shape, like sun through a window, and a tube only lights a band as wide
as it is long. The total light stays the same, so a narrow light is brighter where it lands, and very bright
to look straight into. From outside its spread, the light itself is invisible.

**The camera doesn't see these lights,** so you can place them anywhere, even in the frame. Reflections
still show them, which gives glossy surfaces their highlights, and so does glass. Set `visible: true` on a
light to show it to the camera too.

At each surface, the renderer checks one light directly. Small, bright lights then stay clean, but a
sample takes up to about twice as long. Glass blocks this check, so light focused through glass, or off
shiny metal, still relies on bounces and needs more samples, especially from small lights. Wax and
skin check lights from inside the body, so they stay clean.

### Lights that the scene draws

**A sun in the sky needs no entry.** When `environment` draws one, or up to three, the renderer finds them
at the start of a render and aims some bounces there. This cuts grain, not brightness, and costs no extra
time per sample. The scan takes under a tenth of a second. It can miss a sun smaller than about a fifth
of a degree. In that case, or to choose for yourself, list the sun without `radiance`, and the renderer
skips the scan:

```ts
defineScene({
    environment,   // draws the sun and the sky
    lights: [{type: 'sun', direction: [-0.6, 0.8, 0.75], angle: 30}],
});
```

Here `angle` is the degrees across the part of the sun that is at least half as bright as its middle.

**Shapes that glow in `map` light the scene as they are.** Listing one without `radiance`, as a `sphere`,
`rect` or `tube` around it, aims some bounces there. It doesn't have to fit exactly. For small lights,
`radiance` is much cleaner.

A wrong position, direction or size adds grain but doesn't change the lighting. Surfaces that face a light but
sit in its shadow can get slightly noisier.

## Fog

Give the scene a `fog` to fill its air with mist, for haze with distance, glowing lamps and beams of light:

```ts
defineScene({
    // map, surfaceMaterial, environment, camera, lights …
    fog: {density: 0.06, color: [0.95, 0.97, 1], forward: 0.5},
});
```

| Setting | Effect |
| --- | --- |
| `density` | How much mist there is. At `1 / density` scene units, 37% of the light still gets through. |
| `color` | Share of red, green and blue that survives each scatter, from 0 to 1. White by default. Lower values make smoke. |
| `falloff` | How quickly the mist thins with height, 1 by default. 37% of it is left `1 / falloff` units above `ground`. At 0 it is the same everywhere. |
| `ground` | Height (y) where `density` applies, 0 by default. The mist gets thicker below it. |
| `forward` | Which way light scatters, from -1 to 1. At 0, the default, it is even. Real fog is about 0.8: light mostly goes on ahead, so mist glows around lamps and toward the sun. Below 0, it glows on the side away from them. |
| `maxScatters` | How many times light can scatter in the mist, 1 by default. Raise it for fog in daylight. |

Use a `falloff` of 0 for rooms and scenes lit by lamps. Outdoors, mist without end hides the sky and the sun,
which leaves the image black. In a scene with pits or valleys, set `ground` to the lowest point you can see,
because the mist doubles about every `0.7 / falloff` units below it.

Mist stays out of glass. It catches light from `lights` and from a sun that `environment` draws.

**Fog needs more render time.** Each sample takes about twice as long and is noisier too. To look equally clean,
light haze takes about 1.5 times as long in all, and thick fog about 4 times. With `maxScatters` at 8, thick fog
takes about 7 times as long, and a lamp in fog about 8 times as long as at 1. With a `falloff` of 0 and more than
8 scatters, paths scatter furthest in every 16th sample, so the brightness only settles after 16 samples. A
higher `forward` adds grain: 0.8 can take 4 times as long as 0 to look equally clean.

**Fog in daylight looks dark or grey?** Raise `maxScatters` to 4, or to 8 for very thick fog. White fog is bright
because light scatters in it again and again, and one scatter leaves the rest out: 2% of the light in a haze, but
more than half in the thickest fog. Keep it at 1 for lamps and beams in the dark, where more scatters fill the
picture with bright dots. At 64, there is no limit in practice.

Shapes that glow in `map` light the mist too, but small, bright ones leave a lot of grain. Use a light with
`visible: true` for those. Each scatter also counts as a hit toward `maxSurfaceHits`. Mist reaches as far as
`maxDistance` along each ray, and the sky is behind it. The facing total ignores mist.

The package includes renderer GLSL, default display and full-image post passes,
and TypeScript declarations. Supply a display transform or post shader through
the renderer's `presentation` option.

## Materials

`newMaterial(id)` returns a neutral grey diffuse surface. Set only the fields you need:

| Field | Default | Effect |
| --- | --- | --- |
| `albedo` | `vec3(0.5)` | Linear RGB surface color. On metal it is the reflection color. On glass it tints the inside. |
| `emission` | `vec3(0)` | Linear RGB light given off. It can exceed 1. |
| `roughness` | 0.7 | 0 is mirror-smooth, 1 is fully rough. The same scale as Blender and glTF. |
| `metallic` | 0 | 0 is a non-metal, 1 is metal. Metals keep their brightness at any roughness, and strongly brushed ones render slightly dark. |
| `ior` | **1.0** | Index of refraction for non-metals. **At 1.0 there is no reflection at all.** Use about 1.5 for plastic, glass or glazed ceramic, and 1.33 for water. |
| `transmission` | 0 | 1 is clear glass. Also needs an `ior` above 1 to bend light. |
| `absorptionCoefficient` | 0.01 | How strongly glass takes on its `albedo` color with depth, per scene unit. |
| `dispersion` | 0 | How far glass spreads colors apart, for rainbow edges and sparkle in gems. 0 is off, and 1 is a good value to start from. See [Dispersion](#dispersion). |
| `cloudiness` | 0 | How much glass scatters light inside itself, from 0 for clear to milky. See [Cloudy glass](#cloudy-glass). |
| `clearcoat` | 0 | Strength of a thin clear lacquer over the surface, from 0 to 1. |
| `clearcoatRoughness` | 0.3 | Roughness of that lacquer, on the same scale. |
| `sheen` | 0 | Soft glow at grazing angles for cloth, from 0 to 1. |
| `sheenColor` | `vec3(0)` | Sheen color. `vec3(0)` means white. |
| `sheenRoughness` | 0.1 | Width of the sheen. |
| `anisotropy` | 0 | Stretches highlights for brushed metal, from -1 to 1. Positive stretches along `tangent`, negative across it. |
| `tangent` | `vec3(0)` | Direction for `anisotropy`. `vec3(0)` picks one from the normal. See [Writing a material](#writing-a-material). |
| `specularTint` | `vec3(0)` | Tints reflections. `vec3(0)` means white, for no tint. |
| `subsurface`, `subsurfaceColor`, `subsurfaceRadius` | 0, `vec3(0)`, `vec3(0.1)` | See [Subsurface scattering](#subsurface-scattering). |

Colors whose brightest channel is above 1 are scaled down to 1, except `emission`. Leave
`matID`, `roughnessX` and `roughnessY` alone. The renderer sets them.

## Writing a material

`getMaterial` receives one `Hit` that describes where the ray landed:

```glsl
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    mat.albedo = mix(vec3(0.1, 0.2, 0.8), vec3(0.9), hit.facing);     // paler where it faces the viewer
    if (hit.bounce > 0) mat.emission = vec3(0.0);                     // glow for the camera only
    return mat;
}
```

| Field | Meaning |
| --- | --- |
| `matID` | Material ID from `map`. |
| `point`, `normal` | Position in scene units, and the unit normal facing the arriving ray. |
| `rayDirection` | Unit direction the ray was traveling. |
| `facing` | How directly this surface faces the arriving ray: 1 head-on, 0 edge-on. |
| `facingTotal` | `facing` added up over the path so far. Inside glass it counts down. It is also the alpha that `displayTransform` receives. |
| `bounce` | 0 where the camera ray lands, then 1, 2 and so on. |
| `steps` | March steps along the path so far, including the ray that landed here. |
| `inside` | `true` when the ray arrives from inside glass. |

The older form still works unchanged:
`getMaterial(vec3 id, int steps, float facingRatio, vec3 point, vec3 normal)`. Its
`facingRatio` is `facingTotal`, and its `steps` leaves out the ray that just landed.

For brushed metal, set `mat.anisotropy` and `mat.tangent`. Positive anisotropy stretches
highlights along the tangent and negative stretches them across it. Real highlights stretch across
the scratches, so point the tangent across the brushing: `vec3(0, 1, 0)` looks brushed around an
object, as if turned on a lathe. The renderer flattens the tangent onto the surface.
Without a tangent, the direction comes from the normal and can jump, leaving a visible seam.

## Subsurface scattering

For wax, skin, marble and similar materials, light can enter the surface, scatter
inside, and leave somewhere else. Three material settings control it:

```glsl
Material mat = newMaterial(id);
mat.subsurface = 1.0;                            // 0 ordinary surface, 1 all subsurface
mat.subsurfaceColor = vec3(0.85, 0.42, 0.12);    // color of the light that comes back out
mat.subsurfaceRadius = vec3(0.16, 0.02, 0.013);  // how far red, green and blue travel
```

| To change | Adjust |
| --- | --- |
| How much subsurface shows | `subsurface`, which blends from the `albedo` surface. |
| The color itself | `subsurfaceColor`. Values run from 0 to 1. A brighter color is scaled down until its highest channel is 1. `vec3(0)` uses `albedo`. |
| How deep and soft it looks | All of `subsurfaceRadius` together. |
| How far the color shifts | The ratio between the radius channels. A longer red radius gives a red glow in thin parts and shadow edges. |

`subsurfaceRadius` is in scene units, so scale it with the object. It sets a typical
distance between scatters, not a maximum depth: light fades out gradually. A long radius
on a small object lets light escape early, which looks brighter and paler. Distances
below 0.001 units are treated as 0.001.

`ior` and `roughness` shape the surface reflection only. Clear tinted materials should use
`transmission` instead. Objects that touch or overlap count as one body to the walk.
A walk ends as absorbed after 1,024 scatters or 8,192 distance evaluations. This only
affects near-white bodies much larger than their radius, which come out slightly darker.

## Cloudy glass

For opal, sea glass, hazy resin or murky water, let glass scatter light inside itself:

```glsl
mat.ior = 1.5;
mat.transmission = 1.0;
mat.cloudiness = 2.0;   // light travels about 1 / 2 a scene unit before it scatters
```

Compare `1.0 / cloudiness` with the thickness of the object. If it is longer than the object, the glass
looks hazy and you can see through it. If it is much shorter, the glass looks milky. Unlike subsurface
scattering, you can see into the object, and what is inside or behind it fades with depth. `albedo` and
`absorptionCoefficient` still tint the light. Use a white `albedo` for pure white glass.

Cloudy glass is grainier than clear glass, because surfaces and lights outside are only found by chance
from inside it. Large, soft lights are much cleaner than small ones. Light can scatter 1,024 times inside
the glass, apart from `maxSurfaceHits`. Only very large, milky objects need more, and those come out slightly
darker.

## Dispersion

Real glass bends blue light more than red, which puts rainbow edges on prisms and fire in gems:

```glsl
mat.ior = 2.417;
mat.transmission = 1.0;
mat.dispersion = 1.0;   // a good value to start from. Real diamond is 0.36
```

At 0, the default, it is off and costs nothing. 1 is about as strong as real glass gets, so the effect is
easy to see. Higher values exaggerate it. For real materials, use:

| Material | `ior` | `dispersion` |
| --- | --- | --- |
| Window glass, simple prisms (BK7) | 1.52 | 0.31 |
| Prisms made to split light (F2) | 1.62 | 0.55 |
| Strongest common prism glass (N-SF11) | 1.785 | 0.78 |
| Diamond | 2.417 | 0.36 |

The scale is the one glTF uses: 20 divided by the material's Abbe number. `ior` stays the value for yellow
light, so the average color of the glass doesn't change.

Each path through the glass follows one color, so expect some colored grain that clears with more samples.

## GLSL toolkit

Scene GLSL can call these helpers. All target GLSL ES 3.00 (WebGL 2).

| Group | Helpers |
| --- | --- |
| Constants | `PI`, `TAU`, `RECIPROCAL_PI`, `EPSILON`, `MAX_DIST`, `MAX_STEPS` |
| Distance results | `struct SDF { float dist; vec3 matID; }` |
| Primitives | `sdPlane(p, n, h)`, `sdPlane(p, vec4)`, `sdSphere(p, r)`, `sdBox(p, halfSize)`, `sdCappedCylinder(p, h, r)`, `udQuad(v1, v2, v3, v4, p, thickness)` |
| Booleans | `opUnion(a, b)`, `opUnionSmooth(a, b, k)`, `opUnionStairs(a, b, r, n, k)`, `fOpUnionStairs(a, b, r, n)`, `opIntersection(a, b)`, `opIntersectionSmooth(a, b, k)` |
| Domain repetition | `pMod2(inout p, size)`, `pModMirror2(inout p, size)` return the cell index |
| Transforms | `rotmat(axis, angle)`, `opRotate(p, axis, angle)`, `rotate(vec2, angle)`, `rotateX(theta)`, `rotateY(theta)`, `rotateZ(theta)` |
| Vector math | `dot2`, `lenSQ`, `vmax`, `vmin`, `pow2`, `luma` |
| Noise | `snoise(vec3)` simplex noise in -1 to 1 |

`udQuad` without a thickness returns an unsigned distance. It never goes negative, so
rays pass through it. Use it only to build other shapes.

Constants and vector math are available in every pass. The other helpers are
available to every scene function: `map`, `surfaceMaterial`, `environment` and `nextCutFace`.

Shader compile errors list each failing line with its source and local line number,
such as `map:3` or `library:2`, after the browser's own message.

To share your own macros or functions, pass a GLSL string as `glslLibrary` to
`createRenderer` (or `attachToEngine`). The renderer inserts it once in the draw,
view and post passes, after the header and vector math and before any scene or
presentation code. A library is the place for shorthand such as clamp or remap macros.
The renderer has no time uniform, because a still render is one moment. For animation
frames, pass the frame's time as a constant, for example `defines: {TIME: 1.25}` or
`const float uTime = 1.25;` in the library.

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

The renderer keeps two tile samples queued, so the GPU doesn't sit idle between page frames.
`onProgress` reports a sample when it is queued, not when it finishes. If a complex scene makes
the computer sluggish, use a smaller `tileSize` to shorten each sample.

Import `attachToEngine` from `@owmo/path-marcher/attach-to-engine`. Supply
`onProgress` in its options for tile progress. Engine's optional
`consoleReporter.onExportComplete` reports the total duration.

## Development

Run `npm ci`, then `npm run dev` to open the full browser suite at
`/tests/materials.html`. It runs every case on your GPU and lists each result.
Append `?case=unit-sphere` for a single check. The suite uses self-contained
material and geometry fixtures.
Open `/tests/lifecycle.html` to check repeated teardown, cancellation, and recovery
from partial setup failures on one WebGL context.
`npm run test:browser` runs every case and the lifecycle page in headless Chromium with
software WebGL (SwiftShader). Any failing case fails the run.
CI runs the build, checks that `dist/` is current, and runs this suite on each pull request.

Debug views are enabled per renderer with `defines`, for example
`createRenderer(gl, {samples: 1, defines: {DEBUG_DRAW_NORMALS: true}})`. The views are
`DEBUG_DRAW_NORMALS`, `DEBUG_DRAW_MATIDS`, `DEBUG_DRAW_FACING`, `DEBUG_DRAW_STEPS`,
`DEBUG_DRAW_STITCH` and `DEBUG_DRAW_EXHAUSTED`. `DEBUG_DRAW_STEPS` shows the march steps along
each whole path, reaching full brightness at 512. Give it a number to change that, such as
`DEBUG_DRAW_STEPS: 100`.

Run `npm run build` and commit the resulting `dist/` alongside source changes so
Git installations include the compiled ES modules, bundled GLSL, and declarations.

Record user-visible changes in `CHANGELOG.md` before tagging a version.

## License

MIT. See `LICENSE`. Bundled shader helpers keep their own notices in
`THIRD_PARTY_NOTICES.md`.
