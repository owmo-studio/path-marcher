import {rejectUnknownNames, settingNames} from './old-names.js';

export interface CameraSettings {
    /** Default: [0, 0, 4]. */
    position?: [number, number, number];
    /**
     * The point that the camera faces, in the middle of the picture. The picture stays upright, with y at the top. Straight down,
     * x goes to the right and -z is at the top, and straight up, +z is. Default: [0, 0, 0].
     */
    lookAt?: [number, number, number];
    /** The point to focus on, anywhere in front of the camera. Everything at its depth is sharp. Defaults to lookAt. */
    focusAt?: [number, number, number];
    /** Lens focal length in millimetres. With sensorHeight it sets the vertical field of view. Default: 35. */
    focalLength?: number;
    /** Sensor height in millimetres. Default: 24, a full-frame camera. */
    sensorHeight?: number;
    /** Aperture f-number. 0 renders a pinhole without depth of field. Default: 0. */
    fStop?: number;
    /** Length of one scene unit in metres (default 1). Scales the aperture for depth of field. */
    sceneUnit?: number;
    /** Height of the picture in scene units, for an orthographic view without perspective. */
    orthoScale?: number;
}

/** A camera with its defaults filled in. */
export type Camera = CameraSettings & Required<Pick<CameraSettings, 'position' | 'lookAt' | 'focalLength' | 'sensorHeight' | 'fStop'>>;

const NAMES = settingNames<CameraSettings>({
    position: true, lookAt: true, focusAt: true, focalLength: true, sensorHeight: true, fStop: true, sceneUnit: true, orthoScale: true,
});

export function resolveCamera(camera: CameraSettings = {}): Camera {
    rejectUnknownNames(camera, NAMES, 'camera.');
    const {position = [0, 0, 4], lookAt = [0, 0, 0], focalLength = 35, sensorHeight = 24, fStop = 0, ...others} = camera;
    return {position, lookAt, focalLength, sensorHeight, fStop, ...others};
}
