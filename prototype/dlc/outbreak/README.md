# OUTBREAK: Offshore Incident

An optional survival game inside the Upstream Engineering Simulator. Fiction: no training, no medical information, no safety
instruction. ROADMAP, section OUTBREAK. Off by default; the normal web build and the normal APK contain nothing of this folder.

| Command (in `prototype/`) | What it does |
|---|---|
| `npm run build:outbreak` | the edition «Simulator + OUTBREAK» in `dist-outbreak/` |
| `npm run test:outbreak` | tests of the game; `npm test` never runs them |
| `node tools/check_editions.mjs` | builds both editions and compares them |
| `USE_DIST=dist-outbreak node tools/check_addons.cjs` | way in and out, failures on purpose, memory (browser) |

Borders (kept by `test/boundaries.test.js`): only `host.js` imports the simulator; `engine/` knows neither the picture nor the page;
saves go through the store given by the simulator. Synchronization with a newer simulator: `docs/SYNC.md`, only on the owner's command.
