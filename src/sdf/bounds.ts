import {node, type SDF, type SDFBounds, type Vec3} from './geometry.js';

// A bound follows the field, not its visible zero set. E.g. cutting can
// increase a field everywhere, so retain the lower bound but not the upper.
function shift(bounds: SDFBounds | undefined, distance: number): SDFBounds | undefined {
    if (!bounds) return;
    const {outerRadius, innerRadius} = bounds;
    return {outerRadius: outerRadius + distance,
        innerRadius: innerRadius !== undefined && innerRadius >= distance ? innerRadius - distance : undefined};
}

// Nodes are immutable. Compute children first, once, even when a warp
// wraps a long sequence of unions or the same object is reused.
const known = new WeakMap<SDF, SDFBounds | undefined>();
export function boundsOf(geometry: SDF): SDFBounds | undefined {
    const stack = [geometry];
    while (stack.length) {
        const current = stack[stack.length-1];
        if (known.has(current)) { stack.pop(); continue; }
        const n = node(current);
        const inputs = n.kind === 'union' ? n.items
            : n.kind === 'binary' ? [n.a,n.b]
            : n.kind === 'leaf' || n.kind === 'warp' ? [] : [n.child];
        const before = stack.length;
        for (const child of inputs) if (!known.has(child)) stack.push(child);
        if (stack.length === before) {
            known.set(current, measure(current));
            stack.pop();
        }
    }
    return known.get(geometry);
}

function measure(geometry: SDF): SDFBounds | undefined {
    const n = node(geometry);
    switch (n.kind) {
        case 'leaf': return shift(n.radii, Math.hypot(...n.position));
        case 'material': case 'optimization': return known.get(n.child);
        case 'translate': return shift(known.get(n.child), Math.hypot(...n.by));
        case 'rotate': return shift(known.get(n.child), 2*Math.hypot(...n.pivot));
        case 'scale': {
            const b = known.get(n.child);
            return b && shift({outerRadius: b.outerRadius*n.factor,
                innerRadius: b.innerRadius === undefined ? undefined : b.innerRadius*n.factor},
                Math.abs(1-n.factor)*Math.hypot(...n.pivot));
        }
        case 'union': {
            let outerRadius = 0, innerRadius = -1;
            for (const child of n.items) {
                const b = known.get(child);
                if (!b) return;
                outerRadius = Math.max(outerRadius, b.outerRadius);
                innerRadius = Math.max(innerRadius, b.innerRadius ?? -1);
            }
            return {outerRadius, innerRadius: innerRadius < 0 ? undefined : innerRadius};
        }
        case 'binary': {
            const a = known.get(n.a);
            if (n.op !== 'union') return a && {outerRadius: a.outerRadius};
            const b = known.get(n.b);
            if (!a || !b) return;
            const inner = Math.max(a.innerRadius ?? -1, b.innerRadius ?? -1);
            return {outerRadius: Math.max(a.outerRadius,b.outerRadius) + (n.width ?? 0)/4,
                innerRadius: inner < 0 ? undefined : inner};
        }
        case 'mirror': case 'repeat': {
            const b = known.get(n.child);
            if (!b) return;
            const extent = n.kind === 'mirror' ? 0.5*n.spacing : n.spacing*Math.max(...n.range.map(Math.abs));
            if (Number.isFinite(extent)) return {outerRadius: b.outerRadius + extent + 2*Math.abs(n.offset)};
        }
    }
}

// For nested repetitions an orthogonal fold cannot change the projection
// onto the next axis, even though the whole pattern has no bounding sphere.
export function axialRadius(geometry: SDF, normal: Vec3): number | undefined {
    const n = node(geometry);
    if ((n.kind === 'repeat' || n.kind === 'mirror') && n.normal.every((v,i) => !v || !normal[i]))
        return axialRadius(n.child, normal);
    return boundsOf(geometry)?.outerRadius;
}
