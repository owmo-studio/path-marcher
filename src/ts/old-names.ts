// Settings and GLSL that had another name or place in earlier versions, and what to use now.
type OldNames = Record<string, string>;

export const OLD_RENDERER: OldNames = {
    samples: 'is now maxSamples',
    bounceLimits: 'is gone. bounceLimits.rouletteDepth is now minBounces, and bounceLimits.maxSurfaceHits is now maxBounces',
    marchLimits: 'is now rayMarching',
    presentation: 'is gone. Pass displayTransform and postShader without it, next to the other settings',
    printView: 'is gone. stereo renders all views at once',
    samplesPerDraw: 'is gone, because noiseThreshold saves more time. Leave it out',
};
export const OLD_SCENE: OldNames = {
    touchingGlass: 'was renamed and inverted: omit it for contact tracing or set disableContactTracing: true to opt out',
    surfaceMaterial: 'is now getMaterial', nextCutFace: 'is now nextCellWall, and so is its GLSL function',
};
export const OLD_MARCHING: OldNames = {cutFaceReach: 'is now cellWallReach'};
export const OLD_PRINT: OldNames = {width: 'is now printWidth', height: 'is now printHeight'};
export const OLD_LIGHT: OldNames = {radiance: 'is now emission'};
export const OLD_RECT: OldNames = {
    center: 'is now position',
    u: 'is gone. A rect light has a position, a lookAt, a width and a height',
    v: 'is gone. A rect light has a position, a lookAt, a width and a height',
};
export const OLD_SPOT: OldNames = {direction: 'is gone. Set lookAt to a point that the spot shines at', angle: 'is now spread'};

/** Stop at a setting that has another name now. Otherwise it would do nothing, without a word. */
export function rejectOldNames(settings: object | undefined, names: OldNames, prefix = '') {
    for (const [name, now] of Object.entries(names)) {
        if ((settings as Record<string, unknown> | undefined)?.[name] !== undefined) throw Error(`${prefix}${name} ${now}`);
    }
}

/** Every name of one kind of settings. The compiler checks that none is missing and none is made up. */
export const settingNames = <Settings>(names: Record<keyof Settings, true>) => Object.keys(names);

/** How many letters have to change, come or go to turn one name into the other. */
function lettersApart(a: string, b: string) {
    let row = Array.from({length: b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        row = next;
    }
    return row[b.length];
}

/**
 * Stop at a setting that doesn't exist, such as a misspelled one. Otherwise it would do nothing, without a word.
 * `owner` is what the settings belong to, as the message calls it.
 */
export function rejectUnknownNames(settings: object | undefined, known: string[], prefix = '', owner = prefix.slice(0, -1)) {
    for (const [name, value] of Object.entries(settings ?? {})) {
        if (value === undefined || known.includes(name)) continue;
        const lower = name.toLowerCase();
        const close = known.find(other => other.toLowerCase() === lower)
            ?? known.find(other => lettersApart(lower, other.toLowerCase()) <= Math.min(2, (name.length - 1) / 2));
        throw Error(`${prefix}${name} is not a setting.${close ? ` Did you mean ${close}?` : ''} ${owner} takes ${known.join(', ')}`);
    }
}

const OLD_GLSL: OldNames = {
    placeInImage: 'placeInImage() is now imageUV()',
    pow2: 'Use x * x instead of pow2(x)',
    dot2: 'Use dot(v, v) instead of dot2(v)',
    lenSQ: 'Use dot(v, v) instead of lenSQ(v)',
    fOpUnionStairs: 'Supply the stepped union in your own shader library',
    opUnionStairs: 'Supply the stepped union with your map',
    specularTint: 'specularTint is now specularColor',
    absorptionCoefficient: 'absorptionCoefficient is now absorption. transmissionColor sets the tint, which albedo used to do',
    newMaterial: 'newMaterial() takes no material ID',
    getMaterial: 'getMaterial needs the form Material getMaterial(Hit hit)',
    matID: 'A Material has no matID. Use hit.matID',
    nextCutFace: 'nextCutFace is now nextCellWall',
    CUT_FACE_REACH: 'CUT_FACE_REACH is now CELL_WALL_REACH',
    MAX_SURFACE_HITS: 'MAX_SURFACE_HITS is now MAX_BOUNCES',
    MAX_DIST: 'MAX_DIST is now MAX_DISTANCE',
    roughnessX: 'A Material has no roughnessX. roughness and anisotropy set it',
    roughnessY: 'A Material has no roughnessY. roughness and anisotropy set it',
    uRegionCorner: 'imageUV() gives the place in the picture, without uRegionCorner and uFullSize',
    uFullSize: 'imageUV() gives the place in the picture, without uRegionCorner and uFullSize',
};

/** What to use now for each old name that a compile log complains about. */
export function explainOldGLSL(source: string, log: string) {
    const found = new Set(Array.from(log.matchAll(/'(\w+)'/g), ([, name]) => name));
    // The scene's own function still has the old name, so the renderer doesn't find it.
    if (found.has('nextCellWall') && /\bnextCutFace\b/.test(source)) found.add('nextCutFace');
    return Object.keys(OLD_GLSL).filter(name => found.has(name)).map(name => OLD_GLSL[name]);
}
