# Stage 1d — Explorable living site: build report

**Кратко (RU):** буровая стала целой площадкой, по которой можно летать и ходить пешком. 38 объектов и 15 человек можно
нажать и прочитать карточку. Есть две экскурсии, игра, проверка знаний, поиск с помощником, день, закат и ночь, звук и чтение
вслух. Модель циркуляции не менялась. На телефоне владельца скорость и голос ещё не проверены.

Status: implemented and tested in CI; the owner's device test (1b.6) is open. Presentation only. Content, geometry, layout and
light are **ILLUSTRATIVE (Class C)**: not a validated model, not a site, access, lighting or safety design, no training
certification. Learning content is described in [`LEARN-1c.md`](LEARN-1c.md), the reference in
[`REFERENCE-ANALYSIS-1d.md`](REFERENCE-ANALYSIS-1d.md), render cost in [`BENCHMARK-0.5.md`](BENCHMARK-0.5.md) §7.

## 1. What was built

| Part | Content | Files |
|---|---|---|
| Site models | 21 new objects: 8 camp wagons with canopy, workshop, warehouse, chemical store, choke manifold and line, gas separator and lines, flare pit, cuttings bins, water pit, casing rack, crane, 6 vehicle types, gate, bank, comms mast, windsock | `tools/blender/build_site.py`, `site_mesh.py` → `site_main.glb`, `site_kit.glb`, `site_details.json`, `site_layout.json` |
| Rig changes | two stair-head gates stand open, turning rotary table and shaker deck are separate nodes | `tools/blender/build_rig.py` → `rig_main.glb` |
| Surroundings | desert with hills, access and field road, shrubs, stones, power line; pad with contact shading and wheel tracks | `src/scene/terrain.js` |
| Light | day, sunset, night; one light map for all floodlights; glowing windows and lamps; blinking obstruction lights; stars | `src/scene/timeOfDay.js`, `worldFx.js`, `effects.js` |
| Life | 15 people (one instanced figure in five parts), pickup on a round over the pad, tanker on the field road, exhaust smoke, dust, windsock, water, turning rotary, shaking screen | `src/scene/crew.js`, `vehicles.js`, `effects.js`, `src/learn/crewCatalogue.js` |
| Underground view | schematic section with casing, cement, string, bit, mud down and up | `src/scene/subsurface.js` |
| Pump section | one cylinder of the mud pump cut open, animated, with a worn-valve view (1d.8) | `src/learn/pumpSection.js`, `src/scene/pumpSection.js` |
| Interiors | driller's cabin and doghouse as rooms with doorway, windows and furniture; two screens in the cabin drawn from the model snapshot (1d.7) | `tools/blender/build_rig.py`, `src/scene/console.js`, `src/learn/consoleTask.js`, `ROOMS` in `src/nav/views.js` |
| Exploration | flights, framed views, picking on the 3D model, walking with stairs and collisions, first / third person, joystick, mini-map | `src/nav/*`, `tools/build_nav.mjs` → `site_nav.bin` |
| Interface | start screen, bars, one sheet for cards, tours, quiz, search | `src/app/explore.js`, `src/ui/*`, `src/style.css` |
| Voice and sound | reading aloud, spoken questions, synthesised site sound | `src/voice/voice.js`, `src/audio/ambience.js`, `UesVoicePlugin.java` |

## 2. How the parts fit together

- **Simulation** (`src/sim`) is untouched except that `explore` is a third mode of the existing circulation model. It still runs
  at a fixed step, and scene and cards only read snapshots. The pump button in a card uses the same command function as the panel.
- **Walking** uses a grid computed offline from the triangles of the models: top faces that are flat enough, have headroom,
  leave room for a body and can be reached from the gate. Nothing is marked by hand. The digest in `site_nav.json` makes
  `npm test` fail when models change and the grid was not rebuilt.
- **Night light** is one 192 px map baked at start from the lamp positions, read once per pixel. There is still one real light.
- **Selection glow** is a box test in the same shader patch, so it follows the real shape and adds no draw calls.
- **Shadows** are redrawn every third frame on phones and cover a smaller, sharper area around a player on foot.
- **Voice** has one interface with three providers: Android system engines (own plugin, no library), browser speech, silence.
  No key, no paid service. No microphone permission: the system speech dialog records by itself, and the search sheet says
  that it may send audio to its provider.
- A failure of the exploration layer switches it off and leaves the driller panel and the simulation running.

## 3. Checks (22–23 Dec 2026)

| Check | Result |
|---|---|
| `npm test` | 396 / 396 (79 before) |
| `npm run build` | passed |
| `tools/check_explore.cjs` in Chromium, desktop and phone size | all 30 checks passed: cards, pump switch, tap on the model, helper, search, full tour with underground stops, ordering, full game, full quiz, walking, map, menu, Guided Lab, Free Play, no browser errors |
| After 1d.7 (rooms, console) | `npm test` 414 / 414; browser check 39 of 39 at desktop and phone size, including the whole exercise on the running model |
| CI on commit `4017fe0` | web, debug APK and emulator smoke test green; the emulator reported an Android voice provider with Russian speech available |
| Views | all 38 framed views, day, sunset, night, on foot, desktop, phone and landscape looked at by eye |

The check script found three faults that unit tests had missed: a crash on the lowest quality tier, missing marking of the right
answer in the quiz, and walks that started facing a wall. All are fixed.

## 4. Limitations

- **Not tested on a real phone:** frame rate, heat, touch feel, voice quality, spoken questions. Item 1b.6.
- No physics: driving vehicles pass through the player, and crew figures have no knees or elbows. Wheels do not turn.
- On foot: ladders cannot be climbed; mud tanks 2 and 3 cannot be reached because the shaker blocks tank 1; the catwalk has no
  steps. Fast travel by map or «Подойти» replaces them.
- Tapping uses boxes around the equipment, so a tap in the gap between parts still selects it.
- Workshop, stores, camp wagons and containers are closed shells. The cabin levers, buttons and lockers are scenery; the pump is
  worked with the buttons of the sheet.
- The light map ignores walls: some ground behind equipment is lit at night.
- The driller panel is still in English; full RU / EN texts are Stage 6.
- DrillScope3D was not examined (1d.6).

## 5. Pictures

| | |
|---|---|
| ![day](site-1d/overview-day.jpg) | ![sunset](site-1d/sunset.jpg) |
| ![night](site-1d/night.jpg) | ![pump card](site-1d/card-pump.jpg) |
| ![on the drill floor](site-1d/walk-floor.jpg) | ![phone, underground](site-1d/phone-underground.jpg) ![phone, game](site-1d/phone-game.jpg) |

![pump section](site-1d/pump-section.jpg)

| | |
|---|---|
| ![at the console](site-1d/console.jpg) | ![doghouse](site-1d/doghouse.jpg) ![console on a phone](site-1d/phone-console.jpg) |

Headless Chromium with software WebGL, tier `high`.
