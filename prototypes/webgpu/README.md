# WebGPU prototype

This is an experiment, not part of the package. It answers one question: how much faster could Path Marcher render on WebGPU than on WebGL 2?

[FINDINGS.md](FINDINGS.md) has the answer and the timings.

The prototype builds on the WebGL 2 speedups in this branch. It takes the draw shader that Path Marcher assembles for a scene, translates it to WebGPU's language in the page, and renders with it in one of two ways:

- `single` runs the renderer's own loop, unchanged, in one compute shader.
- `staged` splits the loop into stages: march, land on a surface, and finish the path. Each stage runs only for the paths that need it, and calls the renderer's own functions. A ray that needs many steps waits in a queue, so it doesn't hold up its neighbors, and a pixel starts its next sample as soon as its path ends.

## Run it

You need Chrome and a GPU. In this folder:

```sh
npx -y npm@10 ci
npm run compare -- default home-hero light-listed
npm run time -- default home-hero --size 1024 --samples 32 --repeats 5
```

`compare` checks the pictures against WebGL 2. `time` takes turns between the renderers and prints the median time for one sample of the whole picture. It leaves out compiling, which it lists as "starts in". Every run also goes to `results/`. Close other programs that use the GPU first.

To compare with an older version too, check it out somewhere else and add `--before PATH`.

To use scenes of your own, save each as `scenes/NAME.json` with `{scene, glslLibrary, limits, bounds}`, where all but `scene` can be left out. Git ignores that folder.

## What it leaves out

- Fog and textures.
- Passes other than the beauty pass, and the live view.
- Scene globals that change between bounces, unless they are `bool`. In stages, a global doesn't last from one bounce to the next by itself, so the renderer has to save it with the path. More than half of the pictures in the documentation come from scenes that keep one `bool` this way.
