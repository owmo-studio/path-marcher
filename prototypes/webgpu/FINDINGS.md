# Is WebGPU worth it for speed?

Not now. In December 2026 this prototype was timed against the sped-up WebGL 2 renderer on an M1 Pro. WebGL 2 was faster in four of six scenes, one was a tie, and WebGPU won only in a Cornell box with a wax ball.

## Timings

Milliseconds for one sample of a 1,024 × 1,024 picture. Lower is faster.

| Scene | Version 1.5.0 | Sped-up WebGL 2 | WebGPU in stages | Faster of the last two |
| --- | --- | --- | --- | --- |
| Cornell box | 598.0 | 432.9 | 201.7 | WebGPU, 2.15 times |
| `home-hero` | 129.0 | 97.3 | 93.5 | Too close to call |
| OrthoMaps seed 0 | 116.7 | 55.9 | 62.8 | WebGL 2, 1.12 times |
| OrthoMaps seed 6 | 112.5 | 43.7 | 60.4 | WebGL 2, 1.38 times |
| OrthoMaps seed 1 | 97.1 | 40.0 | 58.4 | WebGL 2, 1.46 times |
| `glass-hero` | 363.1 | 232.3 | 399.7 | WebGL 2, 1.72 times |

These are medians of five alternating rounds in Chrome 159 on macOS 26, on December 26, 2026. Repeats of one version differed by up to 17%. The sped-up renderer is commit 1a0cb02 with `samplesPerDraw: 8` and, where the height of a scene is known, `bounds`. WebGL 2 used 256-pixel tiles in the Cornell box and `glass-hero`, and 512 elsewhere. WebGPU used `staged-32` from `run.mjs`, with 512-pixel tiles. The Cornell box and OrthoMaps are private scenes, so they aren't in this folder.

An earlier round compared version 1.5.0 with its own path loop as one WebGPU shader, and with a first version in stages that had no stage for wax:

| Scene | Version 1.5.0 | One WebGPU shader | WebGPU in stages |
| --- | --- | --- | --- |
| Cornell box | 526.5 | 470.7 | 286.6 |
| `home-hero` | 124.5 | 244.2 | 91.6 |
| OrthoMaps seed 0 | 106.0 | 134.6 | 66.2 |
| OrthoMaps seed 1 | 91.0 | 132.4 | 60.3 |
| OrthoMaps seed 6 | 107.4 | 140.9 | 62.4 |
| Default scene | 3.0 | 3.0 | 11.1 |

The two versions of the pictures match. In software rendering, the average brightness of every scene checked was within 0.1% of WebGL 2.

## Why

- **The gain came from the stages, not from WebGPU.** The same loop in one WebGPU shader was slower than WebGL 2 in four of the six scenes.
- **WebGL 2 can do most of what helped.** The stages march in short stretches and start a pixel's next sample as soon as its path ends. The sped-up WebGL 2 renderer does both inside one draw, without moving paths in and out of memory.
- **Stages cost too much in simple scenes.** The default scene took almost four times as long.
- **Long, rare work is where stages win.** Light wanders inside wax for a long time and holds up its neighbors. After wax got a stage of its own, along with smaller changes, the Cornell box took 30% less time.

## When to look again

- **For something other than speed.** WebGPU could write every pass in one render, read large lists and grids without packing them into textures, and run without a browser.
- **If wax or other long, rare work fills most scenes.** First try pausing the walk inside wax in the WebGL 2 loop, as it already pauses long marches. Nobody has tried that yet.
- **On other hardware.** Only an M1 Pro was timed.

The prototype isn't tuned, so a finished version could be faster than these numbers.

## Worth knowing before building on it

- Translating a scene's GLSL and preparing its shaders took about half a second in the timed scenes.
- A stage loses GLSL variables that a scene keeps from one bounce to the next, as the scenes behind more than half of the documentation's pictures do. Until the prototype saved them with the path, 22% of the values in `home-hero` were different.
- Marching light checks in the same queue as other rays, instead of inside the surface stage, took about a fifth off the time of `home-hero`.
- A march that stops after 32 steps to regroup was faster than one that stops after 16 or 64.
- The first table was measured at commit 3bf2365 and the second at d057b9f. Later commits here only follow the WebGL 2 branch, and the pictures still match.
