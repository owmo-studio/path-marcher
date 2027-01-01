import * as sdf from '../sdf.js';
import {makeShaders} from '../ts/shaders.js';
import {readMaterialSamples} from './read-material-samples.js';

const glass = 'Material getMaterial(Hit hit) { Material m = newMaterial(); m.transmission = 1.0; return m; }';

// Probe the compiled field directly. Display pixels cannot detect a missing
// operand deep inside glass or the wrong material on a coplanar tie.
function probe(gl: WebGL2RenderingContext, geometry: sdf.SDF, point: string, {optimizeMap, inside = false}: {
    optimizeMap?: boolean; inside?: boolean;
} = {}) {
    const scene = sdf.compile({geometry, optimizeMap, getMaterial: glass, onOptimizationReport(rows) {
        if (optimizeMap !== undefined && (rows.length !== 1 || (rows[0].method === 'Spatial grid') !== optimizeMap))
            throw Error(`Unexpected plan for optimizeMap=${optimizeMap}: ${JSON.stringify(rows)}`);
    }});
    const {vert, pass} = makeShaders(scene);
    const shader = pass.draw.replace('void main()', 'void originalMain()') + `
    void main() {
        vec3 p = ${point};
        SDF s = ${inside ? 'pieceAt(p, true)' : 'map(p)'};
        out_rgba = vec4(${inside ? 's.matID.xy, float(s.piece)' : 's.matID'}, s.dist);
    }`;
    return readMaterialSamples(gl, vert.quad, shader, 1, scene.textures);
}

export function testSdfComposition(gl: WebGL2RenderingContext) {
    function expect(geometry: sdf.SDF, point: string, expected: number[]) {
        const values = probe(gl, geometry, point);
        if (expected.some((v,i) => !(Math.abs(values[i]-v) < 0.00001)))
            throw Error(`At ${point}, expected ${expected}, got ${values.slice(0,4)}`);
    }
    const bar = sdf.shape.box({halfSize: [1,0.25,0.5], position: [2,0,0], rotation: [0,0,Math.PI/2], matID: [3,2,1]});
    expect(sdf.scale(bar, 2, {pivot:[2,0,0]}), 'vec3(2, 1, 0)', [3,2,1,-0.5]);

    const twist = sdf.define({type:'transform', name:'twist', params:{amount:'float'},
        glsl:`vec4 twist(vec3 p, TwistParams a, SDFBounds b) {
            float r = length(p.xz);
            if (b.hasOuterRadius) r = min(r, b.outerRadius);
            p.xz = rotate(p.xz, p.y*a.amount);
            return vec4(p, 1.0/(1.0 + abs(a.amount)*r));
        }`});
    const sphere = sdf.shape.sphere({radius:1, matID:[1,2,3]});
    expect(twist(sphere,{amount:2}), 'vec3(4,0,0)', [1,2,3,1]);
    const cut = sdf.define({name:'carve', params:{body:'SDF',tool:'SDF'},
        glsl:'SDF carve(vec3 p, CarveParams a) { return opSubtract(a.body, a.tool); }'});
    const cutter = sdf.shape.sphere({radius:0.5, matID:[4,5,6]});
    expect(cut({body:sphere,tool:cutter}), 'vec3(0.25,0,0)', [4,5,6,0.25]);
    expect(sdf.smoothSubtract(sphere,cutter,0.1,{material:'a'}), 'vec3(0.25,0,0)', [1,2,3,0.25]);
    expect(sdf.mirror(sphere,{axis:'x',clip:true,spacing:0.5}), 'vec3(0)', [1,2,3,0.25]);
    expect(sdf.mirror(bar,{axis:{point:[1,0,0],normal:[1,1,0]}}), 'vec3(1,-1,0)', [3,2,1,-0.25]);
    // Source is two cells from zero. A nearest-cell fold misses the ball.
    const offset = sdf.translate(sphere,[4,0,0]);
    expect(sdf.repeat(offset,{axis:'x',spacing:2}), 'vec3(0)', [1,2,3,-1]);
    expect(sdf.repeat(offset,{axis:'x',spacing:2,range:[0,Infinity]}), 'vec3(0)', [1,2,3,3]);
    const open = sdf.repeat(sdf.union(offset, cutter),{axis:'x',spacing:2});
    const labels = probe(gl, open, 'vec3(0.35,0,0)', {inside:true});
    if (labels[0] !== 4 || labels[3] >= 0) throw Error('Lost the overlapping copy inside glass');
    expect(sdf.repeat(sphere,{axis:'x',spacing:1,range:[-1,1],clip:true}), 'vec3(0.4,0,0)', [1,2,3,-0.1]);

    const stud = sdf.define({name:'stud', params:{r:'float',id:'vec3'}, bounds:a=>({outerRadius:a.r}),
        glsl:'SDF stud(vec3 p, StudParams a) { return SDF(max(length(p)-a.r, 0.22-length(p.xy)), a.id); }'});
    const dots = Array.from({length:80}, (_,i) => stud({r:0.46,position:[i%10,Math.floor(i/10),0],id:[i,0.333,0.6]}));
    const tie = stud({r:0.46,position:[0,0,0],id:[90,0.1,0.2]});
    const panel = sdf.union(...dots,tie);
    expect(panel,'vec3(0.35,0,0)',[90,0.1,0.2,-0.11]);
    for (const inside of [false,true]) {
        const pos = 'vec3(gl_FragCoord.xy * vec2(0.38,0.32) - 1.0, 0.07)';
        const full = probe(gl, panel, pos, {optimizeMap:false, inside});
        const auto = probe(gl, panel, pos, {optimizeMap:true, inside});
        if (full.some((v,i)=>v!==auto[i])) throw Error('Stud material, piece or distance changed, inside=' + inside);
    }
    // The nearest records only give lower bounds. Each has a deep cut;
    // the real winner at the origin is excluded from the first trial list.
    const hollow = sdf.define({name:'hollow', params:{depth:'float'}, bounds:{outerRadius:0.2},
        glsl:'SDF hollow(vec3 p, HollowParams a) { return SDF(max(length(p)-0.2,a.depth),vec3(a.depth)); }'});
    const samples = Array.from({length:80}, (_,i) => hollow({position:[i%10,Math.floor(i/10),0],depth:i===4?0:9}));
    expect(sdf.union(...samples),'vec3(0)',[0,0,0,3.8]);

    // Interleave differently sized records. Vary the blend at every step and sample
    // the seams, not just the centres, so losing an earlier material is observable.
    const strokes = Array.from({length:64}, (_,i) => {
        const position: sdf.Vec3 = [i%8, Math.floor(i/8), 0];
        return i%2 ? stud({position, r:0.55, id:[1,i/61,0.37]})
            : sdf.shape.box({position, halfSize:[0.5,0.48,0.25], matID:[0,i/71,0.63]});
    });
    const blend = strokes.reduce((a,b,i) => sdf.smoothUnion(a,b,0.14 + (i%5)/77));
    const seams = 'vec3(mod(gl_FragCoord.x, 7.0), mod(floor(gl_FragCoord.y), 8.0), 0.03)';
    const full = probe(gl, blend, seams, {optimizeMap:false}), auto = probe(gl, blend, seams, {optimizeMap:true});
    if (!full.some((v,i) => i%4 === 0 && v > 0 && v < 1)) throw Error('No blended materials sampled');
    if (full.some((v,i) => v !== auto[i])) throw Error('Pruning changed the mixed smooth fold');
    return 'Pivot, warp, cut, clipping, repeated offsets, ties, glass interiors and mixed smooth folds passed.';
}
