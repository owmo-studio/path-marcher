import test from 'node:test';
import assert from 'node:assert/strict';
import * as sdf from '@owmo/path-marcher/sdf';

const ball = sdf.shape.sphere({radius: 1, matID: [2,3,4]});
const box = sdf.shape.box({halfSize: [1,2,3]});
const map = geometry => sdf.compile({geometry}).map;

test('the scene owns its settings, not compiler metadata', () => {
    const camera = {position: [0,1,4]}, textures = {stone: {}};
    const scene = sdf.compile({geometry: ball, camera, textures, optimizeMap: false});
    assert.deepEqual(scene, {camera, textures, map: map(ball)});
    assert.match(scene.map, /sdSphere\(p, 1.0\), vec3\(2.0, 3.0, 4.0\)/);
    assert.throws(() => sdf.compile({geometry: ball, map: ''}), /instead of map/);
    assert.throws(() => map(null), /geometry/);
});

test('rotations precede placement, explicit transforms nest around the chosen pivot', () => {
    const p = [7,8,9];
    const shape = sdf.shape.box({halfSize: [1,1,1], position: p, rotation: [1,2,3]});
    p[0] = 0;
    assert.match(map(shape), /rotateX\(1.0\) \* rotateY\(2.0\) \* rotateZ\(3.0\) \* \(p - vec3\(7.0/);
    const moved = sdf.translate(sdf.scale(sdf.rotate(shape, [0,0,1]), 2, {pivot: [4,5,6]}), [2,3,4]);
    assert.match(map(moved), /p - vec3\(2.0, 3.0, 4.0\)[^]*vec3\(4.0, 5.0, 6.0\)[^]*rotateZ\(1.0\)[^]*\.dist \*= 2.0/);
    assert.throws(() => sdf.scale(ball, 0), /positive/);
});

test('material selection on all six operations leaves original expressions alone', () => {
    for (const op of ['union','subtract','intersect','smoothUnion','smoothSubtract','smoothIntersect']) {
        const args = [ball, box, ...op.startsWith('smooth') ? [0.25] : []];
        for (const material of ['surface','a','b',[1,0,3]]) {
            const code = map(sdf[op](...args, {material}));
            const id = code.match(/\.matID = (.*);/)?.[1];
            assert.equal(id, ({surface: undefined, a: 'pmValue0.matID', b: 'pmValue1.matID'})[material] ??
                (Array.isArray(material) ? 'vec3(1.0, 0.0, 3.0)' : undefined));
        }
    }
    assert.match(map(sdf.withMaterial(ball, [7,8,9])), /matID = vec3\(7.0/);
    assert.doesNotMatch(map(ball), /matID =/);
    assert.throws(() => sdf.smoothUnion(ball, box, -1), /width/);
});

test('custom structs, evaluated inputs and local warp bounds', () => {
    const op = sdf.define({name:'joinPair', params:{left:'SDF',right:'SDF'},
        glsl:'SDF joinPair(vec3 p, JoinPairParams a) {return opUnion(a.left,a.right);}'});
    const warp = sdf.define({name:'bend', type:'transform', params:{v:'vec2'},
        glsl:'vec4 bend(vec3 p, BendParams a, SDFBounds b) {return vec4(p,1.0);}'});
    const pair = op({left:ball,right:box});
    const code = map(sdf.union(pair,pair));
    assert.equal(code.match(/struct JoinPairParams/g).length, 1);
    assert.match(code, /SDF left; SDF right;/);
    const apply = g => map(warp(g,{v:[0,1]}));
    assert.match(apply(ball), /SDFBounds\(true, 1.0, true, 1.0\)/);
    assert.match(apply(sdf.translate(ball,[0,3,0])), /SDFBounds\(true, 4.0, false, 0.0\)/);
    assert.match(apply(pair), /SDFBounds\(false, 0.0, false, 0.0\)[^]*\.xyz[^]*dist \*= pmValue0.w/);
    assert.throws(() => sdf.shape.custom({name:'bad',glsl:'x',bounds:{outerRadius:1,innerRadius:2}}), /innerRadius/);
    assert.throws(() => warp(ball,{v:[0,1,2]}), /vec2/);
});

test('quad keeps the authored origin; nonconvex vertices are rejected', () => {
    const quad = vertices => sdf.shape.quad({vertices, halfThickness:0.5});
    assert.match(map(quad([[2,3],[3,3],[3,4],[2,5]])), /udQuad\(vec3\(vec2\(2.0, 3.0\)/);
    assert.throws(() => quad([[0,0],[1,1],[1,0],[0,1]]), /convex/);
});

test('symmetry respects arbitrary axes, offset, clipping, overlaps and open ranges', () => {
    const axis = {normal:[0,2,0],point:[1,2,3]};
    assert.match(map(sdf.mirror(box,{axis})), /dot\(p, axis\) - 2.0[^]*opUnion/);
    assert.match(map(sdf.mirror(box,{axis,clip:true,keep:'negative',spacing:1})), /-1.0 \* side[^]*max\(a.dist, -side/);
    assert.match(map(sdf.repeat(ball,{axis:'z',spacing:1,range:[-2,3],mirror:true})), /lo = -2, hi = 3[^]*i & 1/);
    assert.match(map(sdf.repeat(ball,{axis:'x',spacing:1,range:[0,Infinity]})), /nearCell = max/);
    assert.throws(() => map(sdf.repeat(sdf.shape.plane(),{axis,spacing:1})), /bounded/);
    assert.throws(() => sdf.mirror(ball,{axis,offset:1}), /axis.point/);
});
