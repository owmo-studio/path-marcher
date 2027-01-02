import type {Bounds} from '../ts/bounds.js';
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
export function makeGrid(rows: Row[], smooth: boolean, scene?: Bounds) {
    const min = [Infinity, Infinity, Infinity], max = min.map(() => -Infinity);
    // A mounting plate or long rail among small details should not expand
    // the search domain to a cube around the entire artwork. Limit only the
    // grid extent; cell tests below still use the complete field bounds.
    const radii = rows.map(r => r.leaf.radii!.outerRadius).sort((a,b) => a-b);
    const padding = radii[Math.floor(rows.length/2)] * 2;
    for (const {leaf: {position, radii}} of rows) {
        if (!radii) return;
        const r = Math.min(padding, radii.outerRadius);
        for (let i = 0; i < 3; ++i) {
            min[i] = Math.min(min[i], position[i] - r);
            max[i] = Math.max(max[i], position[i] + r);
        }
    }
    // Cover some empty space too: many march steps start just outside
    // the objects. Scene bounds are only a hint about useful coverage,
    // never a clipping volume or a proof about an individual shape.
    const span = Math.max(...max.map((v,i) => v - min[i]));
    for (let i = 0; i < 3; ++i) {
        const slack = Math.min(span*0.25, 1.5*(max[i]-min[i]));
        const low = scene?.min?.[i] ?? -Infinity, high = scene?.max?.[i] ?? Infinity;
        min[i] -= Math.min(slack, Math.max(0, min[i]-low) + span*0.005);
        max[i] += Math.min(slack, Math.max(0, high-max[i]) + span*0.005);
    }
    // Bound both the setup cost and the error in converting a GLSL point
    // to a cell. Outside the indexed domain we always use the full list.
    const extent = max.map((v,i) => v - min[i]), longest = Math.max(...extent);
    if (longest > 256 || longest < 0.001 || min.some(x => Math.abs(x) > 256)) return;
    const n = rows.length;
    if (Math.min(...extent) < 0.0001) return;
    // A thin panel and a three-dimensional cloud can have the same number
    // of instances but a very different number of cells. Fit all three axes
    // to the work budget before giving up on a large, well-separated cloud.
    const dimensions = (side: number) => extent.map(x => Math.max(1, Math.ceil(side*x/longest)));
    const budget = Math.min(50000, Math.floor(15000000/n));
    let side = Math.min(smooth ? 16 : 48, Math.max(16, Math.ceil(Math.sqrt(n)*1.5)));
    let dim = dimensions(side);
    while (dim[0]*dim[1]*dim[2] > budget) {
        if (--side < 2) return;
        dim = dimensions(side);
    }
    const count = dim[0]*dim[1]*dim[2];
    const scale = dim.map((v,i) => v/extent[i]);
    const margin = 0.5*Math.hypot(...scale.map(x => 1/x)) + 0.002;
    const lower = new Float64Array(n);
    const cells: number[] = [], indices: number[] = [];
    for (let c = 0; c < count; ++c) {
        const start = indices.length;
        const x = min[0] + (c%dim[0] + 0.5)/scale[0];
        const y = min[1] + (Math.floor(c/dim[0])%dim[1] + 0.5)/scale[1];
        const z = min[2] + (Math.floor(c/(dim[0]*dim[1])) + 0.5)/scale[2];
        let lo = Infinity, hi = Infinity, trial = Infinity;
        for (let i = 0; i < n; ++i) {
            const {leaf: {position, radii}, width} = rows[i];
            const dx = x-position[0], dy = y-position[1], dz = z-position[2];
            const d = Math.sqrt(dx*dx + dy*dy + dz*dz);
            lower[i] = d - radii!.outerRadius - margin;
            const upper = radii!.innerRadius === undefined ? Infinity : d + margin - radii!.innerRadius;
            if (smooth) {
                if (lower[i] > hi + width) continue;
                // If the new operand wins everywhere by at least the blend
                // width, the entire previous prefix (including IDs) is dead.
                if (upper < lo - width) indices.length = start;
                indices.push(i);
                // Smooth minimum is monotone and lowers min by at most k/4.
                const overlap = Math.max(0, width - Math.abs(lo - lower[i]));
                lo = Math.min(lo, lower[i]) - (overlap ? overlap*overlap/(4*width) : 0);
            }
            trial = Math.min(trial, d + margin + radii!.outerRadius);
            hi = Math.min(hi, upper);
        }
        // Without an inner bound we cannot prove the winner is close enough.
        // Keep everyone up to a trial limit; the shader verifies it or retries.
        const verify = !smooth && trial < hi;
        const limit = verify ? Math.fround(trial) : hi;
        if (!smooth) for (let i = 0; i < n; ++i) if (lower[i] <= limit) indices.push(i);
        if (indices.length > 600000 || indices.length === start) return;
        cells.push(start, indices.length-start, verify ? limit : 0, Number(verify));
    }
    if (indices.length > count*n*0.55) return;
    return {min, scale, dim, cells, indices};
}
