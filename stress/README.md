# Stress test

Renders scenes with known answers, so that faults show up as numbers as well as in pictures. It isn't part of the package or of CI, because a full run takes hours on a GPU. Run it before a release that changes the renderer. The pages use the built files in `dist`, so run `npm run build` first.

| File | What it checks |
| --- | --- |
| `sweep.mjs` | Every feature alone and with every other one, 436 scenes, then 144 random mixtures. Each is rendered normally and with the light checks switched off, and both must be equally bright. |
| `picture.html` | One part of the test for each seed, for a render queue: the pairs, 144 random mixtures of five to eight features, 15 larger scenes, or a picture at finished quality. The comment at its top lists the seeds. |
| `combine.mjs` | Puts the parts of a finished-quality picture together, and lists its grain, its hot spots and which of them don't fade. |
| `materials.html` | Thousands of random mixtures of all material settings under a white sky. None may return more light than it gets. |
| `helpers.html` | Every shape and helper of the GLSL library at random points. |
| `long.html`, `settings.html`, `room.html`, `lab.html` | Smaller tools: very long renders, a scene with and without its bounds, any scene in even light, and one material by angle and roughness. |

The scenes are in `features.js` (the pairs), `scenes.js` (the larger scenes) and `artworks.js` (finished quality). `measure.js` holds the measurements.

To compare with an older version, put its `path-marcher.js` in `stress/before` and render the seed `compare_<scene>`.
