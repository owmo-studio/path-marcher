import {GLResources} from '../ts/gl-resources';
import {createRenderer} from '../ts/renderer';
import {resolveScene, type Scene} from '../ts/scene';
import {makeShaders} from '../ts/shaders';
import {findSkySuns} from '../ts/sky-suns';
import {loadTextures, type SceneTexture, type SceneTextures, type TextureFormat} from '../ts/textures';
import {readMaterialSamples} from './read-material-samples';

const SPHERE = 'SDF map(vec3 p) { return SDF(length(p) - 1.0, vec3(0)); }';
const CHANNELS: Record<TextureFormat, number> = {r8: 1, rg8: 2, rgba8: 4, r16f: 1, rg16f: 2, rgba16f: 4, rgba32f: 4};

function draw(gl: WebGL2RenderingContext, scene: Partial<Scene>, main: string) {
    const {vert, pass} = makeShaders(scene);
    return readMaterialSamples(gl, vert.quad, pass.draw.replace('void main()', 'void originalMain()') + main, 1, scene.textures);
}

/** The value that scene code reads at one place in a texture called `data`. */
function read(gl: WebGL2RenderingContext, data: SceneTexture, place: string) {
    return Array.from(draw(gl, {map: SPHERE, textures: {data}}, `void main() { out_rgba = texture(data, ${place}); }`).subarray(0, 4));
}

function expectNear(label: string, actual: ArrayLike<number>, expected: ArrayLike<number>, tolerance: number) {
    for (let i = 0; i < expected.length; i++) {
        if (!(Math.abs(actual[i] - expected[i]) <= tolerance)) {
            throw Error(`${label}: value ${i} is ${actual[i]}, expected ${expected[i]}`);
        }
    }
}

// Every texel comes back through every function of the scene. Three texels a row also checks that rows
// whose length isn't a multiple of four bytes are read correctly.
function testFormats(gl: WebGL2RenderingContext) {
    const width = 3, height = 5;
    for (const format of Object.keys(CHANNELS) as TextureFormat[]) {
        for (const depth of [undefined, 2]) {
            if (depth && format === 'rgba32f') continue;
            const channels = CHANNELS[format], floating = format.endsWith('f');
            const count = width * height * (depth ?? 1);
            // Include low bits that would disappear if an SDF table were uploaded as half floats.
            const values = Array.from({length: count * channels}, (_, i) => {
                if (format === 'rgba32f') return 1 + i / 1048576;
                return floating ? i / 8 - 3 : (i * 37 + 11) % 256;
            });
            const at = `texture(data, ${depth ? 'q / vec3(3.0, 5.0, 2.0)' : 'q.xy / vec2(3.0, 5.0)'})`;
            const pixels = draw(gl, {
                textures: {data: {data: floating ? new Float32Array(values) : new Uint8Array(values), width, height, depth, format, filter: 'nearest'}},
                map: `SDF map(vec3 q) { vec4 v = ${at}; return SDF(v.w, v.xyz); }`,
                getMaterial: `Material getMaterial(Hit hit) {
                    vec3 q = hit.point;
                    Material mat = newMaterial();
                    mat.emission = ${at}.xyz;
                    mat.ior = ${at}.w;
                    return mat;
                }`,
                environment: `vec3 environment(vec3 q) { return ${at}.xyz; }`,
                nextCellWall: `vec4 nextCellWall(vec3 q, vec3 direction) { return ${at}; }`,
                surfaceNormal: `vec3 surfaceNormal(vec3 q) { return ${at}.xyz; }`,
            }, `
                void main() {
                    ivec2 pixel = ivec2(gl_FragCoord.xy);
                    int texel = pixel.x % ${count};
                    vec3 q = vec3(texel % 3, texel / 3 % 5, texel / 15) + 0.5;
                    SDF sdf = map(q);
                    Material mat = getMaterial(Hit(vec3(0), q, vec3(0, 0, 1), vec3(0, 0, -1), 1.0, 0.0, 0, 0, false));
                    out_rgba = pixel.y % 5 == 0 ? vec4(sdf.matID, sdf.dist)
                        : pixel.y % 5 == 1 ? vec4(mat.emission, mat.ior)
                        : pixel.y % 5 == 2 ? vec4(environment(q), sdf.dist)
                        : pixel.y % 5 == 3 ? nextCellWall(q, vec3(1))
                        : vec4(surfaceNormal(q), sdf.dist);
                }`);
            for (let i = 0; i < pixels.length / 4; i++) {
                const texel = i % gl.drawingBufferWidth % count;
                const expected = [0, 0, 0, 1];
                for (let c = 0; c < channels; c++) expected[c] = values[texel * channels + c] / (floating ? 1 : 255);
                expectNear(`${format}, ${depth ? '3D' : '2D'}, texel ${texel}`, pixels.subarray(i * 4, i * 4 + 4), expected, floating ? 0 : 1e-6);
            }
        }
    }
}

async function testSettings(gl: WebGL2RenderingContext) {
    const two: SceneTexture = {data: new Float32Array([0, 1]), width: 2, height: 1, format: 'r16f'};
    expectNear('linear filter', read(gl, two, 'vec2(0.5)'), [0.5], 0.01);
    expectNear('nearest filter', read(gl, {...two, filter: 'nearest'}, 'vec2(0.6, 0.5)'), [1], 0);
    expectNear('clamped edge', read(gl, two, 'vec2(1.25, 0.5)'), [1], 0);
    expectNear('repeated edge', read(gl, {...two, wrap: 'repeat'}, 'vec2(1.25, 0.5)'), [0], 0);
    const deep: SceneTexture = {...two, width: 1, depth: 2};
    expectNear('clamped depth', read(gl, deep, 'vec3(0.5, 0.5, 1.25)'), [1], 0);
    expectNear('repeated depth', read(gl, {...deep, wrap: 'repeat'}, 'vec3(0.5, 0.5, 1.25)'), [0], 0);
    // 1.0 and -2.0 as half floats.
    expectNear('half floats', read(gl, {data: new Uint16Array([0x3c00, 0xc000]), width: 1, height: 1, format: 'rg16f'}, 'vec2(0.5)'), [1, -2], 0);

    const grey: SceneTexture = {data: new Uint8Array([188, 188, 188, 128]), width: 1, height: 1, format: 'rgba8'};
    expectNear('plain color', read(gl, grey, 'vec2(0.5)'), [188 / 255, 188 / 255, 188 / 255, 128 / 255], 1e-6);
    expectNear('sRGB color', read(gl, {...grey, srgb: true}, 'vec2(0.5)'), [0.5029, 0.5029, 0.5029, 128 / 255], 0.002);

    // A bitmap keeps its colors where alpha is low. Its first row becomes the bottom one.
    const colors = [201, 101, 51, 3, 10, 20, 30, 0];
    const bitmap = await createImageBitmap(new ImageData(new Uint8ClampedArray(colors), 1, 2), {premultiplyAlpha: 'none', colorSpaceConversion: 'none'});
    for (const row of [0, 1]) {
        expectNear(`bitmap row ${row}`, read(gl, {data: bitmap}, `vec2(0.5, ${row}.5 / 2.0)`), colors.slice(row * 4, row * 4 + 4).map(v => v / 255), 1e-6);
    }
}

function testSky(gl: WebGL2RenderingContext) {
    // A sky seen from below: a small bright patch in an even one.
    const size = 64, sky = new Float32Array(size * size).fill(0.5);
    for (const y of [47, 48]) for (const x of [15, 16]) sky[y * size + x] = 400;
    const scene = resolveScene({
        environment: 'vec3 environment(vec3 d) { return vec3(d.z > 0.0 ? texture(sky, d.xy * 0.5 + 0.5).r : 0.5); }',
        textures: {sky: {data: sky, width: size, height: size, format: 'r16f'}},
    });
    const resources = new GLResources(gl);
    try {
        const suns = findSkySuns(gl, scene, undefined, undefined, loadTextures(resources, scene.textures));
        if (suns.length !== 1) throw Error(`Expected one sun in the textured sky, found ${JSON.stringify(suns)}`);
        expectNear('sun from a texture', suns[0].direction, [-0.5, 0.5, Math.SQRT1_2], 0.03);
    } finally {
        resources.dispose();
    }
}

// A small 360° photo, read back in the middle of each pixel, across the back seam and straight up and down.
function testPanorama(gl: WebGL2RenderingContext) {
    const width = 8, height = 4;
    const values = Float32Array.from({length: width * height * 4}, (_, i) => i % 4 === 3 ? 1 : (i >> 2) * 4 + i % 4);
    const pixel = (x: number, y: number) => Array.from(values.subarray((y * width + x) * 4, (y * width + x) * 4 + 3));
    const mean = (...pixels: number[][]) => pixels[0].map((_, c) => pixels.reduce((sum, p) => sum + p[c], 0) / pixels.length);
    const toward = (x: number, y: number) => {
        const around = ((x + 0.5) / width - 0.5) * 2 * Math.PI, up = ((y + 0.5) / height - 0.5) * Math.PI;
        return [Math.sin(around) * Math.cos(up), Math.sin(up), -Math.cos(around) * Math.cos(up)];
    };
    const places: [string, number[], number[]][] = [
        ['ahead', [0, 0, -1], mean(pixel(3, 1), pixel(4, 1), pixel(3, 2), pixel(4, 2))],
        ['right', [1, 0, 0], mean(pixel(5, 1), pixel(6, 1), pixel(5, 2), pixel(6, 2))],
        ['left', [-1, 0, 0], mean(pixel(1, 1), pixel(2, 1), pixel(1, 2), pixel(2, 2))],
        ['above right', [1, 1, 0], mean(pixel(5, 2), pixel(6, 2), pixel(5, 3), pixel(6, 3))],
        ['below left', [-1, -1, 0], mean(pixel(1, 0), pixel(2, 0), pixel(1, 1), pixel(2, 1))],
        ['behind', [0, 0, 1], mean(pixel(7, 1), pixel(0, 1), pixel(7, 2), pixel(0, 2))],
        // Only the top row counts there. The angle around is taken as straight ahead.
        ['up', [0, 1, 0], mean(pixel(3, 3), pixel(4, 3))],
        ['down', [0, -1, 0], mean(pixel(3, 0), pixel(4, 0))],
        ['a longer direction', toward(1, 2).map(v => v * 7), pixel(1, 2)],
    ];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) places.push([`pixel ${x}, ${y}`, toward(x, y), pixel(x, y)]);
    for (const settings of [{}, {wrap: 'repeat', filter: 'nearest'}] as Partial<SceneTexture>[]) {
        const photo: SceneTexture = {data: values, width, height, format: 'rgba16f', ...settings};
        const seen = draw(gl, {map: SPHERE, textures: {photo}, environment: 'vec3 environment(vec3 d) { return readPanorama(photo, d); }'}, `
            const vec3 TOWARD[${places.length}] = vec3[](${places.map(([, d]) => `vec3(${d.map(v => v.toFixed(7)).join(', ')})`).join(', ')});
            void main() {
                int place = int(gl_FragCoord.y) * ${gl.drawingBufferWidth} + int(gl_FragCoord.x);
                out_rgba = vec4(environment(TOWARD[place % ${places.length}]), 1.0);
            }`);
        places.forEach(([name, , expected], i) => expectNear(`panorama, ${name}`, seen.subarray(i * 4, i * 4 + 3), expected, 1e-3));
    }
}

// A sky with a sun, behind a plain background that only the camera sees.
function testBackground(gl: WebGL2RenderingContext) {
    const environment = `vec3 environment(vec3 d) {
        if (isCameraRay) return vec3(3.0, 2.0, 1.0);
        return dot(d, vec3(0.0, 1.0, 0.0)) > 0.99 ? vec3(400.0) : vec3(0.5);
    }`;
    const suns = findSkySuns(gl, resolveScene({environment}));
    if (suns.length !== 1 || suns[0].direction[1] < 0.99) throw Error(`Expected the sun behind the background, found ${JSON.stringify(suns)}`);
    const mirror = `Material getMaterial(Hit hit) {
        Material mat = newMaterial(); mat.ior = 1.0;
        mat.albedo = vec3(1.0);
        mat.metallic = 1.0;
        mat.roughness = 0.0;
        return mat;
    }`;
    for (const lights of [[], [{type: 'sun', direction: [0, 1, 0], angle: 16}]] as Scene['lights'][]) {
        const pixels = draw(gl, {map: SPHERE, getMaterial: mirror, environment, lights}, `void main() {
            startSobol(uvec2(gl_FragCoord.xy), 0u);
            out_rgba = pathTrace(vec3(vTexcoord.x < 0.5 ? 0.0 : 4.0, 0.0, 4.0), vec3(0.0, 0.0, -1.0));
        }`);
        const width = gl.drawingBufferWidth;
        expectNear('sky in a mirror', pixels.subarray(0, 3), [0.5, 0.5, 0.5], 0.01);
        expectNear('background', pixels.subarray((width - 1) * 4, (width - 1) * 4 + 3), [3, 2, 1], 0);
    }
}

// The angles of a sphere, folded into two numbers a cell as #89 suggests, match the measured ones.
function testStoredNormals(gl: WebGL2RenderingContext) {
    const size = 32, angles = new Float32Array(size ** 3 * 2);
    for (let i = 0; i < size ** 3; i++) {
        const p = [i % size, Math.floor(i / size) % size, Math.floor(i / size / size)].map(v => (v + 0.5) / size * 2.4 - 1.2);
        const sum = Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]);
        const [x, y] = [p[0] / sum, p[1] / sum], folded = p[2] < 0;
        angles[i * 2] = folded ? (1 - Math.abs(y)) * (x < 0 ? -1 : 1) : x;
        angles[i * 2 + 1] = folded ? (1 - Math.abs(x)) * (y < 0 ? -1 : 1) : y;
    }
    const main = `void main() {
        Ray ray = rayMarch(vec3(vTexcoord * 1.6 - 0.8, 2.0), vec3(0, 0, -1));
        out_rgba = vec4(ray.normal, float(ray.hit));
    }`;
    const stored = draw(gl, {
        map: SPHERE,
        textures: {angles: {data: angles, width: size, height: size, depth: size, format: 'rg16f'}},
        surfaceNormal: `vec3 surfaceNormal(vec3 point) {
            vec2 stored = texture(angles, (point + 1.2) / 2.4).rg;
            vec3 n = vec3(stored, 1.0 - abs(stored.x) - abs(stored.y));
            float fold = max(-n.z, 0.0);
            return n + vec3(n.x < 0.0 ? fold : -fold, n.y < 0.0 ? fold : -fold, 0.0);
        }`,
    }, main);
    const measured = draw(gl, {map: SPHERE}, main);
    for (let i = 3; i < measured.length; i += 4) if (stored[i] !== measured[i]) throw Error('Stored angles moved the surface');
    expectNear('stored angles', stored, measured, 0.01);
}

function testErrors(gl: WebGL2RenderingContext) {
    const good: SceneTexture = {data: new Uint8Array(4), width: 2, height: 2, format: 'r8'};
    const most = gl.getParameter(gl.MAX_TEXTURE_SIZE), units = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);
    const wrong = (paint: object) => ({paint: {...good, ...paint}}) as SceneTextures;
    const records = {format: 'rgba32f', data: new Float32Array(16), filter: 'nearest'};
    const requiresRecords = /textures\.paint: rgba32f requires a 2D Float32Array and nearest filtering/;
    const cases: [SceneTextures, RegExp][] = [
        [{'my paint': good}, /textures: "my paint" is not a valid GLSL name/],
        [{gl_paint: good}, /"gl_paint" is not a valid/],
        [{a__b: good}, /"a__b" is not a valid/],
        [wrong({format: 'rgb8'}), /textures\.paint: format must be one of r8, .*received rgb8/],
        [wrong({format: undefined}), /textures\.paint: format must be one of/],
        [wrong({width: 0}), /textures\.paint: width must be a whole number/],
        [wrong({height: 1.5}), /textures\.paint: height must be a whole number/],
        [wrong({width: most + 1}), new RegExp(`textures\\.paint: width .*from 1 to ${most} on this GPU`)],
        [wrong({depth: 0}), /textures\.paint: depth must be a whole number/],
        [wrong({depth: 2}), /textures\.paint: 2 × 2 × 2 texels of r8 need 8 values, received 4/],
        [wrong({format: 'rg8'}), /textures\.paint: 2 × 2 texels of rg8 need 8 values, received 4/],
        [wrong({data: new Float32Array(4)}), /textures\.paint: r8 data must be a Uint8Array/],
        [wrong({format: 'r16f'}), /textures\.paint: r16f data must be a Float32Array/],
        [wrong({...records, filter: 'linear'}), requiresRecords],
        [wrong({...records, depth: 1}), requiresRecords],
        [wrong({...records, data: new Uint16Array(16)}), requiresRecords],
        [wrong({filter: 'cubic'}), /textures\.paint: filter must be/],
        [wrong({wrap: 'mirror'}), /textures\.paint: wrap must be/],
        [wrong({srgb: true}), /textures\.paint: srgb needs the rgba8 format/],
        [Object.fromEntries(Array.from({length: units - 1}, (_, i) => [`paint${i}`, good])), new RegExp(`room for ${units - 2} in a scene, received ${units - 1}`)],
    ];
    for (const [textures, pattern] of cases) {
        let message = 'no error';
        try {
            createRenderer(gl.canvas, {maxSamples: 1, scene: {textures}}).dispose();
        } catch (error) {
            message = error instanceof Error ? error.message : String(error);
        }
        if (!pattern.test(message)) throw Error(`Expected ${pattern}, received "${message}"`);
    }
    // Every slot that is left can be used at once.
    const full = Array.from({length: units - 2}, (_, i) => `paint${i}`);
    const pixels = draw(gl, {
        map: SPHERE,
        textures: Object.fromEntries(full.map((name, i) => [name, {data: new Float32Array([i + 1]), width: 1, height: 1, format: 'r16f'} as SceneTexture])),
    }, `void main() { out_rgba = vec4(${full.map(name => `texture(${name}, vec2(0.5)).r`).join(' + ')}); }`);
    expectNear('every slot', pixels.subarray(0, 1), [full.length * (full.length + 1) / 2], 1e-3);
    if (gl.getError() !== gl.NO_ERROR || gl.getParameter(gl.ACTIVE_TEXTURE) !== gl.TEXTURE0) throw Error('Textures left the context in a different state');
    return cases.length;
}

export async function testTextures(gl: WebGL2RenderingContext) {
    testFormats(gl);
    await testSettings(gl);
    testSky(gl);
    testPanorama(gl);
    testBackground(gl);
    testStoredNormals(gl);
    const rejected = testErrors(gl);
    return `Six formats came back in 2D and 3D and rgba32f in 2D through every scene function; filter, wrap, sRGB and bitmaps work; a sun in a texture was found; a 360° photo reads the right way round and can hide from the camera; stored angles match; ${rejected} mistakes were named.`;
}
