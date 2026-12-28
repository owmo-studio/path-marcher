import {defineConfig} from 'vite';
import glsl from 'vite-plugin-glsl';
import {fileURLToPath} from 'node:url';

const source = name => fileURLToPath(new URL(`./src/${name}.ts`, import.meta.url));

export default defineConfig({
    root: './src',
    build: {
        outDir: '../dist',
        emptyOutDir: true,
        lib: {
            entry: {
                'path-marcher': source('path-marcher'),
                'attach-to-engine': source('attach-to-engine'),
                'load-textures': source('load-textures'),
                'save-passes': source('save-passes'),
                lenticular: source('lenticular'),
            },
            formats: ['es'],
            fileName: (_format, name) => `${name}.js`,
        },
    },
    plugins: [glsl()],
});
