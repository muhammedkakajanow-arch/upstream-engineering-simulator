# Prototype 0.1 — Driller mud-circulation PoC (Issue #17)

> **ILLUSTRATIVE ONLY.** All values and behaviour in this prototype are placeholders for a UI and packaging demonstration. They are **not** a validated engineering model, are **not** derived from an approved project document, and are **not** operational instructions. No live-equipment control, field use or certification is implied.

## Status and governance

- Authorized by Issue #17 as a **bounded, reversible technical proof-of-concept**.
- The implementation route (Vite + Three.js web app, wrapped for Android with Capacitor 6) is a **temporary PoC choice only**. It is **not** an approved ADR, not a final technology-stack decision, and not a selection of the Android packaging framework (DEC-MST-001 / DEC-MST-013 / PRD-TBD-19 remain open).
- Scope: Individual Role / Driller only. The future Full Crew & Team Simulation direction is unaffected.
- Everything lives under `prototype/` (plus one CI workflow), so it can be removed without touching the documentation baseline.

## What it does

- Procedural, simplified 3D land-rig scene (mast, substructure, rig floor, doghouse, 2 mud pumps, mud tanks, suction/standpipe/flowline), with orbit/zoom/touch camera.
- Driller control panel: **Start pump**, **Stop pump**, **− / + SPM** (target pump rate, 0–120 SPM in steps of 10).
- Illustrative indicators: pump rate (ramping), flow in, lagged flow out (returns), standpipe pressure (∝ flow²), active-pit volume, stroke counter, event log. Animated pistons and flow particles reflect pump state.
- Deterministic simulation: fixed 0.1 s step, decoupled from frame rate, no randomness (`src/sim/circulation.js`). Engineering logic is separate from rendering (`src/scene/rig.js`).

## Build and run

Requirements: Node.js 22 (npm 10). For the APK additionally: JDK 17 and the Android SDK (platform 34, build-tools) with `ANDROID_HOME` set.

```bash
cd prototype
npm ci            # install pinned dependencies
npm test          # unit tests for the deterministic circulation model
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

## Current limitations

- Values, coefficients and units are illustrative placeholders; no hydraulics, rheology, well geometry or equipment data from project documents are used.
- No fault scenario (SCN-DRL-MUD-001 not implemented), no Learn/Practice/Assess modes, no scoring, no persistence.
- Geometry is schematic primitives; no textures or third-party assets.
- APK is a **debug** build (debug keystore), not release-signed, not Play-Store ready; no app icon/splash customisation.
- Tested in desktop Chromium (desktop and phone viewport sizes). The APK has been CI-built only; it has not been tested on a physical device.
- `three` bundle is ~500 kB (≈128 kB gzip); no code-splitting.
