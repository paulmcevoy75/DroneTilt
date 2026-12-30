import { defineConfig } from 'vite';

// base: './' so the built files load correctly from inside the Capacitor WebView.
export default defineConfig({
  base: './',
  build: { target: 'es2020', outDir: 'dist', assetsInlineLimit: 0 },
  server: { host: true, hmr: false }
});
