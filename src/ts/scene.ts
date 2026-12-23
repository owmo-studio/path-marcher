import type {CameraSettings} from './camera.js';
import type {Light} from './lights.js';
import sphere from '../glsl/scenes/default/map.glsl';
import greyMaterial from '../glsl/scenes/default/materials.glsl';
import sky from '../glsl/scenes/default/environment.glsl';

/** GLSL scene inputs for the WebGL 2 path marcher, plus the initial view. */
export interface Scene {
    /** SDF map(vec3 point) returns signed distance and material ID. */
    map: string;
    /**
     * Material getMaterial(Hit hit). The older form, getMaterial(vec3 id, int steps, float facingRatio,
     * vec3 point, vec3 normal), also works.
     */
    surfaceMaterial: string;
    /** vec3 environment(vec3 direction) returns linear RGB radiance on a miss. */
    environment: string;
    /** Optional vec4 nextCutFace(vec3 point, vec3 direction) returns a world normal and forward distance. */
    nextCutFace?: string;
    camera: CameraSettings;
    /**
     * Where the light comes from. An entry is a hint that cuts grain: environment() still draws the
     * light, so a wrong direction adds noise without relighting the scene.
     */
    lights?: Light[];
}

export function defineScene({
    map = sphere,
    surfaceMaterial = greyMaterial,
    environment = sky,
    nextCutFace,
    lights = [],
    camera = {position: [0, 0, 4], lookAt: [0, 0, 0], focalLength: 35, sensorHeight: 24, fStop: 0},
}: Partial<Scene> = {}): Scene {
    return {map, surfaceMaterial, environment, nextCutFace, camera, lights};
}
