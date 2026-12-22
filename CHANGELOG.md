# Changelog

Install a version with `npm install git+https://github.com/owmo-studio/path-marcher.git#<tag>`.

## Unreleased

- **Fixed** `DEBUG_DRAW_STEPS`, which was effectively black. Set it to a number to choose the scale.
- **Added** `udQuad(v1, v2, v3, v4, p, thickness)`. Without a thickness the quad is invisible.
- **Documented** every `Material` setting.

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
