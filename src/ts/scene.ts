import type {Bounds} from './bounds.js';
import {resolveCamera, type Camera, type CameraSettings} from './camera.js';
import type {Fog} from './fog.js';
import type {Light, SamplingTarget} from './lights.js';
import {OLD_SCENE, rejectOldNames, rejectUnknownNames, settingNames} from './old-names.js';
import type {SceneTextures} from './textures.js';
import sphere from '../glsl/scenes/default/map.glsl';
import grayMaterial from '../glsl/scenes/default/materials.glsl';
import sky from '../glsl/scenes/default/environment.glsl';

/** What to render: GLSL functions, plus the camera, lights and data. Everything left out comes from the default scene, a gray ball under a plain sky. */
export interface Scene {
    /** SDF map(vec3 point) returns signed distance and material ID. */
    map?: string;
    /**
     * Disable tracing of material contacts through glass, such as a floor it stands on or a drink inside it. This works for shapes
     * that opUnion() joins. The second of two shapes wins where they overlap. With true, light inside glass goes on
     * into what touches it as if that were glass too, which mostly leaves black areas but renders glass a bit
     * faster. Default: false.
     */
    disableContactTracing?: boolean;
    /** Material getMaterial(Hit hit) returns the material where a ray lands, usually by hit.matID. */
    getMaterial?: string;
    /** vec3 environment(vec3 direction) returns linear RGB radiance on a miss. readPanorama(photo, direction) reads a 360° photo from `textures`. */
    environment?: string;
    /**
     * A box that holds every shape, from its lowest corner to its highest. Rays cross the space outside it in one
     * step, which can save a lot of time under an open sky. Leave out a corner, or set a side to Infinity, where the
     * shapes have no end, such as `{max: [Infinity, 2, Infinity]}` for a floor with things up to 2 units tall.
     * Shapes outside the box are cut off.
     */
    bounds?: Bounds;
    /**
     * For grids of cells, where each cell has a shape of its own. vec4 nextCellWall(vec3 point, vec3 direction) returns the
     * normal of the next cell wall in that direction and the distance to it.
     */
    nextCellWall?: string;
    /**
     * Optional vec3 surfaceNormal(vec3 point) returns the direction that points out of the surface there, at
     * any length. Use it to smooth shapes made from stored data, for example with
     * `return measureNormal(point, 0.005);`, which measures the shape that far to each side. The renderer
     * measures the angle itself where this returns zero, an invalid number, or an angle that faces away
     * from the ray. Angles far from the real shape can cause dark specks and light leaks, so it isn't a way
     * to add bumps. Faces from nextCellWall keep their own normal.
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
    camera?: CameraSettings;
    /**
     * Lamps and suns. With `emission`, the renderer draws the light. Without it, environment() or a
     * glowing shape does, and the entry only cuts grain by telling bounces where to aim.
     */
    lights?: Light[];
    /**
     * Aim some bounces toward a lens, opening or glowing shape to reduce noise. These shapes
     * add no geometry or light. A rectangle's lookAt faces the surface that receives the light.
     */
    samplingTargets?: SamplingTarget[];
    /** Mist in the air. Left out, the air is clear. */
    fog?: Fog;
}

/** A scene with its defaults filled in. */
export type FullScene = Scene & Required<Pick<Scene, 'map' | 'disableContactTracing' | 'getMaterial' | 'environment' | 'lights'>> & {camera: Camera};

const NAMES = settingNames<Scene>({
    map: true, disableContactTracing: true, getMaterial: true, environment: true, bounds: true, nextCellWall: true, surfaceNormal: true,
    aovs: true, textures: true, camera: true, lights: true, samplingTargets: true, fog: true,
});

export function resolveScene(scene: Scene = {}): FullScene {
    rejectOldNames(scene, OLD_SCENE, 'scene.');
    rejectUnknownNames(scene, NAMES, 'scene.');
    const {map = sphere, disableContactTracing = false, getMaterial = grayMaterial, environment = sky, lights = [], camera, ...others} = scene;
    return {map, disableContactTracing, getMaterial, environment, lights, camera: resolveCamera(camera), ...others};
}
