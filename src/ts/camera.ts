export interface CameraSettings {
    position: [number, number, number];
    lookAt: [number, number, number];
    focalLength: number;
    sensorHeight: number;
    fStop: number;
    orthoScale?: number;
}

export interface PrintView {
    /** Horizontal eye displacement in scene units, positive toward image right. */
    offset: number;
    /** Axial distance to the registration plane. Defaults to the look-at plane. */
    distance?: number;
}
