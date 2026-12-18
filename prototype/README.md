# Prototype 0.2 — Driller mud-circulation PoC + Flow Response Lab (Issues #17, #19)

> **ILLUSTRATIVE ONLY.** All values and behaviour in this prototype are placeholders for a UI and packaging demonstration. They are **not** a validated engineering model, are **not** derived from an approved project document, and are **not** operational instructions. No live-equipment control, field use or certification is implied.

## Status and governance

- Authorized by Issue #17 as a **bounded, reversible technical proof-of-concept**; Issue #19 adds the Flow Response Lab guided activity and Android runtime smoke test as a stacked increment (depends on PR #18 merging first).
- The implementation route (Vite + Three.js web app, wrapped for Android with Capacitor 6) is a **temporary PoC choice only**. It is **not** an approved ADR, not a final technology-stack decision, and not a selection of the Android packaging framework (DEC-MST-001 / DEC-MST-013 / PRD-TBD-19 remain open).
- Scope: Individual Role / Driller only. The future Full Crew & Team Simulation direction is unaffected.
- Everything lives under `prototype/` (plus one CI workflow), so it can be removed without touching the documentation baseline.

## What it does

- Procedural, simplified 3D land-rig scene (mast, substructure, rig floor, doghouse, 2 mud pumps, mud tanks, suction/standpipe/flowline), with orbit/zoom/touch camera.
- Driller control panel: **Start pump**, **Stop pump**, **− / + SPM** (target pump rate, 0–120 SPM in steps of 10).
- Illustrative indicators: pump rate (ramping), flow in, lagged flow out (returns), standpipe pressure (∝ flow²), active-pit volume, stroke counter, event log. Animated pistons and flow particles reflect pump state.
- Deterministic simulation: fixed 0.1 s step, decoupled from frame rate, no randomness (`src/sim/circulation.js`). Engineering logic is separate from rendering (`src/scene/rig.js`).

## Flow Response Lab (Prototype 0.2)

The app opens on a briefing (objective + "illustrative model only" disclaimer) and guides the learner through four steps on the same synthetic model: (1) inspect the stopped baseline, (2) start the illustrative circulation model, (3) observe pump-rate ramp-up and delayed returns, (4) stop and observe the return decay. A step indicator, short instructions, an optional "why" note and a completion summary (model timings only) are shown; **Restart** is available at any time.

- Session/step logic is a pure, deterministic module (`src/sim/flowLab.js`), separate from rendering (`src/scene/rig.js`) and UI (`src/main.js`). Steps complete only from model state; out-of-order or invalid inputs are rejected without changing the model and are counted in the summary.
- The "returns caught up / decayed" criteria (95 % / 5 % of the model's own flow) only describe when the placeholder response has visibly settled. They are **not** field thresholds, settings, procedures or a recommended operating envelope.
- Mobile: bottom-sheet panel in portrait (guide and indicators above controls), side panel in landscape, ≥48 px touch targets, safe-area insets, compact disclaimer banner that stays visible.

## Build and run

Requirements: Node.js 22 (npm 10). For the APK additionally: JDK 17 and the Android SDK (platform 34, build-tools) with `ANDROID_HOME` set.

```bash
cd prototype
npm ci            # install pinned dependencies
npm test          # unit tests: circulation model + Flow Response Lab session
npm run dev       # browser: open the printed http://localhost:5173 URL
npm run build     # production web bundle -> prototype/dist
npm run preview   # serve the built bundle locally

# Android debug APK (unsigned-for-release, debug-signed, sideload only)
npm run android:apk
# -> prototype/android/app/build/outputs/apk/debug/app-debug.apk
```

Install on a device with USB debugging: `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`, or copy the APK to the phone and allow installation from unknown sources.

### CI build (no secrets, free runners)

`.github/workflows/prototype-0.1-build.yml` runs on pushes/PRs touching `prototype/**` (and on manual dispatch). It runs the tests, builds the web bundle, and assembles the debug APK. Download from the workflow run's **Artifacts** section:

- `use-prototype-0.1-web` — static web bundle (open via any static HTTP server)
- `use-prototype-0.1-debug-apk` — installable debug APK
- `use-prototype-android-test-apk` — instrumentation (smoke test) APK
- `use-prototype-android-smoke-evidence` — emulator smoke-test evidence: install/launch logs, `am instrument` output, logcat, screenshots

The **Android emulator smoke test** job (free runner + KVM, `reactivecircus/android-emulator-runner`, API 34 x86_64 `google_apis`) installs the APK, launches it, takes a screenshot, then runs `AppSmokeTest` (`android/app/src/androidTest/...`): it checks the package/application id, waits for the WebView page and the 3D render loop, injects a real touch on **Begin** and on the baseline confirmation, and asserts the guided step visibly advances. Locally (with an emulator or device attached): `cd android && ./gradlew connectedDebugAndroidTest`.

## Current limitations

- Values, coefficients and units are illustrative placeholders; no hydraulics, rheology, well geometry or equipment data from project documents are used.
- No fault scenario (SCN-DRL-MUD-001 not implemented), no Learn/Practice/Assess modes, no scoring or assessment, no persistence. Flow Response Lab is a conceptual walkthrough of the placeholder model only, not training content.
- The guided activity replaces free play on launch; there is no separate free-play mode.
- On very short screens (e.g. 320×568) the bottom sheet needs scrolling to see guide, indicators and controls together.
- Geometry is schematic primitives; no textures or third-party assets.
- APK is a **debug** build (debug keystore), not release-signed, not Play-Store ready; no app icon/splash customisation.
- Browser-tested in headless Chromium at desktop, Pixel 5 portrait/landscape and 320 px widths. Android runtime is checked only on a CI emulator (see the workflow run); not tested on a physical device. The emulator smoke test uses software GPU (SwiftShader).
- `three` bundle is ~500 kB (≈128 kB gzip); no code-splitting.
