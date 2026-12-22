import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';

// Dreaming's page: renderer/src, with its look (styles, icons, Markdown) in renderer/look. Built into
// renderer/dist (npm run build:renderer, and by the installer build).
export default defineConfig({
  plugins: [{
    // The dev server (npm run preview) needs its live-reload socket; builds keep connect-src 'none'.
    name: 'development-csp',
    apply: 'serve',
    transformIndexHtml(html) {
      return html.replace("connect-src 'none'", "connect-src ws://127.0.0.1:5174");
    },
  }],
  base: './',
  root: fileURLToPath(new URL('.', import.meta.url)),
  cacheDir: fileURLToPath(new URL('../.cache/vite', import.meta.url)),
  // node_modules too, wherever it really is: a second worktree links to the main folder's.
  server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url)), realpathSync(fileURLToPath(new URL('../node_modules', import.meta.url)))] } },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 8000, target: 'chrome120' },
});
