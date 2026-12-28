import type { CameraSettings, PrintView } from './path-marcher.js';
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
export type LensPitch = Pick<LensSheet, 'lpi' | 'angle'> & {
    opticalPitch?: number;
} | Partial<Pick<LensSheet, 'lpi' | 'angle'>> & {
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
/**
 * Printed strips per inch that match a sheet, worked out from the maker's numbers. The strips are slightly wider than the lenses: away
 * from the middle of the print, you look through the lenses at a slant and see what's further out. At half the viewing angle you see
 * exactly the edge of a lens's own strip, which says how far behind the lenses the print is, as light sees it.
 */
export declare function opticalPitch({ lpi, angle, distance }: LensSheet): number;
/**
 * Settings for a finished, interlaced lenticular print in one render. The camera moves along its line of sight to where the print is
 * seen from, and its focal length changes to frame the same area at `lookAt`. Every viewpoint looks straight ahead through a skewed
 * frustum, so that area stays still from view to view.
 */
export declare function lenticular(options: LenticularOptions): LenticularPrint;
/**
 * The canvas as a PNG file that says how large it is, so that it opens and prints at its true size. Any scaling would change the
 * spacing of the strips.
 */
export declare function createPrintFile(canvas: HTMLCanvasElement | OffscreenCanvas, { dpi }: {
    dpi: number;
}): Promise<Blob>;
