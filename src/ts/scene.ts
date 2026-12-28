import type {Bounds} from './bounds.js';
import type {CameraSettings} from './camera.js';
import type {Fog} from './fog.js';
import type {Light} from './lights.js';
import type {SceneTextures} from './textures.js';
import sphere from '../glsl/scenes/default/map.glsl';
import greyMaterial from '../glsl/scenes/default/materials.glsl';
import sky from '../glsl/scenes/default/environment.glsl';

/** GLSL scene inputs for the WebGL 2 path marcher, plus the initial view. */
export interface Scene {
    /** SDF map(vec3 point) returns signed distance and material ID. */
    map: string;
    /**
     * Whether glass shows what touches it, such as a floor it stands on or a drink inside it. This works for shapes
     * that opUnion() joins. The second of two shapes wins where they overlap. With false, light inside glass goes on
     * into what touches it as if that were glass too, which mostly leaves black areas but renders glass a bit
     * faster. Default: true.
     */
    touchingGlass?: boolean;
    /**
     * Material getMaterial(Hit hit). The older form, getMaterial(vec3 id, int steps, float facingRatio,
     * vec3 point, vec3 normal), also works.
     */
    surfaceMaterial: string;
    /** vec3 environment(vec3 direction) returns linear RGB radiance on a miss. readPanorama(photo, direction) reads a 360° photo from `textures`. */
    environment: string;
    /**
     * A box that holds every shape, from its lowest corner to its highest. Rays cross the space outside it in one
     * step, which can save a lot of time under an open sky. Leave out a corner, or set a side to Infinity, where the
     * shapes have no end, such as `{max: [Infinity, 2, Infinity]}` for a floor with things up to 2 units tall.
     * Shapes outside the box are cut off.
     */
    bounds?: Bounds;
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
    /**
     * The scene's own passes (AOVs), such as a mask, by label. Each is a GLSL function named after its label,
     * such as {dust: 'float dust(Hit hit) { return hit.normal.y; }'}, and returns a float, vec2, vec3 or vec4.
     * It runs where the camera ray lands, in renders that list the label in `passes`. The numbers are averaged,
     * so they can't carry an ID.
     */
    aovs?: Record<string, string>;
    /**
     * Data that every function above can read by name, such as texture(paint, place) for a texture called
     * `paint`. A `depth` makes one 3D. They load once, when the renderer is created.
     */
    textures?: SceneTextures;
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
    touchingGlass = true,
    surfaceMaterial = greyMaterial,
    environment = sky,
    nextCutFace,
    surfaceNormal,
    aovs,
    textures,
    lights = [],
    fog,
    bounds,
    camera = {position: [0, 0, 4], lookAt: [0, 0, 0], focalLength: 35, sensorHeight: 24, fStop: 0},
}: Partial<Scene> = {}): Scene {
    return {map, touchingGlass, surfaceMaterial, environment, bounds, nextCutFace, surfaceNormal, aovs, textures, camera, lights, fog};
}
