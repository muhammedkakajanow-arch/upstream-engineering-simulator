import { defineConfig } from 'vite';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { packGlb } from './src/core/glbPack.js';
import { plainInvokers } from './tools/basis_plain.mjs';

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

// The optional add-ons (folder dlc/) are built only into their own edition. Without this, a file that an
// add-on names is copied into the normal build although its code is left out.
function noAddons() {
  let off = true;
  return {
    name: 'use-no-addons', apply: 'build', enforce: 'pre',
    configResolved(c) { off = c.env.VITE_OUTBREAK !== '1'; },
    resolveId: (id) => (off && /(^|\/)dlc\//.test(id) ? '\0use-no-addon' : null),
    load: (id) => (id === '\0use-no-addon' ? 'export default {};' : null),
  };
}

// The triangle lists of the models are rewritten in the built copy, for a smaller app: src/core/glbPack.js.
function packModels() {
  let out = '';
  return {
    name: 'use-pack-models', apply: 'build',
    configResolved(c) { out = resolve(c.root, c.build.outDir); },
    closeBundle() {
      for (const f of readdirSync(join(out, 'assets3d'), { recursive: true })) if (f.endsWith('.glb')) writeFileSync(join(out, 'assets3d', f), packGlb(new Uint8Array(readFileSync(join(out, 'assets3d', f)))));
    },
  };
}

// The transcoder of the surface pictures without program text that is made at run time: tools/basis_plain.mjs.
const plainBasis = () => ({ name: 'use-plain-basis', enforce: 'pre', transform: (code, id) => (/basis_transcoder\.js$/.test(id) ? { code: plainInvokers(code), map: null } : null) });

// Relative base so the same bundle works from a web server and inside the
// Android WebView (Capacitor) without path changes.
export default defineConfig({
  base: './',
  plugins: [bootTexts(), noAddons(), packModels(), plainBasis()],
  build: { outDir: 'dist', chunkSizeWarningLimit: 1000 },
  test: { include: ['test/**/*.test.js'] }, // the optional game has tests of its own: npm run test:outbreak
});
