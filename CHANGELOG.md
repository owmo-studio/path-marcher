# Changelog

Install a version with `npm install git+https://github.com/owmo-studio/path-marcher.git#<tag>`.

## Unreleased

- **Faster:** the march reads the material ID once, at the hit. `map` is unchanged.
- **Added** `marchLimits.stepScale`, which shortens march steps for distorted shapes.
- **Added** `marchLimits.cutFaceReach`, which can speed up scenes that supply `nextCutFace`.
- **Less noise** on colored and partly metallic materials. Average brightness is the same, but
  individual pixels differ, and the facing total in the alpha channel is higher.
- **Fixed** depth of field: the plane of focus is now flat, as on a real lens, instead of curved.
  Images with an `fStop` above 0 change slightly.
- **Fixed** sky showing through surfaces more than about 1,000 units along a ray. Applies when
  `marchLimits.maxDistance` is above 200.
- **Fixed** `DEBUG_DRAW_STEPS`, which was effectively black. Set it to a number to choose the scale.
- **Added** `udQuad(v1, v2, v3, v4, p, thickness)`. Without a thickness the quad is invisible.
- **Documented** every `Material` setting.
- **Added** `Material getMaterial(Hit hit)`. The older five-argument form still works.
- **Added** `Material.tangent`, the direction for `anisotropy`.
- The renderer now defines a GLSL struct named `Hit`. Rename your own if you have one.
- **Faster:** the renderer keeps two tile samples queued, so the GPU stays busy between page frames.

## 1.1.0

Subsurface scattering is now a random walk with a separate travel distance for red, green
and blue. It has no thickness cutoff, so the dark circle on thick shapes is gone.

- **Added** `subsurfaceRadius`, a `vec3` in scene units. See "Subsurface scattering" in the README.
- **Changed** `subsurfaceColor` is now the color of the light that comes back out, instead of a
  tint applied once. `anisotropy`, `absorptionCoefficient` and the bending from `ior` no
  longer affect subsurface light.
- **Breaking:** removed `subsurfaceThickness`, `scatterCoefficient` and `subsurfaceAbsorption`.
  Scenes that set them fail to compile. Use `subsurfaceRadius` for depth and color shift, and
  `subsurfaceColor` for color.

## 1.0.0

First versioned release.
