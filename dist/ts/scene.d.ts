import type { CameraSettings } from './camera.js';
import type { Light } from './lights.js';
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
export declare function defineScene({ map, surfaceMaterial, environment, nextCutFace, lights, camera, }?: Partial<Scene>): Scene;
