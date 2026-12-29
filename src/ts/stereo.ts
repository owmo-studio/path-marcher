import type {Camera} from './camera.js';
import {OLD_PRINT, rejectOldNames, rejectUnknownNames, settingNames} from './old-names.js';
import type {RenderSize} from './render-buckets.js';

// Lens sheets are mostly sold with 30 to 55 degrees.
const VIEWING_ANGLE = 50;
// Looking Glass recommends both for its displays: how far the views swing around the picture, and how tall the picture looks to the viewer.
const QUILT_CONE = 35, QUILT_HEIGHT = 14;
// Distance to a TV in heights of its picture. From there, a pixel of 1080 rows is as large as the eye can resolve, a sixtieth of a degree.
const TV_DISTANCE = 3.2;
const DISPLAYS = {
    go: {columns: 11, rows: 6, width: 4092, height: 4092, aspect: 0.5625},
    portrait: {columns: 8, rows: 6, width: 3360, height: 3360, aspect: 0.75},
};

interface StereoCamera {
    /**
     * How much depth, from -1 to 1. 0 is the usual amount for the layout, -1 is flat, and 1 is twice as much. On a lens sheet or a
     * light field display, more depth blurs what's far in front of or behind the picture. Default: 0.
     */
    depthAdjustment?: number;
    /**
     * Whose view shapes the perspective. 'human' moves the camera to where the picture is seen from and changes its focal length to keep
     * the same area in the picture, so depth looks natural. 'camera' uses the position and focal length of the scene's camera, so a
     * wide or a long lens exaggerates or flattens the depth. Default: 'camera' for side-by-side, which works like a film camera, and
     * 'human' for the others.
     */
    optics?: 'human' | 'camera';
    /**
     * A point that sits on the paper or the screen. What's nearer to the camera floats in front of it, and what's further sinks behind
     * it. Default: the camera's `lookAt`.
     */
    convergeAt?: [number, number, number];
}

/**
 * A 3D lenticular print: the paper, the lens sheet that goes on top, and where it's seen from. Lengths are in inches, and a pitch is
 * a number per inch.
 */
export interface LenticularSettings extends StereoCamera {
    layout: 'lenticular';
    /** Size of the print. */
    printWidth: number;
    printHeight: number;
    /** Pixels per inch that the printer takes. */
    dpi: number;
    /** From the eye to the print. */
    viewingDistance: number;
    /** Lenses per inch of the sheet itself. Sellers call it LPI. It's needed until there's an `opticalPitch`. */
    mechanicalPitch?: number;
    /**
     * Printed strips per inch that line up with the lenses when seen from `viewingDistance`, as found with a pitch test. It's
     * slightly below the mechanical pitch, and also covers what the sheet and the printer are off by. Left out, it's estimated from
     * the mechanical pitch, the viewing distance and the viewing angle.
     */
    opticalPitch?: number;
    /**
     * How many degrees the sheet can turn before its views repeat. It's a property of the sheet, and only makes the estimate of the
     * optical pitch more exact, so it does nothing next to an `opticalPitch`. Default: 50.
     */
    viewingAngle?: number;
    /** Number of separate views. Left out, every column of pixels has a viewpoint of its own. */
    views?: number;
}

/** A grid of views for a light field display. The first is seen from the far left. They run from left to right, and then upward. */
export interface QuiltSettings extends StereoCamera {
    layout: 'quilt';
    /** A Looking Glass display, which sets everything below. */
    display?: keyof typeof DISPLAYS;
    columns?: number;
    rows?: number;
    /** Size of the whole quilt in pixels. */
    width?: number;
    height?: number;
    /** Width of the display divided by its height. The views are stretched to it, so their pixels don't have to be square. */
    aspect?: number;
    /** Angle from the first viewpoint to the last, in degrees around the picture. `depthAdjustment` changes it further. Default: 35. */
    viewCone?: number;
}

/** Two views next to each other for a 3D TV, with the left eye on the left. The TV has to be set to side by side. */
export interface SideBySideSettings extends StereoCamera {
    layout: 'side-by-side';
    /** Size of the picture on the TV in pixels. Default: 1920 × 1080. */
    width?: number;
    height?: number;
    /** Squeeze both views into the width of one, as 3D TVs expect. Without it, the image is twice as wide. Default: true. */
    squeeze?: boolean;
    /**
     * Distance between the two viewpoints in scene units. `depthAdjustment` changes it further. Default: as far as it takes for the
     * furthest background to end up 1/30 of the picture's width apart.
     */
    interaxial?: number;
}

export type StereoSettings = LenticularSettings | QuiltSettings | SideBySideSettings;

/** All views of a stereo image at once, in an even row with the camera in its middle. */
export interface StereoView {
    /** Distance from the camera to the paper or the screen in scene units. */
    distance: number;
    /** Distance between the first and the last viewpoint in scene units. */
    spread: number;
    /** Interlaced views: columns of pixels for each lens, which don't have to be a whole number, and the number of separate views. */
    lens?: {columns: number; views?: number};
    /** Separate views next to each other, and the proportions of each when it's shown. */
    grid?: {columns: number; rows: number; aspect: number};
}

const CAMERA_NAMES = {depthAdjustment: true, optics: true, convergeAt: true} as const;
const NAMES = {
    lenticular: settingNames<LenticularSettings>({
        layout: true, printWidth: true, printHeight: true, dpi: true, viewingDistance: true, mechanicalPitch: true, opticalPitch: true,
        viewingAngle: true, views: true, ...CAMERA_NAMES,
    }),
    quilt: settingNames<QuiltSettings>({layout: true, display: true, columns: true, rows: true, width: true, height: true, aspect: true, viewCone: true, ...CAMERA_NAMES}),
    'side-by-side': settingNames<SideBySideSettings>({layout: true, width: true, height: true, squeeze: true, interaxial: true, ...CAMERA_NAMES}),
};

const isAbove0 = (value?: number) => Number.isFinite(value) && value! > 0;

function checkPrint({mechanicalPitch, opticalPitch, viewingAngle = VIEWING_ANGLE, views, ...settings}: LenticularSettings) {
    if (mechanicalPitch === undefined && opticalPitch === undefined) throw Error('stereo needs a mechanicalPitch, the LPI of the lens sheet, or an opticalPitch from a pitch test');
    const {printWidth, printHeight, dpi, viewingDistance} = settings;
    for (const [name, value] of Object.entries({printWidth, printHeight, dpi, viewingDistance, mechanicalPitch, opticalPitch})) {
        if (!isAbove0(value) && !(value === undefined && name.endsWith('Pitch'))) throw Error(`stereo.${name} must be above 0, received ${value}`);
    }
    if (mechanicalPitch && opticalPitch && Math.abs(opticalPitch / mechanicalPitch - 1) > 0.1) {
        throw Error(`stereo.opticalPitch should be within 10% of the mechanical pitch of ${mechanicalPitch}, received ${opticalPitch}. Leave out mechanicalPitch to use it anyway`);
    }
    if (!(viewingAngle > 0 && viewingAngle < 180)) throw Error(`stereo.viewingAngle must be between 0 and 180 degrees, received ${viewingAngle}`);
    if (views !== undefined && !(Number.isSafeInteger(views) && views > 0)) throw Error(`stereo.views must be a whole number above 0, received ${views}`);
}

/** The grid of a quilt or a side-by-side image, and its size in pixels. */
function findGrid(settings: QuiltSettings | SideBySideSettings) {
    if (settings.layout === 'side-by-side') {
        const {width = 1920, height = 1080, squeeze = true} = settings;
        return checkGrid({columns: 2, rows: 1, width: squeeze ? width : width * 2, height, aspect: width / height});
    }
    const {display} = settings;
    if (display !== undefined && !Object.keys(DISPLAYS).includes(display)) throw Error(`stereo.display must be ${Object.keys(DISPLAYS).join(' or ')}, received ${display}`);
    const usual: Partial<typeof DISPLAYS.go> = display ? DISPLAYS[display] : {};
    const {columns = usual.columns, rows = usual.rows, width = usual.width, height = usual.height, aspect = usual.aspect} = settings;
    return checkGrid({columns, rows, width, height, aspect});
}

function checkGrid(grid: Partial<typeof DISPLAYS.go>) {
    for (const [name, value] of Object.entries(grid)) {
        if (!isAbove0(value) || name !== 'aspect' && !Number.isSafeInteger(value)) {
            throw Error(`stereo.${name} must be ${name === 'aspect' ? 'a number' : 'a whole number'} above 0, received ${value}. A quilt needs a display, or columns, rows, width, height and aspect`);
        }
    }
    const {columns, rows, width, height, aspect} = grid as typeof DISPLAYS.go;
    if (width % columns || height % rows) throw Error(`${columns} × ${rows} views don't fit evenly into ${width}×${height} pixels`);
    return {columns, rows, width, height, aspect};
}

/** The size of the whole image in pixels, such as for listRegions(). */
export function stereoSize(settings: StereoSettings): RenderSize {
    const layout = settings?.layout;
    if (!Object.prototype.hasOwnProperty.call(NAMES, layout)) throw Error(`stereo.layout must be lenticular, quilt or side-by-side, received ${layout}`);
    if (layout === 'lenticular') rejectOldNames(settings, OLD_PRINT, 'stereo.');
    rejectUnknownNames(settings, NAMES[layout], 'stereo.', `A ${layout} image`);
    if (settings.layout !== 'lenticular') {
        const {width, height} = findGrid(settings);
        return {width, height};
    }
    checkPrint(settings);
    const {printWidth, printHeight, dpi} = settings;
    return {width: Math.round(printWidth * dpi), height: Math.round(printHeight * dpi)};
}

/**
 * The strips are slightly wider than the lenses: away from the middle of the print, you look through the lenses at a slant and see
 * what's further out. At half the viewing angle you see exactly the edge of a lens's own strip, which says how far behind the lenses
 * the print is, as light sees it.
 */
export function estimateOpticalPitch(mechanicalPitch: number, viewingDistance: number, viewingAngle = VIEWING_ANGLE) {
    const depth = 0.5 / mechanicalPitch / Math.tan(viewingAngle * Math.PI / 360);
    return mechanicalPitch / (1 + depth / viewingDistance);
}

/**
 * The camera and all views of a stereo image. What the camera shows at the distance of `lookAt` sits on the paper or the screen. Every
 * viewpoint looks straight ahead through a skewed frustum, so that this area stays still from view to view.
 */
export function placeStereo(settings: StereoSettings, camera: Camera, image: RenderSize): {camera: Camera; view: StereoView} {
    const {layout, depthAdjustment = 0, optics = layout === 'side-by-side' ? 'camera' : 'human'} = settings;
    if (!['lenticular', 'quilt', 'side-by-side'].includes(layout)) throw Error(`stereo.layout must be lenticular, quilt or side-by-side, received ${layout}`);
    if (optics !== 'human' && optics !== 'camera') throw Error(`stereo.optics must be human or camera, received ${optics}`);
    if (!(Math.abs(depthAdjustment) <= 1)) throw Error(`stereo.depthAdjustment must be from -1 to 1, received ${depthAdjustment}`);
    const size = stereoSize(settings);
    if (image.width !== size.width || image.height !== size.height) {
        throw Error(`This stereo image needs ${size.width}×${size.height} pixels, received ${image.width}×${image.height}. stereoSize() gives the size.`);
    }
    const {position, lookAt, focalLength, sensorHeight, orthoScale} = camera, {convergeAt = lookAt} = settings, depth = 1 + depthAdjustment;
    const ahead = lookAt.map((value, i) => value - position[i]), away = Math.hypot(...ahead);
    let distance = ahead.reduce((sum, value, i) => sum + value / away * (convergeAt[i] - position[i]), 0);
    if (!(distance > 0)) throw Error('stereo.convergeAt must be in front of the camera');
    // The height of the scene at the paper or the screen.
    const frame = orthoScale || distance * sensorHeight / focalLength;
    // An orthographic camera has no perspective to change.
    if (optics === 'human' && !orthoScale) {
        // The camera moves along its line of sight until the picture looks as tall as it does to the person who sees it.
        const heights = layout === 'lenticular' ? settings.viewingDistance / settings.printHeight : layout === 'quilt' ? 0.5 / Math.tan(QUILT_HEIGHT * Math.PI / 360) : TV_DISTANCE;
        const moved = heights * frame;
        if (away - distance + moved <= 0) throw Error("The camera would move past lookAt. Bring convergeAt closer to it, or use optics: 'camera'");
        camera = {
            ...camera,
            position: position.map((value, i) => value + ahead[i] / away * (distance - moved)) as Camera['position'],
            focalLength: sensorHeight * heights,
        };
        distance = moved;
    }
    if (layout !== 'lenticular') {
        const {columns, rows, aspect} = findGrid(settings), {viewCone = QUILT_CONE} = settings as QuiltSettings, {interaxial} = settings as SideBySideSettings;
        if (!(viewCone > 0 && viewCone < 180)) throw Error(`stereo.viewCone must be between 0 and 180 degrees, received ${viewCone}`);
        if (interaxial !== undefined && !isAbove0(interaxial)) throw Error(`stereo.interaxial must be above 0, received ${interaxial}`);
        // For a TV, this is how far apart the furthest background ends up. 1/30 of the width is less than the distance between two eyes on
        // TVs up to 85 inches, so the eyes never have to turn outward.
        const usual = layout === 'quilt' ? 2 * distance * Math.tan(viewCone * Math.PI / 360) : interaxial ?? frame * aspect / 30;
        return {camera, view: {distance, spread: depth * usual, grid: {columns, rows, aspect}}};
    }
    const {dpi, viewingDistance, mechanicalPitch, viewingAngle, opticalPitch = estimateOpticalPitch(mechanicalPitch!, viewingDistance, viewingAngle), views} = settings;
    // Lenticular printers suggest a sixth to a fifth of the distance.
    return {camera, view: {distance, spread: depth * distance / 6, lens: {columns: dpi / opticalPitch, views}}};
}

function checksum(bytes: Uint8Array) {
    let sum = 0xffffffff;
    for (const byte of bytes) {
        sum ^= byte;
        for (let bit = 0; bit < 8; bit++) sum = sum & 1 ? sum >>> 1 ^ 0xedb88320 : sum >>> 1;
    }
    return ~sum >>> 0;
}

/** Add the resolution to a PNG file, so that it opens and prints at its true size. */
function setResolution(picture: Blob, dpi: number) {
    // A pHYs chunk: its length, its name, pixels per metre across and down, the unit, and a checksum of all but the length.
    const chunk = new Uint8Array(21), view = new DataView(chunk.buffer), perMetre = Math.round(dpi / 0.0254);
    view.setUint32(0, 9);
    chunk.set([112, 72, 89, 115], 4);
    view.setUint32(8, perMetre);
    view.setUint32(12, perMetre);
    chunk[16] = 1;
    view.setUint32(17, checksum(chunk.subarray(4, 17)));
    // It goes after the signature and the header, which always take 33 bytes.
    return [picture.slice(0, 33), chunk, picture.slice(33)];
}

/**
 * The canvas as a PNG file. A lenticular print says how large it is, because any scaling would change the spacing of the strips. The
 * name of a quilt ends with its grid, such as wave_qs11x6a0.5625.png, which Looking Glass displays and software read.
 */
export async function createStereoFile(canvas: HTMLCanvasElement | OffscreenCanvas, settings: StereoSettings, name = 'stereo'): Promise<File> {
    const picture = 'convertToBlob' in canvas ? await canvas.convertToBlob() : await new Promise<Blob | null>(resolve => canvas.toBlob(resolve));
    if (!picture) throw Error('The browser could not save the canvas');
    if (settings.layout === 'quilt') {
        const {columns, rows, aspect} = findGrid(settings);
        name += `_qs${columns}x${rows}a${aspect}`;
    }
    return new File(settings.layout === 'lenticular' ? setResolution(picture, settings.dpi) : [picture], `${name}.png`, {type: 'image/png'});
}
