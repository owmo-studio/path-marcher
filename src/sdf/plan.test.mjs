import test from 'node:test';
import assert from 'node:assert/strict';
import * as sdf from '@owmo/path-marcher/sdf';

const balls = Array.from({length: 120}, (_,i) => sdf.shape.sphere({
    position: [i%12, Math.floor(i/12), 0], radius: 0.35 + (i%7)/121, matID: [i, 0.1, 0.2]
}));
const pile = sdf.union(...balls);

test('a hard union compares its winner to a whole run, without flattening nested groups', () => {
    const floor = sdf.shape.plane();
    const guard = /#ifndef KEEPS_PIECES\s+float lower = sdBox\([^]*?dims.x > 0\.0 && lower > previous\.dist[^]*?return previous;\s+#endif/;
    for (const geometry of [sdf.union(floor, pile), sdf.union(floor, ...balls), sdf.union(floor, pile, {material:'a'})]) {
        const full = sdf.compile({geometry, optimizeMap:false});
        const auto = sdf.compile({geometry});
        assert.equal(full.map, auto.map);
        assert.match(auto.map, guard);
        assert.ok(auto.textures.pmRecords.data[0] > 0);
        assert.equal(full.textures.pmRecords.data[0], 0);
    }
    const local = child => sdf.union(floor, child);
    const enabled = sdf.compile({geometry:local(sdf.enableMapOptimization(pile)), optimizeMap:false});
    const disabled = sdf.compile({geometry:local(sdf.disableMapOptimization(pile))});
    assert.equal(enabled.map, disabled.map);
    assert.match(enabled.map, /pmRun0\(p, pmValue0\)[^]*opUnion\(pmValue0, pmValue1\)/);
    assert.ok(enabled.textures.pmRecords.data[0] > 0);
    assert.equal(disabled.textures.pmRecords.data[0], 0);

    const custom = sdf.shape.custom({name:'track', bounds:{outerRadius:1},
        glsl:'SDF track(vec3 p) {return SDF(length(p)-1.0,vec3(0));}'});
    for (const geometry of [
        pile, sdf.subtract(floor, pile), sdf.intersect(floor, pile), sdf.smoothUnion(floor, pile, 0.5),
        sdf.union(floor, pile, {material:'b'}), local(sdf.withMaterial(pile, [9,0,0])),
        local(sdf.scale(pile, 2)), local(sdf.union(...balls, custom)), local(sdf.union(...balls, floor)),
        local(sdf.subtract(pile, floor))
    ]) assert.doesNotMatch(sdf.compile({geometry}).map, guard);
});

test('only compatible runs get an index; nearby unbounded artwork is still evaluated', () => {
    const terrain = sdf.shape.custom({name:'terrain', glsl:'SDF terrain(vec3 p) {return SDF(p.y,vec3(0));}'});
    const geometry = sdf.union(...balls, terrain, ...balls.slice().reverse());
    let rows;
    const auto = sdf.compile({geometry, onOptimizationReport:r => { rows = r; }});
    const off = sdf.compile({geometry, optimizeMap:false});
    assert.deepEqual(rows.map(r => [r.instances, r.method]), [[120,'Spatial grid'], [120,'Spatial grid']]);
    assert.equal(auto.map, off.map);
    assert.match(auto.map, /pmRun0\(p\)[^]*terrain\(p\)[^]*pmRun1\(p, /);
    // A dense cluster or a large coordinate offset must not force the other
    // run off the grid, or get silently dropped when the index is declined.
    for (const [spacing, offset] of [[0.001,0], [1,380]]) {
        const cluster = sdf.union(...balls.map((_,i) => sdf.shape.sphere({
            position:[offset + i%12*spacing, Math.floor(i/12)*spacing, 0], radius:0.3, matID:[i,0,0]
        })));
        const grouped = sdf.union(pile, cluster);
        const scene = sdf.compile({geometry:grouped, onOptimizationReport:r => { rows = r; }});
        assert.deepEqual(rows.map(r => [r.instances, r.method]), [[120,'Spatial grid'], [120,'Direct']]);
        assert.equal(scene.map, sdf.compile({geometry:grouped, optimizeMap:false}).map);
    }
});

test('local overrides inherit the nearest setting; packed data is separate from artist textures', () => {
    const textures = {pmRecords: {data:new Uint8Array(4), width:1,height:1,format:'rgba8'}};
    const geometry = sdf.disableMapOptimization(sdf.union(pile, sdf.enableMapOptimization(pile)));
    for (const optimizeMap of [true, false]) {
        let rows;
        const scene = sdf.compile({geometry, optimizeMap, textures, onOptimizationReport:r => { rows = r; }});
        assert.deepEqual(rows.map(r=>r.method), ['Direct','Spatial grid']);
        assert.deepEqual(Object.keys(textures), ['pmRecords']);
        assert.equal(scene.textures.pmRecords, textures.pmRecords);
        assert.equal(scene.textures.pmRecords1.format, 'rgba32f');
        assert.match(scene.map, /texelFetch\(pmRecords1,/);
        assert.ok(!('onOptimizationReport' in scene));
    }
});

test('grid cell lists preserve source order, ties and winners for hard and smooth fields', () => {
    for (const smooth of [false, true]) {
        const geometry = smooth ? balls.reduce((a,b) => sdf.smoothUnion(a,b,0.375)) : pile;
        const auto = sdf.compile({geometry}), full = sdf.compile({geometry,optimizeMap:false});
        assert.equal(auto.map, full.map);
        const t = auto.textures.pmRecords.data;
        assert.deepEqual(t.slice(12,12+8*balls.length), full.textures.pmRecords.data.slice(12,12+8*balls.length));
        assert.equal(t[16+8], Math.fround(0.35+1/121));
        const [nx,ny,nz,cells,x,y,z,ids,sx,sy,sz] = t;
        assert.ok(nx*ny*nz>0);
        const all = balls.map((_,i)=>i);
        for(let c=0;c<nx*ny*nz;c++) {
            const [start,count] = t.subarray(4*(cells+c));
            const kept = Array.from({length:count},(_,i)=>t[4*ids+8*(i+start)+5]);
            assert.ok(kept.every((v,i)=>!i || kept[i-1]<v));
            for(const edge of [0,0.5,1]) {
                const px=x+(c%nx+edge)/sx, py=y+(Math.floor(c/nx)%ny+edge)/sy, pz=z+(Math.floor(c/(nx*ny))+edge)/sz;
                function sample(list) {
                    let dist=Infinity, mat=0;
                    for(const i of list) {
                        const u=12+i*8;
                        const b=Math.hypot(px-t[u],py-t[u+1],pz-t[u+2])-t[u+4];
                        const width=t[u+3];
                        if (!width || Math.abs(b-dist)>=width) {
                            if (b<=dist) {dist=b;mat=t[u+5];}
                        } else {
                            const h=.5+.5*(b-dist)/width;
                            dist=b*(1-h)+dist*h-width*h*(1-h);
                            mat=t[u+5]*(1-h)+mat*h;
                        }
                    }
                    return [dist, mat];
                }
                assert.deepEqual(sample(kept),sample(all));
            }
        }
    }
});

test('custom fields without bounds stay direct; outer-only runs verify the candidate distance', () => {
    const build = bounds => {
        const pod = sdf.define({name:'pod',glsl:'SDF pod(vec3 p, PodParams a){return SDF(length(p)-a.r,vec3(2));}',
            params:{r:'float'}, bounds});
        return sdf.compile({geometry:sdf.union(...balls.map((_,i)=>pod({position:[i,0,0],r:.1})))});
    };
    assert.equal(build().textures, undefined);
    const {map,textures} = build(a => ({outerRadius:a.r}));
    const t=textures.pmRecords.data;
    assert.equal(t[t[3]*4+3], 1);
    assert.match(map,/a.dist <= span.z/);
    assert.match(map,/useGrid && !inGlass/);
});

test('incremental unions group in original order; an exact lattice needs no texture', () => {
    const line = Array.from({length:80}, (_,i) => sdf.shape.sphere({
        radius:0.23828125, position:[(i%10-4.5)*0.5,0.25+Math.floor(i/10)*0.5,-1.75]
    }));
    const geometry = line.reduce((a,b) => sdf.union(a,b));
    const scene = sdf.compile({geometry});
    assert.equal(scene.textures, undefined);
    assert.match(scene.map, /i % 10/);
    assert.equal(scene.map, sdf.compile({geometry:sdf.union(...line)}).map);
    line[55] = sdf.shape.sphere({radius:0.23828125,position:[0.2500001,2.75,-1.75]});
    assert.ok(sdf.compile({geometry:sdf.union(...line)}).textures.pmRecords);
});

test('thousands of strokes do not consume the JS call stack, including through a custom warp', () => {
    const warp = sdf.define({type:'transform', name:'inspectBounds', params:{},
        glsl:'vec4 inspectBounds(vec3 p, SDFBounds b) { return vec4(p, 1.0); }'});
    const ball = sdf.shape.sphere({radius:1});
    let chain = ball;
    for (let i=0; i<10000; ++i) chain = i%2 ? sdf.subtract(chain,ball) : sdf.union(chain,ball);
    const code = sdf.compile({geometry:warp(chain,{})}).map;
    assert.match(code.slice(0,220),/SDFBounds\(true, 1.0, false, 0.0\)/);
    assert.equal(code.match(/opSubtract\(/g).length,5000);
    assert.equal(code.match(/opUnion\(/g).length,5000);
});

test('a three-dimensional cloud fits a smaller grid instead of exhausting the setup budget', () => {
    const cloud = Array.from({length:2048},(_,i)=>sdf.shape.sphere({
        radius:0.17, position:[i%16,Math.floor(i/16)%16,Math.floor(i/256)], matID:[1,i,0]
    }));
    const compiled = sdf.compile({geometry:sdf.union(...cloud)});
    const [x,y,z] = compiled.textures.pmRecords.data;
    assert.ok(x*y*z>0 && x*y*z*cloud.length<=15000000);
});

test('a full index cannot displace another group’s original records', () => {
    const batch = Array.from({length:512}, (_,i) => sdf.shape.sphere({
        position:[i%16, Math.floor(i/16)%16, Math.floor(i/256)], radius:0.35 + i*0.00001
    }));
    const group = sdf.union(...batch);
    // Six of these grids alone just fit. The last 10,240 records need
    // some of that space even though they are never indexed.
    const geometry = sdf.union(...Array.from({length:6}, (_,i) => sdf.translate(group,[0,i*8,0])),
        sdf.disableMapOptimization(sdf.union(...Array(20).fill(batch).flat())));
    let rows;
    const auto = sdf.compile({geometry, onOptimizationReport:r => { rows = r; }});
    const direct = sdf.compile({geometry, optimizeMap:false});
    assert.equal(auto.map, direct.map);
    assert.ok(auto.textures.pmRecords.height <= 2048);
    assert.ok(rows.some(r=>r.method === 'Spatial grid'));
    assert.equal(rows.at(-1).instances, 10240);
    assert.equal(rows.at(-1).reason, 'Disabled');
});
