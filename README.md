# Path Marcher

A WebGL 2 renderer for algorithmic art. You describe shapes, materials and lights in code, and it follows
the light until a picture appears.

![A courtyard with a glass ball, gold balls and a flight of stairs, rendered with Path Marcher](docs/assets/img/home-hero.webp)

**[Read the documentation](https://owmo-studio.github.io/path-marcher/)** to learn how it works, build a
scene and browse materials.

## Install

```sh
npm install git+https://github.com/owmo-studio/path-marcher.git#v1.4.0
```

## Try it

```js
import {CONTEXT_ATTRIBUTES, createRenderer} from '@owmo/path-marcher';

const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES);
const scene = {};   // a grey ball under a sky, until you add your own
const renderer = createRenderer(gl, {scene, samples: 256});

function draw() {
    if (renderer.step()) renderer.dispose();   // finished
    else requestAnimationFrame(draw);
}
draw();
```

[Your first scene](https://owmo-studio.github.io/path-marcher/first-scene.html) continues from here.

## More

- [What's changed](CHANGELOG.md) in each version
- [Working on Path Marcher](CONTRIBUTING.md): building, testing and how the renderer behaves
- [MIT license](LICENSE), with [notices](THIRD_PARTY_NOTICES.md) for the shader code it includes
