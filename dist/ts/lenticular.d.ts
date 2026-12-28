import type { CameraSettings, PrintView } from './camera.js';
import type { RenderSize } from './render-buckets.js';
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
/** The size of a print in pixels, which the canvas needs to have. */
export declare function printSize(settings: LenticularSettings): RenderSize;
/**
 * The strips are slightly wider than the lenses: away from the middle of the print, you look through the lenses at a slant and see
 * what's further out. At half the viewing angle you see exactly the edge of a lens's own strip, which says how far behind the lenses
 * the print is, as light sees it.
 */
export declare function estimateOpticalPitch(mechanicalPitch: number, viewingDistance: number, viewingAngle?: number): number;
/**
 * The camera and view of a print. What the camera shows at the distance of `lookAt` sits on the paper. The camera moves along its line
 * of sight to where the print is seen from, and its focal length changes to frame the same area there. Every viewpoint looks straight
 * ahead through a skewed frustum, so that area stays still from view to view.
 */
export declare function placeLenticular(settings: LenticularSettings, camera: CameraSettings, canvas: RenderSize): {
    camera: CameraSettings;
    printView: InterlacedView;
};
/**
 * The canvas as a PNG file that says how large it is, so that it opens and prints at its true size. Any scaling would change the
 * spacing of the strips.
 */
export declare function createPrintFile(canvas: HTMLCanvasElement | OffscreenCanvas, { dpi }: Pick<LenticularSettings, 'dpi'>): Promise<Blob>;
