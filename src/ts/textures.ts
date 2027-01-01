import type {GLResources} from './gl-resources.js';
import {rejectUnknownNames, settingNames} from './old-names.js';

/** The draw pass keeps its beauty image on unit 0 and the Sobol table on unit 1. Its other images come next, then the scene. */
export const FIRST_FREE_UNIT = 2;

export type TextureFormat = 'r8' | 'rg8' | 'rgba8' | 'r16f' | 'rg16f' | 'rgba16f' | 'rgba32f';

/** Data that scene code reads with texture(name, place), where place runs from 0 to 1 along each side. */
export interface SceneTexture {
    /**
     * The values, row by row from the bottom and then layer by layer. 8-bit formats take a Uint8Array.
     * rgba32f requires nearest filtering and a 2D Float32Array.
     * 16-bit formats take a Float32Array, or a Uint16Array of half floats. A 2D rgba8 texture also takes an
     * ImageBitmap, whose first row counts as the bottom one, so create it with `imageOrientation: 'flipY'`.
     */
    data: Uint8Array | Uint8ClampedArray | Uint16Array | Float32Array | ImageBitmap;
    /** Size in texels. An ImageBitmap brings its own. */
    width?: number;
    height?: number;
    /** Layers of a 3D texture. Left out, the texture is 2D. */
    depth?: number;
    /** Defaults to rgba8 for an ImageBitmap. Otherwise required. */
    format?: TextureFormat;
    /** 'linear' (default) blends neighboring texels, and 'nearest' doesn't. */
    filter?: 'linear' | 'nearest';
    /** 'clamp' (default) holds the values at the edges, and 'repeat' tiles the texture. */
    wrap?: 'clamp' | 'repeat';
    /** Read rgba8 color stored as sRGB, as most pictures are, in the linear light that scenes work in. */
    srgb?: boolean;
}

export type SceneTextures = Record<string, SceneTexture>;

const FORMATS: Record<TextureFormat, {channels: number; internal: 'R8' | 'RG8' | 'RGBA8' | 'R16F' | 'RG16F' | 'RGBA16F' | 'RGBA32F'; layout: 'RED' | 'RG' | 'RGBA'; half: boolean}> = {
    r8: {channels: 1, internal: 'R8', layout: 'RED', half: false},
    rg8: {channels: 2, internal: 'RG8', layout: 'RG', half: false},
    rgba8: {channels: 4, internal: 'RGBA8', layout: 'RGBA', half: false},
    r16f: {channels: 1, internal: 'R16F', layout: 'RED', half: true},
    rg16f: {channels: 2, internal: 'RG16F', layout: 'RG', half: true},
    rgba32f: {channels: 4, internal: 'RGBA32F', layout: 'RGBA', half: false},
    rgba16f: {channels: 4, internal: 'RGBA16F', layout: 'RGBA', half: true},
};

const isBitmap = (data: unknown): data is ImageBitmap => typeof ImageBitmap !== 'undefined' && data instanceof ImageBitmap;

/** GLSL declarations, so that scene code can use each name as it is. */
export function declareTextures(textures: SceneTextures = {}) {
    return Object.entries(textures).map(([name, {depth}]) => {
        if (!/^[A-Za-z_]\w*$/.test(name) || /^(gl_|webgl_|_webgl_)|__/.test(name)) throw Error(`textures: "${name}" is not a valid GLSL name`);
        return `uniform highp ${depth === undefined ? 'sampler2D' : 'sampler3D'} ${name};`;
    }).join('\n');
}

/** Check everything that can be checked before any memory is used, and fill in the defaults. */
const NAMES = settingNames<SceneTexture>({data: true, width: true, height: true, depth: true, format: true, filter: true, wrap: true, srgb: true});

function resolve(gl: WebGL2RenderingContext, name: string, texture: SceneTexture) {
    const fail = (message: string) => Error(`textures.${name}: ${message}`);
    rejectUnknownNames(texture, NAMES, `textures.${name}.`);
    const {data, depth, filter = 'linear', wrap = 'clamp', srgb = false} = texture;
    const bitmap = isBitmap(data);
    const {format = bitmap ? 'rgba8' : undefined, width = bitmap ? data.width : undefined, height = bitmap ? data.height : undefined} = texture;
    if (!format || !Object.prototype.hasOwnProperty.call(FORMATS, format)) {
        throw fail(`format must be one of ${Object.keys(FORMATS).join(', ')}, received ${format}`);
    }
    if (format === 'rgba32f' && (!(data instanceof Float32Array) || filter !== 'nearest' || depth !== undefined))
        throw fail('rgba32f requires a 2D Float32Array and nearest filtering');
    if (filter !== 'linear' && filter !== 'nearest') throw fail(`filter must be 'linear' or 'nearest', received ${filter}`);
    if (wrap !== 'clamp' && wrap !== 'repeat') throw fail(`wrap must be 'clamp' or 'repeat', received ${wrap}`);
    if (srgb && format !== 'rgba8') throw fail(`srgb needs the rgba8 format, received ${format}`);

    const most: number = gl.getParameter(depth === undefined ? gl.MAX_TEXTURE_SIZE : gl.MAX_3D_TEXTURE_SIZE);
    const sides = depth === undefined ? {width, height} : {width, height, depth};
    for (const [side, size] of Object.entries(sides)) {
        if (!Number.isInteger(size) || size! < 1 || size! > most) {
            throw fail(`${side} must be a whole number from 1 to ${most} on this GPU, received ${size}`);
        }
    }

    const {channels, internal, layout, half} = FORMATS[format];
    if (bitmap) {
        if (format !== 'rgba8' || depth !== undefined) throw fail('an ImageBitmap can only fill a 2D rgba8 texture');
        if (width !== data.width || height !== data.height) throw fail(`the ImageBitmap is ${data.width} × ${data.height}, not ${width} × ${height}`);
    } else {
        const fits = format === 'rgba32f' || (half ? data instanceof Float32Array || data instanceof Uint16Array : data instanceof Uint8Array || data instanceof Uint8ClampedArray);
        if (!fits) throw fail(`${format} data must be a ${half ? 'Float32Array, or a Uint16Array of half floats' : 'Uint8Array'}`);
        const expected = width! * height! * (depth ?? 1) * channels;
        if (data.length !== expected) {
            throw fail(`${[width, height, ...depth === undefined ? [] : [depth]].join(' × ')} texels of ${format} need ${expected} values, received ${data.length}`);
        }
    }
    return {
        data, width: width!, height: height!, depth,
        internal: srgb ? gl.SRGB8_ALPHA8 : gl[internal],
        layout: gl[layout],
        type: format === 'rgba32f' ? gl.FLOAT : !half ? gl.UNSIGNED_BYTE : data instanceof Float32Array ? gl.FLOAT : gl.HALF_FLOAT,
        filter: filter === 'linear' ? gl.LINEAR : gl.NEAREST,
        wrap: wrap === 'clamp' ? gl.CLAMP_TO_EDGE : gl.REPEAT,
    };
}

export interface LoadedTextures {
    /** Point the current program's samplers at the textures. */
    bind(): void;
}

/**
 * Upload a scene's textures. Each keeps a texture unit of its own, from `firstUnit` on, until the
 * resources are released.
 */
export function loadTextures(resources: GLResources, textures: SceneTextures = {}, firstUnit = FIRST_FREE_UNIT): LoadedTextures {
    const {gl} = resources;
    const names = Object.keys(textures);
    if (!names.length) return {bind() {}};
    declareTextures(textures); // rejects invalid names
    const room = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) - firstUnit;
    if (names.length > room) throw Error(`textures: this GPU has room for ${room} in ${firstUnit > FIRST_FREE_UNIT ? 'a scene with these passes' : 'a scene'}, received ${names.length}`);
    const resolved = names.map(name => resolve(gl, name, textures[name]));

    // Don't blame a texture for an error that was already there.
    const earlier = gl.getError();
    if (earlier !== gl.NO_ERROR) throw Error(`WebGL setup failed (0x${earlier.toString(16)})`);
    // Rows are packed tightly, whatever their length.
    const alignment = gl.getParameter(gl.UNPACK_ALIGNMENT);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    try {
        resolved.forEach(({data, width, height, depth, internal, layout, type, filter, wrap}, i) => {
            const target = depth === undefined ? gl.TEXTURE_2D : gl.TEXTURE_3D;
            gl.activeTexture(gl.TEXTURE0 + firstUnit + i);
            gl.bindTexture(target, resources.texture());
            gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filter);
            gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter);
            gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap);
            gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap);
            if (depth === undefined) {
                gl.texStorage2D(target, 1, internal, width, height);
            } else {
                gl.texParameteri(target, gl.TEXTURE_WRAP_R, wrap);
                gl.texStorage3D(target, 1, internal, width, height, depth);
            }
            let error = gl.getError();
            if (error === gl.NO_ERROR) {
                if (isBitmap(data)) gl.texSubImage2D(target, 0, 0, 0, width, height, layout, type, data);
                else if (depth === undefined) gl.texSubImage2D(target, 0, 0, 0, width, height, layout, type, data);
                else gl.texSubImage3D(target, 0, 0, 0, 0, width, height, depth, layout, type, data);
                error = gl.getError();
            }
            if (error !== gl.NO_ERROR) {
                const reason = error === gl.OUT_OF_MEMORY ? 'the GPU has no room for it' : 'the GPU refused it';
                throw Error(`textures.${names[i]}: ${reason} (0x${error.toString(16)})`);
            }
        });
    } finally {
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, alignment);
        gl.activeTexture(gl.TEXTURE0);
    }
    return {
        bind() {
            const program = gl.getParameter(gl.CURRENT_PROGRAM);
            names.forEach((name, i) => gl.uniform1i(gl.getUniformLocation(program, name), firstUnit + i));
        },
    };
}
