// Settings and GLSL that had another name or place up to version 1.6, and what to use now.
type OldNames = Record<string, string>;

export const OLD_RENDERER: OldNames = {
    samples: 'is now maxSamples',
    bounceLimits: 'is gone. bounceLimits.rouletteDepth is now minBounces, and bounceLimits.maxSurfaceHits is now maxBounces',
    marchLimits: 'is now rayMarching',
    presentation: 'is gone. Pass displayTransform and postShader without it, next to the other settings',
    printView: 'is gone. stereo renders all views at once',
    samplesPerDraw: 'is gone, because noiseThreshold saves more time. Leave it out',
};
export const OLD_SCENE: OldNames = {surfaceMaterial: 'is now getMaterial', nextCutFace: 'is now nextCellWall, and so is its GLSL function'};
export const OLD_MARCHING: OldNames = {cutFaceReach: 'is now cellWallReach'};
export const OLD_PRINT: OldNames = {width: 'is now printWidth', height: 'is now printHeight'};
export const OLD_LIGHT: OldNames = {radiance: 'is now emission'};
export const OLD_RECT: OldNames = {
    center: 'is now position',
    u: 'is gone. A panel has a position, a lookAt, a width and a height',
    v: 'is gone. A panel has a position, a lookAt, a width and a height',
};
export const OLD_SPOT: OldNames = {direction: 'is gone. Set lookAt to a point that the spot shines at', angle: 'is now spread'};

/** Stop at a setting that has another name now. Otherwise it would do nothing, without a word. */
export function rejectOldNames(settings: object | undefined, names: OldNames, prefix = '') {
    for (const [name, now] of Object.entries(names)) {
        if ((settings as Record<string, unknown> | undefined)?.[name] !== undefined) throw Error(`${prefix}${name} ${now}`);
    }
}

const OLD_GLSL: OldNames = {
    specularTint: 'specularTint is now specularColor',
    absorptionCoefficient: 'absorptionCoefficient is now absorption. transmissionColor sets the tint, which albedo used to do',
    newMaterial: 'newMaterial() takes no material ID',
    getMaterial: 'getMaterial needs the form Material getMaterial(Hit hit)',
    matID: 'A Material has no matID. Use hit.matID',
    nextCutFace: 'nextCutFace is now nextCellWall',
    CUT_FACE_REACH: 'CUT_FACE_REACH is now CELL_WALL_REACH',
    MAX_SURFACE_HITS: 'MAX_SURFACE_HITS is now MAX_BOUNCES',
    uRegionCorner: 'placeInImage() gives the place in the picture, without uRegionCorner and uFullSize',
    uFullSize: 'placeInImage() gives the place in the picture, without uRegionCorner and uFullSize',
};

/** What to use now for each old name that a compile log complains about. */
export function explainOldGLSL(source: string, log: string) {
    const found = new Set(Array.from(log.matchAll(/'(\w+)'/g), ([, name]) => name));
    // The scene's own function still has the old name, so the renderer doesn't find it.
    if (found.has('nextCellWall') && /\bnextCutFace\b/.test(source)) found.add('nextCutFace');
    return Object.keys(OLD_GLSL).filter(name => found.has(name)).map(name => OLD_GLSL[name]);
}
