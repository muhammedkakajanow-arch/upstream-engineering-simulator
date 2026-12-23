# Stage 1e — Fast start, two languages, realistic equipment, working machines (Prototype 0.6)

Presentation and teaching models only; `src/sim/circulation.js` is unchanged. Everything is ILLUSTRATIVE (Class C).

| Part | Report |
|---|---|
| Start-up: staged loading with real progress, retry, fallback | [`docs/STARTUP-1e.md`](docs/STARTUP-1e.md) |
| English (default) and Russian, glossary | [`docs/I18N-1e.md`](docs/I18N-1e.md), [`docs/GLOSSARY.md`](docs/GLOSSARY.md) |
| Close-up equipment, light, picture quality Auto / Low / Medium / High | [`docs/REALISM-1e.md`](docs/REALISM-1e.md) |
| Working with the equipment: 7 machines, 29 lessons (Learn, Step by step, Free practice, Self-check) | [`docs/OPS-1e.md`](docs/OPS-1e.md) |

- Texts are only in `src/i18n/locales/{en,ru}`; a missing key fails `npm test`. After a change of the glossary: `node tools/glossary_md.mjs`.
- After a change in `public/assets3d`: `node tools/asset_sizes.mjs`; after a change of the site models: `node tools/build_nav.mjs`.
- Browser checks on a running preview: `tools/check_startup.cjs`, `check_languages.cjs`, `check_explore.cjs`, `check_training.cjs`. On software graphics each takes from several minutes to more than half an hour.
- Hosted web version (claude.ai artifact of the owner): `npm run build && node tools/build_web_page.mjs <folder>`; publish `page.html` with the other files of the folder. Models travel as Base64 text there, because the host refuses `.glb` for viewers outside its organisation.
- Address options: `?quality=minimal|low|medium|high`, `?debug`.

---

# Stage 1d — Explorable living site (Prototype 0.5)

Report: [`docs/SITE-1d.md`](docs/SITE-1d.md) · reference and gap analysis: [`docs/REFERENCE-ANALYSIS-1d.md`](docs/REFERENCE-ANALYSIS-1d.md)
· learning content: [`docs/LEARN-1c.md`](docs/LEARN-1c.md). Presentation only; the circulation model is unchanged. Everything is
ILLUSTRATIVE (Class C).

- **Войти на буровую**: fly around or walk through the site, tap equipment and people, day / sunset / night.
- **Учиться**: tours «Путь раствора» (with a view underground) and «Знакомство с буровой».
- **Практиковаться**: «Найди оборудование», «За пультом в кабине» (screens and a five-step exercise), the driller panel (Guided Lab, Free Play).
- **Проверить себя**: «Проверка знаний», a self-check, not a certification.
- Keys: W A S D move, Shift run, F on foot / fly, V first / third person, E inspect, N time of day, + / − zoom, Esc back.

After any change of `public/assets3d/models/*.glb` or `*_details.json` run `node tools/build_nav.mjs`: it rebuilds the walkable
surfaces, and `npm test` fails if this was forgotten. Site models: `tools/blender/build_site.py`. End-to-end check of all flows in
a browser: `tools/check_explore.cjs`.

---

# Stage 1c — Interactive learning layer (in progress)

Presentation only; the simulation is unchanged. Report per item: [`docs/LEARN-1c.md`](docs/LEARN-1c.md).

- **1c.1** — equipment hotspots: 17 markers on the rig (mud tanks, both mud pumps, standpipe, top drive,
  drill string, return line, shaker, mast, drawworks, drill floor, driller's cabin, BOP, BOP control unit,
  pipe racks, generators, VFD house). Tap a marker for a short Russian card «Что это / Для чего»;
  «Метки: вкл / выкл» hides them. Data in `src/learn/equipmentCatalogue.js`, logic in `src/learn/hotspots.js`,
  DOM in `src/ui/hotspotLayer.js`. All texts ILLUSTRATIVE (Class C), with no numbers.

---

# Stage 1b — Realism pass (in progress)

Presentation-layer work towards Prototype 0.5; the simulation is unchanged. Measured numbers per item:
[`docs/BENCHMARK-0.5.md`](docs/BENCHMARK-0.5.md).

- **1b.1a** — mud-system pipework detail: 48 instanced fittings (valves, flanges, unions, pipe stands,
  gauges) drawn from `public/assets3d/models/detail_kit.glb` + `rig_details.json` by
  `src/scene/details.js` (one `InstancedMesh` per kit mesh), plus equalizer lines, mud-gun lines and a
  mixing hopper. All ILLUSTRATIVE (Class C).
- **1b.1b** — power and lighting: 61 ladder cable-tray segments on 47 stands (VFD house → drill
  floor riser, mud-pump motors, agitators and shaker; generators → VFD house), 15 junction boxes,
  29 floodlights (mast, under the drill floor, doghouse and cabin roofs, four new light poles), fuel
  supply / return lines to the generators, and a generic water tank with a water line to tank 3. The
  new repeated parts use the same instanced kit (7 more kit meshes). All ILLUSTRATIVE (Class C); the
  floodlights are emissive surfaces only and add no light sources.
- **1b.1c** — access completion: a stair to the mud-tank decks, walkways between the tanks, deck end
  rails, a caged ladder on tank 3 and a caged mast ladder, closed swing gates, mud-pump fluid-end
  platforms; 154 handrail posts and 44 cage segments are instanced (2 more kit meshes). All
  ILLUSTRATIVE (Class C); this is not an access design.
- **1b.1d** — site clutter: 34 instanced tool chests, drums, crates, pallets and storage containers on the
  drill floor and site; propane tanks and a jerrycan hidden inside a mud tank since 0.4 are re-placed.
- **1b.2** — weathering (rust, chips, dirt, streaks, roughness variation; tiers `high` / `medium`), oil
  stains, hazard stripes, tag plates and Russian warning signs, all drawn in code. ILLUSTRATIVE (Class C).

---

# Prototype 0.4 — Visual Benchmark (ROADMAP Stage 1)

Prototype 0.4 replaces the schematic box scene with a Blender-generated, PBR-textured land rig
(CC0 textures, HDRI sky, CC0 props), quality tiers and an on-screen FPS indicator. The driller
simulation, Guided Lab and Free Play below are unchanged. Build report, budget and screenshots:
[`docs/BENCHMARK-0.4.md`](docs/BENCHMARK-0.4.md). Asset licences: [`assets/LICENSES.md`](assets/LICENSES.md).
All geometry and values remain ILLUSTRATIVE (Class C).

CI artifacts are now named `use-prototype-0.4-*`.

---

# Prototype 0.3 — Driller simulation PoC: Guided Lab + Free Play (Issues #17, #19, #21)

> **ILLUSTRATIVE ONLY.** All values and behaviour in this prototype are placeholders for a UI and packaging demonstration. They are **not** a validated engineering model, are **not** derived from an approved project document, and are **not** operational instructions. No live-equipment control, field use or certification is implied.

## Status and governance

- Authorized as bounded, reversible PoC increments in Issues #17, #19 and #21. Prototype 0.3 is stacked on PR #20, which itself depends on PR #18 merging first.
- Vite + Three.js web app wrapped for Android with Capacitor 6 remains a temporary PoC route only. It is not an approved ADR, final stack or final Android packaging decision.
- Scope remains Individual Role / Driller. Future Full Crew & Team Simulation architecture direction is unaffected.
- All application work remains under \`prototype/\` plus the single CI workflow.

## What it does

- Procedural, simplified 3D land-rig scene with orbit/zoom/touch camera.
- Driller control panel: Start pump, Stop pump and target SPM increase/decrease.
- Illustrative indicators: pump rate, flow in, lagged flow out, standpipe pressure, active-pit volume, stroke counter and event log.
- Deterministic circulation model with a fixed 0.1 s simulation step; model logic remains separated from rendering.

## Simulator modes (Prototype 0.3)

The app opens on a mode selector with an illustrative-only disclaimer:

- **Guided Lab** opens Flow Response Lab, the existing four-step guided activity: inspect the stopped baseline; start the illustrative model; observe pump-rate ramp-up and delayed returns; stop and observe return decay. It has progress, explanations, completion summary and restart.
- **Free Play** opens a sandbox using the same synthetic circulation model and existing controls. The learner can repeat start/stop and target changes within the model's existing 0–120 SPM range and 10-SPM increments. **Reset model** returns to the stopped baseline.
- A **Modes** control returns home; entering a mode again creates a fresh session. Guided-step gating is kept separate from Free Play commands.

The session and mode logic is deterministic and separate from the UI/Three.js scene. The placeholder model's return-flow criteria are not field thresholds, settings or operating limits.

## Build and run

Requirements: Node.js 22 (npm 10). For APK: JDK 17 and Android SDK platform 34/build-tools.

\`\`\`bash
cd prototype
npm ci
npm test
npm run dev
npm run build
npm run preview
npm run android:apk
\`\`\`

The debug APK is sideload-only and is not release-signed or Play-Store ready.

## CI artifacts

The workflow \`.github/workflows/prototype-0.1-build.yml\` runs web tests/build, Android debug APK assembly and an Android emulator smoke test on free GitHub-hosted runners:

- \`use-prototype-0.3-web\`
- \`use-prototype-0.3-debug-apk\`
- \`use-prototype-0.3-android-test-apk\`
- \`use-prototype-0.3-android-smoke-evidence\`

The emulator smoke test checks app identity, WebView and 3D rendering, touches Guided Lab through its baseline confirmation, returns to Modes, enters Free Play, starts the model and resets it. Screenshots, logs and instrumentation output are uploaded as artifacts.

## Current limitations

- All coefficients, units and model behaviour are illustrative placeholders. No approved equipment data, hydraulics, rheology or well geometry are included.
- No fault scenarios, assessment/scoring, persistence, multiplayer/crew control or live-equipment integration.
- Geometry is schematic primitives; no textures or external paid assets.
- Android CI uses an emulator with software GPU; physical-device testing is not yet complete.
- APK remains a debug build and is not Play-Store ready.
