import {eonDirectionalAlbedo} from './eon-reference';
import {coatReference, observeClearcoat} from './clearcoat';
import {readMaterialSamples} from './read-material-samples';

const albedo = [0.5, 0.25, 0.125];
const roughness = 0.35;
const coatWidth = 0.1;

export function testMixedCoat(gl: WebGL2RenderingContext, vertex: string, drawShader: string) {
    const observed = observeClearcoat(drawShader);
    const lines: string[] = [], failures: string[] = [];
    for (const degrees of [0, 75]) {
        const radians = degrees * Math.PI / 180;
        const viewZ = Math.cos(radians);
        const coat = coatReference(viewZ, coatWidth);
        const diffuse = albedo.map(channel => eonDirectionalAlbedo(channel, roughness, viewZ));
        for (const strength of [0, 0.5, 1]) {
            const fragment = observed + `
                void main() {
                    uvec2 xy = uvec2(vTexcoord * 32.0);
                    uint seed = 18727u + uint(uSample) * 1024u + xy.x + 32u * xy.y;
                    Material m = newMaterial();
                    m.albedo = vec3(${albedo.join(', ')});
                    m.roughness = ${roughness};
                    m.ior = 1.0; // Index-match the base to isolate diffuse and coat.
                    m.clearcoat = ${strength.toFixed(1)};
                    m.clearcoatRoughness = ${coatWidth};
                    Ray ray = newRay();
                    ray.normal = vec3(0, 0, 1);
                    Trace trace = Trace(false, false, 1.0);
                    vec3 outgoing;
                    vec4 s = BSDF(vec3(${Math.sin(radians).toFixed(12)}, 0, ${viewZ.toFixed(12)}), outgoing, ray, m, trace, seed);
                    out_rgba = vec4(s.a == 0.0 ? vec3(0) : s.rgb / s.a, float(trace.hasBeenRefracted));
                }`;
            const paths = readMaterialSamples(gl, vertex, fragment, 64);
            const count = paths.length / 4;
            const pCoat = strength * coat.selection;
            const sums = Array.from({length: 3}, () => [0, 0, 0]);
            const squares = sums.map(row => row.slice());
            let selected = 0;
            for (let i = 0; i < paths.length; i += 4) {
                const lobe = paths[i + 3]; // 0 base, 1 coat; row 2 holds the total.
                if (lobe !== 0 && lobe !== 1) throw Error('Invalid lobe');
                selected += lobe;
                for (let c = 0; c < 3; c++) {
                    const w = paths[i + c];
                    if (!(Number.isFinite(w) && w >= 0)) throw Error('Invalid mixed-coat weight');
                    sums[lobe][c] += w;
                    sums[2][c] += w;
                    squares[lobe][c] += w * w;
                    squares[2][c] += w * w;
                }
            }
            // The base receives the complement of the coat selection probability,
            // including coat samples that subsequently mask below the surface.
            const expectedBase = diffuse.map(channel => channel * (1 - pCoat));
            const expectedCoat = albedo.map(() => strength * coat.energy);
            const expected = [expectedBase, expectedCoat, expectedBase.map((v, c) => v + expectedCoat[c])];
            const label = `${degrees}° strength ${strength}`;
            if (Math.abs(selected - count * pCoat) > 5 * Math.sqrt(count * pCoat * (1 - pCoat)) + 1) {
                failures.push(label + ' selection');
            }
            const names = ['diffuse', 'coat', 'total'];
            for (const [lobe, row] of sums.entries()) {
                for (let c = 0; c < 3; c++) {
                    const mean = row[c] / count;
                    const se = Math.sqrt(Math.max(0, squares[lobe][c] / count - mean ** 2) / (count - 1));
                    if (Math.abs(mean - expected[lobe][c]) > 5 * se + 0.0001) failures.push(`${label} ${names[lobe]}[${c}]`);
                }
            }
            const rgb = (v: number[]) => v.map(n => n.toFixed(5)).join(', ');
            lines.push(`${label}: selected ${(selected/count).toFixed(5)} (ref ${pCoat.toFixed(5)}); red diffuse ${(sums[0][0]/count).toFixed(5)} (ref ${expectedBase[0].toFixed(5)}), coat ${(sums[1][0]/count).toFixed(5)} (ref ${expectedCoat[0].toFixed(5)}); RGB ${rgb(sums[2].map(v => v/count))} (ref ${rgb(expected[2])}).`);
        }
    }
    if (failures.length) throw Error([...lines, 'Failed: ' + failures.join(', ')].join('\n'));
    return lines.join('\n');
}
