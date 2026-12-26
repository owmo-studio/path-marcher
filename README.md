# Path Marcher

A WebGL 2 path tracer that uses ray marching to render scenes built from signed distance functions.

![A courtyard with a glass sphere, gold spheres and a flight of stairs, rendered with Path Marcher](docs/assets/img/home-hero.webp)

The **[documentation](https://owmo-studio.github.io/path-marcher/)** covers how the renderer works, how to build a
scene, a gallery of materials and lighting setups, and a reference of all settings.

## Install

```sh
npm install git+https://github.com/owmo-studio/path-marcher.git#v1.5.0
```

## Usage

```js
import {CONTEXT_ATTRIBUTES, createRenderer} from '@owmo/path-marcher';

const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES);
const scene = {};   // the default scene: a grey sphere, a sky and a sun
const renderer = createRenderer(gl, {scene, samples: 256});

function draw() {
    if (renderer.step()) renderer.dispose();   // complete
    else requestAnimationFrame(draw);
}
draw();
```

See [Your first scene](https://owmo-studio.github.io/path-marcher/first-scene.html) for a complete example.

## More

- [Changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md): building, testing and renderer behavior
- [MIT license](LICENSE), with [notices](THIRD_PARTY_NOTICES.md) for the shader code it includes
