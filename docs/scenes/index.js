// Every picture in the documentation, by file name, and the code that goes with it.
import {camera} from './camera.js';
import {clean} from './clean.js';
import {fog} from './fog.js';
import {glass} from './glass.js';
import {images as heroes, stones} from './heroes.js';
import {light} from './light.js';
import {images as setups} from './lighting.js';
import {materials} from './materials.js';
import {passes} from './passes.js';
import {photo} from './photos.js';
import {sdfDemos} from './sdf.js';
import {shapes} from './shapes.js';
import {start} from './start.js';
import {stereo} from './stereo.js';
import {images as studies} from './studies.js';
import {textures, texturesHero} from './textures.js';
import {tricks} from './tricks.js';
import {still} from './tools.js';

const speed = {
    // The stone circle again, colored by how many steps each ray took.
    'speed-picture': still({alt: 'Standing stones on a plain.', code: '', scene: () => stones}),
    'speed-steps': still({
        alt: 'The same stones, brightest along their edges, where rays take the most steps.',
        code: "const renderer = createRenderer(canvas, {\n    scene, maxSamples: 16,\n    debugView: 'steps',\n});",
        scene: () => ({...stones, lights: []}), options: () => ({debugView: 'steps', maxBounces: 1}), samples: 64, exact: true,
    }),
};

/** Sliders and single pictures with code, by name. */
export const demos = {...start, ...shapes, ...materials, ...textures, ...glass, ...light, ...photo, ...fog, ...camera, ...stereo, ...tricks, ...passes, ...clean, ...speed, ...sdfDemos};

/** Every picture: {scene, width, height, alt, samples?, exact?, options?, show?}. `exact` pictures always use their own
 * `samples`. `show` turns the render's passes into the picture. A slider's pictures end in -0, -1, -2 … */
export const images = {...heroes, 'textures-hero': texturesHero, ...studies, ...setups};
for (const [name, demo] of Object.entries(demos)) {
    if (demo.image) images[name] = demo.image;
    demo.images?.forEach((image, i) => { images[`${name}-${i}`] = image; });
}
