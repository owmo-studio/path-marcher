import type { CameraSettings, PrintView } from './camera.js';
import type { RenderSize } from './render-buckets.js';
declare const DISPLAYS: {
    go: {
        columns: number;
        rows: number;
        width: number;
        height: number;
        aspect: number;
    };
    portrait: {
        columns: number;
        rows: number;
        width: number;
        height: number;
        aspect: number;
    };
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
/** All views of a stereo image at once. The viewpoints run from `offset` - `spread` / 2 to `offset` + `spread` / 2. */
export interface StereoView extends PrintView {
    /** Distance between the first and the last viewpoint in scene units. */
    spread: number;
    /** Interlaced views: columns of pixels for each lens, which don't have to be a whole number, and the number of separate views. */
    lens?: {
        columns: number;
        views?: number;
    };
    /** Separate views next to each other, and the proportions of each when it's shown. */
    grid?: {
        columns: number;
        rows: number;
        aspect: number;
    };
}
/** The size of the whole image in pixels: the canvas needs to have it, or the regions that it's divided into. */
export declare function stereoSize(settings: StereoSettings): RenderSize;
/**
 * The strips are slightly wider than the lenses: away from the middle of the print, you look through the lenses at a slant and see
 * what's further out. At half the viewing angle you see exactly the edge of a lens's own strip, which says how far behind the lenses
 * the print is, as light sees it.
 */
export declare function estimateOpticalPitch(mechanicalPitch: number, viewingDistance: number, viewingAngle?: number): number;
/**
 * The camera and all views of a stereo image. What the camera shows at the distance of `lookAt` sits on the paper or the screen. Every
 * viewpoint looks straight ahead through a skewed frustum, so that this area stays still from view to view.
 */
export declare function placeStereo(settings: StereoSettings, camera: CameraSettings, image: RenderSize): {
    camera: CameraSettings;
    printView: StereoView;
};
/**
 * The canvas as a PNG file. A lenticular print says how large it is, because any scaling would change the spacing of the strips. The
 * name of a quilt ends with its grid, such as wave_qs11x6a0.5625.png, which Looking Glass displays and software read.
 */
export declare function createStereoFile(canvas: HTMLCanvasElement | OffscreenCanvas, settings: StereoSettings, name?: string): Promise<File>;
export {};
