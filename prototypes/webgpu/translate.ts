// Turn an assembled Path Marcher draw shader into WebGPU compute shaders: GLSL to SPIR-V with glslang, then
// SPIR-V to WGSL with naga. The scene's own GLSL stays as it is.
import initGlslang from '@webgpu/glslang/dist/web-devel/glslang.js';
import {init as initNaga, parseSpirv, validate, writeWgsl} from 'naga-wasm';

type Uniform = {name: string; type: string; offset: number};
export interface Kernel {
    name: string;
    wgsl: string;
    uniforms: Uniform[];
    uniformBytes: number;
    /** Storage buffers by binding, and whether the shader only reads them. */
    buffers: {binding: number; name: string; readOnly: boolean}[];
    usesSobol: boolean;
    milliseconds: number;
}

const UNIFORMS = 0, SOBOL = 1;
// std140, for the types that the renderer's uniforms use.
const sizes: Record<string, [align: number, size: number]> = {float: [4, 4], int: [4, 4], uint: [4, 4], vec2: [8, 8], ivec2: [8, 8], vec3: [16, 12], vec4: [16, 16]};

/** Cut a top-level function out of GLSL. It ends at the first closing brace in the first column, since #ifdef can unbalance the others. */
function cutFunction(source: string, signature: string) {
    const start = source.indexOf(signature), end = source.indexOf('\n}', start) + 2;
    if (start < 0 || end < 2) throw Error(`No "${signature}" in the draw shader`);
    return {rest: source.slice(0, start) + source.slice(end), body: source.slice(start, end)};
}

/** The draw shader without its entry point, for a compute shader that sets fragCoord. The render loop comes apart from it. */
export function takeApart(draw: string) {
    const main = cutFunction(draw, 'void main()');
    const render = cutFunction(main.rest, 'vec4 render(in vec4 average)');
    const common = render.rest.replace('#version 300 es\n', '#version 300 es\nvec4 fragCoord;\n').replaceAll('gl_FragCoord', 'fragCoord');
    return {common, render: render.body};
}

function toCompute(source: string, workgroup: [number, number]) {
    const uniforms: Uniform[] = [];
    let bytes = 0, usesSobol = false;
    const body = source
        .replace('#version 300 es', '')
        .replace(/^\s*precision highp \w+;/gm, '')
        .replace(/^\s*(in vec2 vTexcoord|layout\(location = \w+\) out vec4 \w+);/gm, '')
        .replace(/^\s*uniform (?:highp )?(\w+) (\w+);/gm, (_, type: string, name: string) => {
            if (type === 'usampler2D' && name === 'uSobolDirections') {
                usesSobol = true;
                return `layout(set = 0, binding = ${SOBOL}) uniform utexture2D uSobolDirections;`;
            }
            if (type === 'sampler2D' && /^u(Texture|\w+History)$/.test(name)) return ''; // the average is a buffer here
            if (!sizes[type]) throw Error(`The prototype can't pass the uniform ${type} ${name}`);
            const [align, size] = sizes[type];
            const offset = Math.ceil(bytes / align) * align;
            uniforms.push({name, type, offset});
            bytes = offset + size;
            return '';
        });
    const [x, y] = workgroup;
    const head = `#version 450
#extension GL_EXT_samplerless_texture_functions : enable
layout(local_size_x = ${x}, local_size_y = ${y}) in;
${uniforms.length ? `layout(std140, set = 0, binding = ${UNIFORMS}) uniform Uniforms {
${uniforms.map(({type, name}) => `    ${type} ${name};`).join('\n')}
};` : ''}
`;
    return {glsl: head + body, uniforms, uniformBytes: Math.ceil(bytes / 16) * 16, usesSobol};
}

let ready: Promise<{compileGLSL(glsl: string, stage: 'compute', debug: boolean, version?: string): Uint32Array}>;

export async function makeKernel(name: string, source: string, workgroup: [number, number] = [64, 1]): Promise<Kernel> {
    ready ??= Promise.all([initGlslang(), initNaga()]).then(([glslang]) => glslang);
    const glslang = await ready;
    const start = performance.now();
    const {glsl, uniforms, uniformBytes, usesSobol} = toCompute(source, workgroup);
    let wgsl: string;
    try {
        const module = parseSpirv(glslang.compileGLSL(glsl, 'compute', false, '1.3'));
        const info = validate(module);
        wgsl = writeWgsl(module, info);
        info.free();
        module.free();
    } catch (error) {
        console.error(glsl.split('\n').map((line, i) => `${i + 1}: ${line}`).join('\n'));
        throw Error(`${name}: ${error instanceof Error ? error.message : error}`);
    }
    const buffers = [...source.matchAll(/^layout\(std430, set = 0, binding = (\d+)\) (readonly )?buffer (\w+)/gm)]
        .map(([, binding, readOnly, buffer]) => ({binding: Number(binding), name: buffer, readOnly: Boolean(readOnly)}));
    return {name, wgsl, uniforms, uniformBytes, buffers, usesSobol, milliseconds: performance.now() - start};
}
