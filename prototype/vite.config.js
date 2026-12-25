import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

// The first screen is drawn by index.html before any script has arrived. Its few sentences come
// from the same locale files as every other text; this plugin writes them into the page.
const FIRST = ['title', 'subtitle', 'subtitleOffshore', 'starting', 'slow', 'reload', 'appFailedTitle', 'appFailedText'];
function bootTexts() {
  return {
    name: 'use-boot-texts',
    transformIndexHtml(html) {
      const all = {};
      for (const l of ['en', 'ru']) {
        const d = JSON.parse(readFileSync(new URL(`./src/i18n/locales/${l}/boot.json`, import.meta.url), 'utf8'));
        all[l] = Object.fromEntries(FIRST.map((k) => [k, d[k]]));
      }
      return html.replace('"__BOOT_TEXTS__"', JSON.stringify(all).replace(/</g, '\\u003c'));
    },
  };
}

// Relative base so the same bundle works from a web server and inside the
// Android WebView (Capacitor) without path changes.
export default defineConfig({
  base: './',
  plugins: [bootTexts()],
  build: { outDir: 'dist', chunkSizeWarningLimit: 1000 },
  test: { include: ['test/**/*.test.js'] }, // the optional game has tests of its own: npm run test:outbreak
});
