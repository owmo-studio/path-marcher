// Render passes: the courtyard from the front page, one pass at a time.
import {courtyard} from './heroes.js';
import {run, still} from './tools.js';

const wall = `float wall(Hit hit) {
    return hit.matID.x == 1.0 ? 1.0 : 0.0;
}`;
const change = `const {beauty, aovs} = await renderer.render();
const tint = [0.22, 0.95, 1.5];   // less red, more blue
for (let i = 0; i < beauty.length; i++) {
    const color = i % 4, amount = aovs.wall[Math.floor(i / 4)];
    if (color < 3) beauty[i] *= 1 + (tint[color] - 1) * amount;
}
renderer.present(beauty);`;

const scene = {...courtyard, aovs: {wall}};

/** A data pass as a picture. `color` turns one pixel's numbers into red, green and blue for the screen. It needs no light, so one landing is enough. */
const data = ({pass, numbers, color, alt, code = ''}) => still({
    alt, code, scene: () => ({...scene, lights: []}), samples: 256, exact: true,
    options: () => ({passes: [pass], maxBounces: 1, displayTransform: 'vec3 displayTransform(vec4 hdr) { return hdr.rgb; }'}),
    show: passes => {
        const values = passes[pass] ?? passes.aovs[pass], pixels = new Float32Array(values.length / numbers * 4).fill(1);
        for (let i = 0; i < pixels.length / 4; i++) pixels.set(color(values.subarray(i * numbers, (i + 1) * numbers)), i * 4);
        return pixels;
    },
});

// The light passes: the same courtyard in thin fog, with a glowing ball on the floor, so that none of them is empty.
const lamp = {position: [-0.62, 0.3, 1.9], radius: 0.3};
const misty = {
    ...courtyard,
    map: courtyard.map.replace('SDF scene = SDF(p.y, vec3(0.0));', `$&
    scene = opUnion(scene, SDF(sdSphere(p - vec3(${lamp.position.join(', ')}), ${lamp.radius}), vec3(8.0)));`),
    getMaterial: courtyard.getMaterial.replace('if (id < 0.5)', `if (id > 7.5) { mat.albedo = vec3(0.0); mat.emission = vec3(5.0, 2.3, 0.8); }
    else $&`),
    fog: {density: 0.028, falloff: 0.3, forward: 0.4, maxScatters: 4},
    // Without emission, this light only tells the renderer where the ball is.
    lights: [...courtyard.lights, {type: 'sphere', ...lamp}],
};
const light = (pass, alt) => still({
    alt, code: '', scene: () => misty, options: () => ({passes: [pass]}), show: passes => passes[pass],
});
const screen = x => x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;

export const passes = {
    'passes-beauty': still({alt: 'The courtyard, with sun falling through its arches.', code: '', scene: () => scene}),
    'passes-albedo': data({
        pass: 'albedo', numbers: 4, color: ([r, g, b]) => [r, g, b].map(screen),
        alt: 'The courtyard in flat colors, without any light or shadow. The glass sphere is white and the sky is black.',
    }),
    'passes-normal': data({
        pass: 'normal', numbers: 4, color: ([x, y, z]) => [x, y, z].map(n => n * 0.5 + 0.5),
        alt: 'The courtyard colored by direction: the floor is green, the wall is blue and the spheres blend from one color to the next.',
    }),
    'passes-depth': data({
        pass: 'averageDepth', numbers: 1, color: ([distance]) => Array(3).fill(Math.min(Math.max(1 - (distance - 5) / 11, 0), 1)),
        alt: 'The courtyard in grey, light where it is near and dark where it is far.',
    }),
    'passes-alpha': data({
        pass: 'alpha', numbers: 1, color: ([covered]) => Array(3).fill(covered),
        alt: 'The courtyard as a white silhouette. Only the sky above and behind the arches is black.',
    }),
    'passes-misty': still({alt: 'The courtyard in thin fog, with a glowing ball on the floor.', code: '', scene: () => misty}),
    'passes-background': light('background', 'The sky above the wall and behind the arches. Everything else is black.'),
    'passes-emission': light('emission', 'Only the glowing ball, on black.'),
    'passes-volume': light('volume', 'Only the fog, brightest in the distance behind the arches. The shapes are flat silhouettes in it.'),
    'passes-diffuse': light('diffuse', 'The matte floor, wall and stairs in sunlight. The glass sphere and the gold sphere are black.'),
    'passes-specular': light('specular', 'Only reflections: bright on the gold sphere, and faint on the glass sphere and the smaller shapes.'),
    'passes-transmission': light('transmission', 'Only the glass sphere, with the courtyard upside down in it.'),
    'passes-wall': data({
        pass: 'wall', numbers: 1, color: ([amount]) => Array(3).fill(amount), code: wall,
        alt: 'The wall with its arches in white, and everything else in black.',
    }),
    'passes-changed': still({
        alt: 'The same courtyard with a blue-green wall. The glass sphere still shows the wall in its old color.', code: change, scene: () => scene,
        options: () => ({passes: ['beauty', 'wall']}),
        // Run the code on the page with this render's passes.
        show: passes => run(change.replace('await renderer.render()', 'passes').replace('renderer.present(beauty);', ''), 'beauty', {passes}),
    }),
};
