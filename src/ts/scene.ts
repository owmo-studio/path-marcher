import type {CameraSettings} from './camera.js';
import type {Fog} from './fog.js';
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
    /**
     * Optional vec3 surfaceNormal(vec3 point) returns the direction that points out of the surface there, at
     * any length. Use it to smooth shapes made from stored data, for example with
     * `return measureNormal(point, 0.005);`, which measures the shape that far to each side. The renderer
     * measures the angle itself where this returns zero, an invalid number, or an angle that faces away
     * from the ray. Angles far from the real shape can cause dark specks and light leaks, so it isn't a way
     * to add bumps. Faces from nextCutFace keep their own normal.
     */
    surfaceNormal?: string;
    camera: CameraSettings;
    /**
     * Lamps and suns. With `radiance`, the renderer draws the light. Without it, environment() or a
     * glowing shape does, and the entry only cuts grain by telling bounces where to aim.
     */
    lights?: Light[];
    /** Mist in the air. Left out, the air is clear. */
    fog?: Fog;
}

export function defineScene({
    map = sphere,
    surfaceMaterial = greyMaterial,
    environment = sky,
    nextCutFace,
    surfaceNormal,
    lights = [],
    fog,
    camera = {position: [0, 0, 4], lookAt: [0, 0, 0], focalLength: 35, sensorHeight: 24, fStop: 0},
}: Partial<Scene> = {}): Scene {
    return {map, surfaceMaterial, environment, nextCutFace, surfaceNormal, camera, lights, fog};
}
