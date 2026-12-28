import type {CameraSettings, PrintView} from './camera.js';
import type {RenderSize} from './render-buckets.js';

// Sheets are mostly sold with 30 to 55 degrees.
const VIEWING_ANGLE = 50;
// From the first viewpoint to the last, as a share of the distance to the paper. Lenticular printers suggest a sixth to a fifth.
const SPREAD = 1 / 6;

/**
 * A 3D lenticular print: the paper, the lens sheet that goes on top, and where it's seen from. Lengths are in inches, and a pitch is
 * a number per inch.
 */
export interface LenticularSettings {
    /** Size of the print. */
    width: number;
    height: number;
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
    /**
     * How much depth, from -1 to 1. 0 is the usual amount, -1 is flat, and 1 is twice as much. At 0, the first and the last
     * viewpoint are a sixth of the distance to the paper apart. More depth blurs what's far from the paper. Default: 0.
     */
    depthAdjustment?: number;
    /** Number of separate views. Left out, every column of pixels has a viewpoint of its own. */
    views?: number;
    /** Leave the scene's camera where it is, instead of moving it to where the print is seen from. Default: false. */
    keepCamera?: boolean;
}

/** Every view of a lenticular print at once, interlaced. The viewpoints run from `offset` - `spread` / 2 to `offset` + `spread` / 2. */
export interface InterlacedView extends PrintView {
    lens?: {
        /** Columns of pixels for each lens. It doesn't have to be a whole number: a column that covers two strips shares its samples between them. */
        columns: number;
        /** Distance between the first and the last viewpoint in scene units. */
        spread: number;
        views?: number;
    };
}

function checkSettings(settings: LenticularSettings) {
    const {mechanicalPitch, opticalPitch, viewingAngle = VIEWING_ANGLE, depthAdjustment = 0, views} = settings;
    if (mechanicalPitch === undefined && opticalPitch === undefined) throw Error('lenticular needs a mechanicalPitch, the LPI of the lens sheet, or an opticalPitch from a pitch test');
    for (const name of ['width', 'height', 'dpi', 'viewingDistance', 'mechanicalPitch', 'opticalPitch'] as const) {
        const value = settings[name];
        if (value === undefined && name.endsWith('Pitch')) continue;
        if (!(Number.isFinite(value) && value! > 0)) throw Error(`lenticular.${name} must be above 0, received ${value}`);
    }
    if (mechanicalPitch && opticalPitch && Math.abs(opticalPitch / mechanicalPitch - 1) > 0.1) {
        throw Error(`lenticular.opticalPitch must be within 10% of the mechanical pitch of ${mechanicalPitch}, received ${opticalPitch}`);
    }
    if (!(viewingAngle > 0 && viewingAngle < 180)) throw Error(`lenticular.viewingAngle must be between 0 and 180 degrees, received ${viewingAngle}`);
    if (!(Math.abs(depthAdjustment) <= 1)) throw Error(`lenticular.depthAdjustment must be from -1 to 1, received ${depthAdjustment}`);
    if (views !== undefined && !(Number.isSafeInteger(views) && views > 0)) throw Error(`lenticular.views must be a whole number above 0, received ${views}`);
}

/** The size of a print in pixels, which the canvas needs to have. */
export function printSize(settings: LenticularSettings): RenderSize {
    checkSettings(settings);
    const {width, height, dpi} = settings;
    return {width: Math.round(width * dpi), height: Math.round(height * dpi)};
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
 * The camera and view of a print. What the camera shows at the distance of `lookAt` sits on the paper. The camera moves along its line
 * of sight to where the print is seen from, and its focal length changes to frame the same area there. Every viewpoint looks straight
 * ahead through a skewed frustum, so that area stays still from view to view.
 */
export function placeLenticular(settings: LenticularSettings, camera: CameraSettings, canvas: RenderSize): {camera: CameraSettings; printView: InterlacedView} {
    const size = printSize(settings);
    if (canvas.width !== size.width || canvas.height !== size.height) {
        throw Error(`This lenticular print needs a canvas of ${size.width}×${size.height} pixels, received ${canvas.width}×${canvas.height}. printSize() gives the size.`);
    }
    if (camera.orthoScale) throw Error('A lenticular print needs a camera with perspective, without orthoScale');
    const {height, dpi, viewingDistance, opticalPitch = estimateOpticalPitch(settings.mechanicalPitch!, viewingDistance, settings.viewingAngle), depthAdjustment = 0, views, keepCamera} = settings;
    const {position, lookAt, focalLength, sensorHeight} = camera;
    let distance = Math.hypot(...position.map((value, i) => value - lookAt[i]));
    if (!keepCamera) {
        const frame = distance * sensorHeight / focalLength, moved = viewingDistance * frame / height;
        camera = {
            ...camera,
            position: position.map((value, i) => lookAt[i] + (value - lookAt[i]) * moved / distance) as CameraSettings['position'],
            focalLength: sensorHeight * viewingDistance / height,
        };
        distance = moved;
    }
    return {camera, printView: {offset: 0, distance, lens: {columns: dpi / opticalPitch, spread: SPREAD * (1 + depthAdjustment) * distance, views}}};
}

function checksum(bytes: Uint8Array) {
    let sum = 0xffffffff;
    for (const byte of bytes) {
        sum ^= byte;
        for (let bit = 0; bit < 8; bit++) sum = sum & 1 ? sum >>> 1 ^ 0xedb88320 : sum >>> 1;
    }
    return ~sum >>> 0;
}

/**
 * The canvas as a PNG file that says how large it is, so that it opens and prints at its true size. Any scaling would change the
 * spacing of the strips.
 */
export async function createPrintFile(canvas: HTMLCanvasElement | OffscreenCanvas, {dpi}: Pick<LenticularSettings, 'dpi'>): Promise<Blob> {
    if (!(dpi > 0 && Number.isFinite(dpi))) throw Error(`dpi must be above 0, received ${dpi}`);
    const picture = 'convertToBlob' in canvas ? await canvas.convertToBlob() : await new Promise<Blob | null>(resolve => canvas.toBlob(resolve));
    if (!picture) throw Error('The browser could not save the canvas');
    // A pHYs chunk: its length, its name, pixels per metre across and down, the unit, and a checksum of all but the length.
    const chunk = new Uint8Array(21), view = new DataView(chunk.buffer), perMetre = Math.round(dpi / 0.0254);
    view.setUint32(0, 9);
    chunk.set([112, 72, 89, 115], 4);
    view.setUint32(8, perMetre);
    view.setUint32(12, perMetre);
    chunk[16] = 1;
    view.setUint32(17, checksum(chunk.subarray(4, 17)));
    // It goes after the signature and the header, which always take 33 bytes.
    return new Blob([picture.slice(0, 33), chunk, picture.slice(33)], {type: 'image/png'});
}
