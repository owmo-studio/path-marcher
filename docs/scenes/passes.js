// Render passes: the courtyard from the front page, one pass at a time.
import {courtyard} from './heroes.js';
import {run, still} from './tools.js';

const wall = `float wall(Hit hit) {
    return hit.matID.x == 1.0 ? 1.0 : 0.0;
}`;
const change = `const {beauty, aovs} = renderer.readPasses();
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
    options: () => ({passes: [pass], bounceLimits: {maxSurfaceHits: 1}, presentation: {displayTransform: 'vec3 displayTransform(vec4 hdr) { return hdr.rgb; }'}}),
    show: passes => {
        const values = passes[pass] ?? passes.aovs[pass], pixels = new Float32Array(values.length / numbers * 4).fill(1);
        for (let i = 0; i < pixels.length / 4; i++) pixels.set(color(values.subarray(i * numbers, (i + 1) * numbers)), i * 4);
        return pixels;
    },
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
    'passes-wall': data({
        pass: 'wall', numbers: 1, color: ([amount]) => Array(3).fill(amount), code: wall,
        alt: 'The wall with its arches in white, and everything else in black.',
    }),
    'passes-changed': still({
        alt: 'The same courtyard with a blue-green wall. The glass sphere still shows the wall in its old color.', code: change, scene: () => scene,
        options: () => ({passes: ['beauty', 'wall']}),
        // Run the code on the page with this render's passes.
        show: passes => run(change.replace('renderer.present(beauty);', ''), 'beauty', {renderer: {readPasses: () => passes}}),
    }),
};
