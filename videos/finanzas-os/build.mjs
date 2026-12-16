import { realpathSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const [outputDirectory, hyperframesExecutable] = process.argv.slice(2);
if (!outputDirectory || !hyperframesExecutable) {
    throw new Error('Uso: node videos/finanzas-os/build.mjs DIRECTORIO_SALIDA RUTA_HYPERFRAMES');
}

const source = dirname(fileURLToPath(import.meta.url));
const repository = resolve(source, '../..');
const vendorDirectory = resolve(dirname(realpathSync(hyperframesExecutable)), '../dist/vendor/npm');
const gsapPackage = readdirSync(vendorDirectory).find((name) => name.startsWith('gsap@'));
if (!gsapPackage) {
    throw new Error('La instalación de HyperFrames debe incluir GSAP.');
}

await build({
    root: source,
    envDir: source,
    configFile: false,
    publicDir: false,
    base: './',
    plugins: [react()],
    resolve: {
        alias: {
            '@': join(repository, 'resources/js'),
            'showcase-gsap': join(vendorDirectory, gsapPackage, 'dist/gsap.min.js'),
        },
    },
    css: {
        postcss: {
            plugins: [
                tailwindcss(join(repository, 'tailwind.config.js')),
                autoprefixer(),
                {
                    postcssPlugin: 'showcase-fonts',
                    Declaration(declaration) {
                        if (declaration.prop === 'font-family') declaration.value = 'Inter, sans-serif';
                    },
                },
            ],
        },
    },
    build: { outDir: resolve(outputDirectory) },
});
