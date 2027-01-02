# Path Marcher

A WebGL 2 path tracer that uses ray marching to render scenes built from signed distance functions.

![A courtyard with a glass sphere, gold spheres and a flight of stairs, rendered with Path Marcher](docs/assets/img/home-hero.webp)

The **[documentation](https://owmo-studio.github.io/path-marcher/)** covers how the renderer works, how to build a
scene, a gallery of materials and lighting setups, and a reference of all settings.

## Install

```sh
npm install git+https://github.com/owmo-studio/path-marcher.git#v1.0.0
```

We try to keep existing scenes working, but even a minor release can require edits or change the image.
Pin each project to a release tag and check the [changelog](CHANGELOG.md) before upgrading.

## Usage

```js
import {createRenderer} from '@owmo/path-marcher';

const canvas = document.querySelector('canvas');
const scene = {};   // the default scene: a grey sphere, a sky and a sun
const renderer = createRenderer(canvas, {scene, maxSamples: 256});
await renderer.render();
```

See [Your first scene](https://owmo-studio.github.io/path-marcher/first-scene.html) for a complete example.

## More

- [Changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md): building, testing and renderer behavior
- [MIT license](LICENSE), with [notices](THIRD_PARTY_NOTICES.md) for the shader code it includes
