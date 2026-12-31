import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// `npm run build` makes the GitHub Pages site. `npm run build:single` makes one self-contained page.
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './', define: { 'import.meta.env.VITE_PWA': JSON.stringify(!single) }, publicDir: single ? false : 'public',
    build: { outDir: single ? 'dist-single' : 'dist', target: 'es2021', minify: !single, assetsInlineLimit: single ? 1e8 : 4096 },
    plugins: [...(single ? [viteSingleFile()] : []), { name: 'pwa', transformIndexHtml: (h: string) => h.replace('<!--pwa-->', single ? '' : '<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./icon-180.png"><link rel="icon" href="./icon-192.png">') }],
  };
});
