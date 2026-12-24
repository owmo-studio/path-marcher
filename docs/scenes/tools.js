// Small helpers shared by the documentation's scenes.

/** A flat light at `center`, turned to face `toward`. The Light page shows this function. */
export function panel({center, toward, width, height, ...light}) {
    const unit = a => a.map(c => c / Math.hypot(...a));
    const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
    const facing = unit(toward.map((c, i) => c - center[i]));
    const across = unit(cross([0, 1, 0.0001], facing));
    const up = cross(facing, across);
    const u = across.map(c => c * width / 2), v = up.map(c => c * height / 2);
    return {type: 'rect', center, u, v, ...light};
}

/** One picture for each value: series('fog-density', [0, 1], v => ({scene, width, height})). */
export const series = (name, values, make) =>
    Object.fromEntries(values.map((value, i) => [`${name}-${i}`, make(value, i)]));

/** A number as GLSL: 1 becomes 1.0. */
export const float = value => Number.isInteger(value) ? value.toFixed(1) : String(value);

/** Run a piece of the documentation's JavaScript and return the variable it makes, so the picture uses the code on the page. */
export const run = (code, name, scope = {}) => new Function(...Object.keys(scope), `${code}\nreturn ${name};`)(...Object.values(scope));

/**
 * Lay several shapes out in a row. In each cell, `q` is the position inside it and `cell` its number.
 * `gap` is the least distance from a shape to the edge of its cell, so that rays never jump past a neighbor.
 */
export const row = ({count, spacing, gap}) => `
    float cell = clamp(round(p.x / ${float(spacing)} + ${float((count - 1) / 2)}), 0.0, ${float(count - 1)});
    vec3 q = p - vec3((cell - ${float((count - 1) / 2)}) * ${float(spacing)}, 0.0, 0.0);
    float edge = max(${float(spacing / 2)} - abs(q.x), 0.0) + ${float(gap)};`;

export const WIDE = {width: 1800, height: 860};
export const FRAME = {width: 1080, height: 720};

/**
 * A picture with a slider. `code(value)` is the code shown on the page, and `scene(code, value)` turns it
 * into the scene, so what you read is what was rendered.
 */
export const dial = ({values, start, setting, code, scene, alt, options, ...size}) => ({
    values, start, setting, code, alt,
    images: values.map(value => ({scene: scene(code(value), value), alt: `${alt} ${setting} ${value}.`, ...FRAME, ...size, options: options?.(code(value), value)})),
});

/** A single picture with its code. */
export const still = ({code, scene, alt, options, ...size}) => ({code, alt, image: {scene: scene(code), alt, ...FRAME, ...size, options: options?.(code)}});

/** GLSL lines as a whole getMaterial-style function. */
export const material = (name, lines) => `Material ${name}(Hit hit) {
    Material mat = newMaterial(hit.matID);
${lines.trim().split('\n').map(line => line.trim() ? '    ' + line : '').join('\n')}
    return mat;
}`;

/**
 * Keep bright dots out: once light has landed on something matte, treat polished things as a little rough. The camera
 * still sees them sharp. Clean images explains it. A scene declares SPREAD, starts getMaterial with FRESH, sets `spread`
 * to true on matte things, and ends with SOFTEN.
 */
export const SPREAD = 'bool spread = false;';
export const FRESH = 'if (hit.bounce == 0) spread = false;';
export const SOFTEN = `if (spread) {
        mat.roughness = max(mat.roughness, 0.6);
        mat.clearcoatRoughness = max(mat.clearcoatRoughness, 0.6);
    }`;
