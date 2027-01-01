import type {Leaf} from './geometry.js';

export interface Row {
    leaf: Leaf;
    width: number;
}

/**
 * Determine a conservative subsequence per cell, never a reordering.
 * For a hard union a candidate must be able to beat the final upper bound.
 * For a smooth fold it must be able to blend with the prefix at its own
 * position in the program. The blended distance never exceeds either input.
 */
export function makeGrid(rows: Row[], smooth: boolean) {
    const min = [Infinity, Infinity, Infinity], max = min.map(() => -Infinity);
    let largest = 0;
    for (const {leaf: {position, radii}} of rows) {
        if (!radii) return;
        const r = radii.outerRadius;
        largest = Math.max(largest, r);
        for (let i = 0; i < 3; ++i) {
            min[i] = Math.min(min[i], position[i] - r);
            max[i] = Math.max(max[i], position[i] + r);
        }
    }
    // Bound both the setup cost and the error in converting a GLSL point
    // to a cell. Outside the indexed domain we always use the full list.
    const extent = max.map((v,i) => v - min[i]), longest = Math.max(...extent);
    if (longest > 128 || longest < 0.001 || min.some(x => Math.abs(x) > 256)) return;
    const n = rows.length;
    const side = Math.min(48, Math.max(16, Math.ceil(Math.sqrt(n)*1.5)), Math.floor(Math.sqrt(10000000/n)));
    const dim = extent.map(x => Math.max(1, Math.ceil(side*x/longest)));
    const count = dim[0]*dim[1]*dim[2];
    if (count*n > 15000000 || count > 50000 || Math.min(...extent) < 0.0001) return;
    const scale = dim.map((v,i) => v/extent[i]);
    const margin = 0.5*Math.hypot(...scale.map(x => 1/x)) + 0.002;
    const lower = new Float64Array(n);
    const cells: number[] = [], indices: number[] = [];
    for (let c = 0; c < count; ++c) {
        const start = indices.length;
        const x = min[0] + (c%dim[0] + 0.5)/scale[0];
        const y = min[1] + (Math.floor(c/dim[0])%dim[1] + 0.5)/scale[1];
        const z = min[2] + (Math.floor(c/(dim[0]*dim[1])) + 0.5)/scale[2];
        let hi = Infinity, lo = Infinity;
        for (let i = 0; i < n; ++i) {
            const {leaf: {position, radii}, width} = rows[i];
            const dx = x-position[0], dy = y-position[1], dz = z-position[2];
            const d = Math.sqrt(dx*dx + dy*dy + dz*dz);
            lower[i] = d - radii!.outerRadius - margin;
            if (smooth && lower[i] <= hi + width) indices.push(i);
            lo = Math.min(lo, lower[i]);
            if (radii!.innerRadius !== undefined) hi = Math.min(hi, d + margin - radii!.innerRadius);
        }
        // Without an inner bound we cannot prove the winner is close enough.
        // Keep everyone up to a trial limit; the shader verifies it or retries.
        const verify = !smooth && hi === Infinity;
        const limit = verify ? Math.fround(lo + 2*(margin + largest)) : hi;
        if (!smooth) for (let i = 0; i < n; ++i) if (lower[i] <= limit) indices.push(i);
        if (indices.length > 600000 || indices.length === start) return;
        cells.push(start, indices.length-start, verify ? limit : 0, Number(verify));
    }
    if (indices.length > count*n*0.55) return;
    return {min, scale, dim, cells, indices};
}
