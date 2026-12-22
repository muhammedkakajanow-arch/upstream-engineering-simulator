---
name: ues-android-visual-qa
description: How to validate the simulator on web and Android - builds, APK, emulator smoke test, browser checks with playwright-cli, screenshots, render/memory budgets, regression and CI results. Use before a PR with visible changes or when CI, the APK or rendering fails.
---
# Android and visual QA

Choose the cheapest check that can answer the question:

| Question | Check |
|---|---|
| Is the logic right? | `npx vitest run test/<file>` |
| Does it build? | `npm run build` in `prototype/` |
| Does the UI work and look right? | production build in Chromium with `playwright-cli` |
| Did rendering cost change? | `tools/measure_scene.cjs` |
| Does the APK install and run? | CI jobs "Android debug APK" and "Android emulator smoke test" |
| Is it fast on a phone? | the owner's device test only |

## Before a PR
In `prototype/`, once: `npm ci && npm test && npm run build`.

## Browser check
```bash
npx vite preview --port 4173 &          # after npm run build; stop it when finished
playwright-cli open "http://localhost:4173/?quality=medium"
playwright-cli resize 412 915           # phone; desktop is 1280 800
playwright-cli eval "() => JSON.stringify({assets:window.__USE_DIAG.assets, sky:window.__USE_DIAG.sky})"
playwright-cli click "#freeModeBtn"
playwright-cli click "#startPumpBtn"
playwright-cli console error
playwright-cli close
```
- Wait until `assets` and `sky` are `ready` before you judge anything.
- Prefer `eval` on `__USE_DIAG` to snapshots, and snapshots to screenshots. The rig is a canvas, so snapshots show only the DOM.
- The 404 for `/favicon.ico` and the "GPU stall due to ReadPixels" warnings are known noise. Other errors count.
- Run it from a scratch folder, or use the ignored `.playwright-cli/` output folder. Commit only the few screenshots a report needs, as JPG.
- `playwright-cli` missing? `npm install -g @playwright/cli@latest`. It is a developer tool, so never add it to `prototype/package.json`. Do not install Playwright MCP.

Check visible changes on desktop 1280 × 800, phone 412 × 915 and, if layout changed, landscape 915 × 412. Load `?quality=minimal` once, because the emulator uses that tier.

## Android and CI
Local APK builds need the Android SDK and Java 17. Use CI when they are missing. Commands, the smoke test, known failure patterns and log reading are in [references/android-and-ci.md](references/android-and-ci.md).

## Evidence rules
- Draw calls, triangles, file sizes and console errors from software WebGL are valid. Its frame rates and frame times are not device performance. Never report them as such.
- Compare like with like: same view, tier and state, before and after, one variable changed.
- Memory: report GLB, texture and `dist/` sizes. On-device memory needs a device.
- Visual regression: take the same `?cam=` view before and after and look at both. There is no pixel-diff tool in the project.
- State what you did not test.
