// "Your first scene", one step at a time, and an image at increasing sample counts.
import {ballShape} from './ball.js';
import {dial, panel, run, still} from './tools.js';

const firstMap = `SDF map(vec3 p) {
    SDF floor = SDF(p.y, vec3(0.0));
    float ball = sdSphere(p - vec3(-0.7, 1.0, 0.0), 1.0);
    float block = sdBox(p - vec3(1.3, 0.6, 0.5), vec3(0.6));
    SDF sphere = SDF(ball, vec3(1.0));
    SDF box = SDF(block, vec3(2.0));
    return opUnion(floor, opUnion(sphere, box));
}`;
const firstMaterial = `Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    if (hit.matID.x == 1.0) {   // sphere: gold
        mat.metallic = 1.0;
        mat.albedo = vec3(0.96, 0.79, 0.34);
        mat.roughness = 0.2;
    }
    if (hit.matID.x == 2.0) {   // box: glossy blue plastic
        mat.albedo = vec3(0.05, 0.2, 0.45);
        mat.ior = 1.5;
        mat.roughness = 0.15;
    }
    return mat;
}`;
const firstSky = `vec3 environment(vec3 direction) {
    vec3 horizon = vec3(0.9, 0.75, 0.6);
    vec3 above = vec3(0.3, 0.36, 0.45);
    return mix(horizon, above, max(direction.y, 0.0));
}`;
const cameraCode = `const camera = {
    position: [2.2, 1.0, 6.5],   // position of the camera
    lookAt: [0.2, 0.8, 0],       // point to face and focus on
    focalLength: 40, sensorHeight: 24, fStop: 0,
};`;
const lightCode = `const lights = [
    // A panel above and to the left.
    // u and v run from its center to two of its edges.
    {
        type: 'rect', center: [-3, 4, 3],
        u: [0.7, 0, 0.7], v: [-0.4, -0.8, 0.4],
        radiance: [60, 54, 46],
    },
];`;
const steps = {
    map: `const map = \`\n${firstMap}\`;`,
    material: `const surfaceMaterial = \`\n${firstMaterial}\`;`,
    light: `const environment = \`\n${firstSky}\`;\n\n${lightCode}`,
};

/** The whole first scene, as one file that runs as it is. */
export const firstProgram = `import {CONTEXT_ATTRIBUTES, createRenderer} from '@owmo/path-marcher';

${steps.map}

${steps.material}

${steps.light}

${cameraCode}

const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl2', CONTEXT_ATTRIBUTES);
const scene = {map, surfaceMaterial, environment, lights, camera};
const renderer = createRenderer(gl, {scene, samples: 256});

function draw() {
    if (renderer.step()) renderer.dispose();   // finished
    else requestAnimationFrame(draw);
}
draw();
`;

/** The same scene with @owmo/engine. */
export const engineProgram = `import {Engine} from '@owmo/engine';
import {attachToEngine} from '@owmo/path-marcher/attach-to-engine';

${steps.map}

${steps.material}

${steps.light}

${cameraCode}

const engine = new Engine();
await engine.init({
    renderMethod: 'offline', samples: Infinity,
    fitMode: 'exact', width: 1080, height: 720, devicePixelRatio: 1,
    keepCanvasOnDestroy: true,
});

const createScene = () => ({map, camera, surfaceMaterial, environment, lights});
attachToEngine(engine, createScene, {samples: 256});

engine.export = async () => {
    const link = document.createElement('a');
    link.download = 'my-scene.png';
    link.href = engine.canvas.toDataURL('image/png');
    link.click();
};
await engine.run();
`;

// One small room, for how a picture settles and how far light bounces.
const room = {
    map: `${ballShape}
SDF map(vec3 p) {
    // The inside of a box, open toward the camera.
    vec3 b = vec3(2.4, 1.75, 2.2);
    vec3 q = p - vec3(0.0, 1.75, 0.0);
    float side = b.x - abs(q.x), wall = min(b.y - abs(q.y), q.z + b.z);
    float id = side < wall ? (q.x < 0.0 ? 1.0 : 2.0) : 0.0;
    SDF scene = SDF(min(side, wall), vec3(id, 0.0, 0.0));
    if (p.z > 2.6) scene.dist = max(scene.dist, 0.4);
    return opUnion(scene, SDF(shaderBall(p - vec3(0.0, 0.0, -0.1)), vec3(3.0)));
}`,
    surfaceMaterial: `
Material getMaterial(Hit hit) {
    Material mat = newMaterial(hit.matID);
    float id = hit.matID.x;
    mat.roughness = 0.95;
    mat.albedo = id < 0.5 ? vec3(0.72, 0.68, 0.6) : id < 1.5 ? vec3(0.66, 0.16, 0.07) : vec3(0.06, 0.3, 0.3);
    if (id > 2.5) { mat.albedo = vec3(0.78, 0.76, 0.72); mat.ior = 1.5; mat.roughness = 0.3; }
    return mat;
}`,
    environment: 'vec3 environment(vec3 direction) { return vec3(0.02); }',
    lights: [panel({center: [0, 3.45, 0.1], toward: [0, 0, 0.1], width: 1.5, height: 1.1, visible: true, radiance: [15, 13, 10]})],
    camera: {position: [0, 1.75, 8.6], lookAt: [0, 1.72, 0], focalLength: 48, sensorHeight: 24, fStop: 0},
};

// These use the default display, so they match what you see when you follow along.
const plain = {map: firstMap, camera: run(cameraCode, 'camera')};
const first = (code, alt, scene) => still({code, alt, scene: () => scene, options: () => ({presentation: undefined})});

export const start = {
    'first-sphere': first('', 'A grey sphere under a blue sky.', {}),
    'first-map': first(`${steps.map}\n\n${cameraCode}`, 'A grey sphere and a grey block on a floor.', plain),
    'first-material': first(steps.material, 'The same scene with a gold sphere and a glossy blue block.', {...plain, surfaceMaterial: firstMaterial}),
    'first-light': first(steps.light, 'The same scene lit by a warm panel and a dim evening sky.',
        {...plain, surfaceMaterial: firstMaterial, environment: firstSky, lights: run(lightCode, 'lights')}),
    samples: dial({
        setting: 'samples', values: [1, 4, 16, 64, 256, 1024, 4096], start: 0, alt: 'A shader ball in a warm room, rendered with', code: () => '',
        scene: () => room,
    }),
    bounces: dial({
        setting: 'maxSurfaceHits', values: [1, 2, 3, 5, 9, 64], start: 1, alt: 'A shader ball in a warm room, with',
        code: v => `const renderer = createRenderer(gl, {
    scene, samples: 256,
    bounceLimits: {maxSurfaceHits: ${v}},
});`,
        scene: () => room, options: (code, v) => ({bounceLimits: {maxSurfaceHits: v, rouletteDepth: Math.max(4, v)}}),
    }),
};
start.samples.images.forEach((image, i) => { image.samples = start.samples.values[i]; image.exact = true; });
