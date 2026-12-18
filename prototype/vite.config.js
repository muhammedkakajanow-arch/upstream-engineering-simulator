import { defineConfig } from 'vite';

// Relative base so the same bundle works from a web server and inside the
// Android WebView (Capacitor) without path changes.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', chunkSizeWarningLimit: 1000 },
});
