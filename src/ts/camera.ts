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
}
