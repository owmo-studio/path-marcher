export interface CameraSettings {
    position: [number, number, number];
    /** The point that the camera faces, in the middle of the picture. */
    lookAt: [number, number, number];
    /** The point to focus on, anywhere in front of the camera. Everything at its depth is sharp. Defaults to lookAt. */
    focusAt?: [number, number, number];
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
