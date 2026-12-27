import {createRenderer, type PassName} from '../path-marcher.js';
import {makeDrawPacer} from '../ts/tile-schedule';
import {completeRender} from './complete-render';

const PASSES: PassName[] = ['beauty', 'normal', 'albedo', 'background', 'diffuse', 'specular', 'transmission'];

// A lamp and glass, so that paths have very different lengths.
const scene = {
    map: `SDF map(vec3 p) {
        SDF floor = SDF(p.y, vec3(1));
        SDF ball = SDF(sdSphere(p - vec3(-0.8, 1, 0), 1.0), vec3(2));
        return opUnion(opUnion(floor, ball), SDF(sdBox(p - vec3(1.2, 0.8, 0), vec3(0.8)), vec3(3)));
    }`,
    surfaceMaterial: `Material getMaterial(Hit hit) {
        Material m = newMaterial();
        if (hit.matID.x == 2.0) { m.transmission = 1.0; m.roughness = 0.0; }
        return m;
    }`,
    lights: [{type: 'sphere' as const, position: [0, 4, 2] as [number, number, number], radius: 0.4, radiance: [20, 18, 15] as [number, number, number]}],
    camera: {position: [0, 2, 8] as [number, number, number], lookAt: [0, 1, 0] as [number, number, number], focalLength: 35, sensorHeight: 24, fStop: 0},
};

function testPacer() {
    const pacer = makeDrawPacer(8), seen = [pacer.next(0)];
    const finish = (now: number, ...draws: [tileIndex: number, count: number, queued: number][]) => {
        pacer.finished(draws.map(([tileIndex, count, queued]) => ({tileIndex, count, queued})), now);
        seen.push(pacer.next(0));
    };
    finish(100, [0, 1, 0]);               // 100 ms a sample leaves room for 2 in a quarter of a second
    finish(150, [0, 2, 20]);              // waited behind the last draw until 100, so 25 ms a sample
    finish(1000, [1, 1, 200]);            // another tile
    finish(2000, [0, 1, 1500], [1, 1, 1500]); // nobody knows how two draws shared this time
    finish(2001, [0, 1, 2000]);
    if (seen.join() !== '1,2,8,8,1,8') throw Error(`Unexpected samples per draw: ${seen}`);
}

/** A pixel takes the same samples whether each has a draw of its own or several share one. */
export async function testSamplesPerDraw(gl: WebGL2RenderingContext) {
    testPacer();
    // Slow draws take fewer samples. Stop the clock, so that every draw after the first two takes all it can.
    const clock = performance.now;
    performance.now = () => 0;
    try {
        return await comparePictures(gl);
    } finally {
        performance.now = clock;
    }
}

async function comparePictures(gl: WebGL2RenderingContext) {
    const read = async (samplesPerDraw: number, tileSize: number, progressive: boolean) => {
        let samples = 0, draws = 0, last = 0;
        const renderer = createRenderer(gl, {
            scene, samples: 11, samplesPerDraw, tileSize, progressive, passes: PASSES,
            onProgress: ({sample, tileIndex}) => { draws++; if (tileIndex === 0) { samples += sample - last; last = sample; } },
        });
        try {
            await completeRender(renderer);
            if (samples !== 11) throw Error(`The first tile took ${samples} of 11 samples`);
            const {aovs: _, tiles, ...passes} = renderer.readPasses();
            return {images: PASSES.map(name => passes[name as keyof typeof passes] as Float32Array), draws};
        } finally {
            renderer.dispose();
        }
    };
    const one = await read(1, 32, false), counts = [one.draws];
    for (const [perDraw, tileSize, progressive] of [[4, 32, false], [8, 16, true], [64, 32, false]] as const) {
        const several = await read(perDraw, tileSize, progressive);
        counts.push(several.draws);
        one.images.forEach((image, i) => image.forEach((value, k) => {
            if (!(Math.abs(value - several.images[i][k]) <= 1e-4 * Math.max(1, Math.abs(value)))) {
                throw Error(`${perDraw} samples per draw changed ${PASSES[i]} at ${k}: ${value} became ${several.images[i][k]}`);
            }
        }));
    }
    // Scenes with fog keep one sample per draw.
    let draws = 0;
    const foggy = createRenderer(gl, {scene: {...scene, fog: {density: 0.05}}, samples: 3, samplesPerDraw: 8, onProgress: () => { draws++; }});
    try {
        await completeRender(foggy);
    } finally {
        foggy.dispose();
    }
    if (draws !== 3) throw Error(`A scene with fog took ${draws} draws for 3 samples`);
    if (counts[1] !== 5 || counts[3] !== 3) throw Error(`Unexpected number of draws: ${counts}`);
    return `The picture and its passes stay the same with 1, 4, 8 and 64 samples per draw (${counts.join(', ')} draws).`;
}
