export interface CameraSettings {
    position: [number, number, number];
    lookAt: [number, number, number];
    /** Lens focal length in millimetres. With sensorHeight it sets the vertical field of view. */
    focalLength: number;
    /** Sensor height in millimetres. */
    sensorHeight: number;
    /** Aperture f-number. 0 renders a pinhole without depth of field. */
    fStop: number;
    /** Length of one scene unit in metres (default 1). Scales the aperture for depth of field. */
    sceneUnit?: number;
    orthoScale?: number;
}

export interface PrintView {
    /** Horizontal eye displacement in scene units, positive toward image right. */
    offset: number;
    /** Axial distance to the registration plane. Defaults to the look-at plane. */
    distance?: number;
    /**
     * Render every view of a lenticular print at once, already interlaced: each column of pixels gets the view that its place under
     * the lens shows. `lenticular` in `@owmo/path-marcher/lenticular` works it out from the lens sheet and the print. The viewpoints run from `offset` - `spread` / 2 to `offset` + `spread` / 2.
     */
    lens?: {
        /**
         * Columns of pixels for each lens: the printer's pixels per inch divided by the printed strips per inch. It
         * doesn't have to be a whole number. A column that covers two strips shares its samples between them.
         */
        columns: number;
        /** Distance between the first and the last viewpoint in scene units. A sixth of `distance` is a good start. */
        spread: number;
        /** Number of separate views. Left out, every column has a viewpoint of its own. */
        views?: number;
        /** Moves the lenses to the right, in columns. At 0, one lens sits in the middle of the image. */
        start?: number;
    };
}
