# Changelog

Install a version with `npm install git+https://github.com/owmo-studio/path-marcher.git#<tag>`.

## 1.0.0

First versioned release. It follows the `baseline-1` to `baseline-10` tags.

### Changed (check when upgrading from a baseline tag)

- `Renderer.step()` takes no argument, and the `uTime` uniform is gone. For animation
  frames, pass the time as a constant through `defines` or `glslLibrary`.
- The camera uses `sensorHeight / focalLength` for the field of view, and the aperture is
  `focalLength / fStop` in millimetres. The new `CameraSettings.sceneUnit` (metres per scene
  unit, default 1) converts it to scene units. Lens samples fill a true hexagon.
  Expect different depth of field from baseline renders.
- Shorthand macros (`CL`, `SS`, `MAP`, `MPV`, `atan2` and the rest) left the header. Provide
  your own through `glslLibrary`. The SDF toolkit (including `rotateX/Y/Z`) is still
  included and comes before scene code.
- GGX facets are sampled with the spherical-cap method. Renders match earlier versions
  statistically, but not byte for byte.

### Added

- `glslLibrary`: host GLSL inserted once in the draw, view and post passes.
- `defines`: GLSL defines for the scene, including the `DEBUG_DRAW_*` views.
- `marchLimits` (`maxSteps`, `maxDistance`) and validation of `samples` and `bounceLimits`.
- `CONTEXT_ATTRIBUTES` for a lean WebGL 2 context.
- Shader compile errors name the module and local line, such as `map:3`.
- `attachToEngine` refuses realtime engines.

### Fixed

- NaN and infinite samples are dropped before accumulation.
- Paths whose march runs out of steps end as absorbed rather than reading the environment.
- The subsurface walk is capped at 256 steps, and its directions stay unit length.
- Each step waits on a fence instead of calling `gl.finish`.
- Lost contexts report a clearer error that suggests a smaller `tileSize`.
