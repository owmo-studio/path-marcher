import type {CameraSettings, PrintView} from './path-marcher.js';

/** A lenticular sheet, and where the print is seen from. */
export interface LensSheet {
    /** Lenses per inch, as the maker gives it. */
    lpi: number;
    /** Full viewing angle in degrees, as the maker gives it. */
    angle: number;
    /** From the eye to the print, in inches. */
    distance: number;
}

/** The maker's numbers, or the optical pitch from a printed pitch test, which replaces them. */
export type LensPitch = Pick<LensSheet, 'lpi' | 'angle'> & {opticalPitch?: number} | Partial<Pick<LensSheet, 'lpi' | 'angle'>> & {
    /** Printed strips per inch that match the sheet when seen from `distance`. It includes the real sheet, the printer and that distance. */
    opticalPitch: number;
};

export type LenticularOptions = LensPitch & {
    /** From the eye to the print, in inches. */
    distance: number;
    /** Size of the print in inches. */
    width: number;
    height: number;
    /** Pixels per inch that the printer takes. */
    dpi: number;
    /** The scene's camera. What it shows at the distance of `lookAt` sits on the paper. */
    camera: CameraSettings;
    /** From the first viewpoint to the last, as a share of the distance to the paper. A sixth by default. More gives more depth and more blur, and a fifth is about the most to try. */
    spread?: number;
    /** Number of separate views. Left out, every column of pixels has a viewpoint of its own. */
    views?: number;
    /** Leave the camera where it is, instead of placing it where the print is seen from. */
    keepCamera?: boolean;
};

/** What to render. The canvas needs exactly this size. */
export interface LenticularPrint {
    width: number;
    height: number;
    camera: CameraSettings;
    printView: PrintView;
}

function checkLengths(options: Record<string, unknown>, names: string[]) {
    for (const name of names) if (!(Number.isFinite(options[name]) && options[name] as number > 0)) throw Error(`${name} must be above 0, received ${options[name]}`);
}

/**
 * Printed strips per inch that match a sheet, worked out from the maker's numbers. The strips are slightly wider than the lenses: away
 * from the middle of the print, you look through the lenses at a slant and see what's further out. At half the viewing angle you see
 * exactly the edge of a lens's own strip, which says how far behind the lenses the print is, as light sees it.
 */
export function opticalPitch({lpi, angle, distance}: LensSheet) {
    checkLengths({lpi, angle, distance}, ['lpi', 'angle', 'distance']);
    if (angle >= 180) throw Error(`angle must be below 180 degrees, received ${angle}`);
    const depth = 0.5 / lpi / Math.tan(angle * Math.PI / 360);
    return lpi / (1 + depth / distance);
}

/**
 * Settings for a finished, interlaced lenticular print in one render. The camera moves along its line of sight to where the print is
 * seen from, and its focal length changes to frame the same area at `lookAt`. Every viewpoint looks straight ahead through a skewed
 * frustum, so that area stays still from view to view.
 */
export function lenticular(options: LenticularOptions): LenticularPrint {
    const {width, height, dpi, distance, spread = 1 / 6, views, keepCamera = false} = options;
    checkLengths({...options}, ['width', 'height', 'dpi', 'distance', ...options.opticalPitch === undefined ? [] : ['opticalPitch']]);
    const pitch = options.opticalPitch ?? opticalPitch(options as LensSheet);
    if (!(spread >= 0 && Number.isFinite(spread))) throw Error(`spread must be 0 or above, received ${spread}`);
    if (options.camera.orthoScale) throw Error('A lenticular print needs a camera with perspective, without orthoScale');
    let {camera} = options;
    if (!keepCamera) {
        const {position, lookAt, focalLength, sensorHeight} = camera;
        const away = Math.hypot(...position.map((value, i) => value - lookAt[i])), frame = away * sensorHeight / focalLength;
        const moved = distance * frame / height / away;
        camera = {
            ...camera,
            position: position.map((value, i) => lookAt[i] + (value - lookAt[i]) * moved) as CameraSettings['position'],
            focalLength: sensorHeight * distance / height,
        };
    }
    const paper = Math.hypot(...camera.position.map((value, i) => value - camera.lookAt[i]));
    return {
        width: Math.round(width * dpi),
        height: Math.round(height * dpi),
        camera,
        printView: {offset: 0, distance: paper, lens: {columns: dpi / pitch, spread: spread * paper, ...views !== undefined && {views}}},
    };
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
export async function createPrintFile(canvas: HTMLCanvasElement | OffscreenCanvas, {dpi}: {dpi: number}): Promise<Blob> {
    checkLengths({dpi}, ['dpi']);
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
