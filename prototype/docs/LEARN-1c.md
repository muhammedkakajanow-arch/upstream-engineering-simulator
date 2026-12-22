# Stage 1c — Interactive learning layer: build report

Status: **in progress.** Item 1c.1 is done; 1c.2 («Путь раствора») and 1c.3 («Найди оборудование») follow.
Presentation layer only: nothing in Stage 1c reads or changes simulation values, and nothing here is an
operational competence assessment (that is Stage 5). Content class: **ILLUSTRATIVE (Class C)**. This is
educational prototype software, not a validated engineering model and not operational guidance.

## 1. Item 1c.1 — equipment hotspots

### 1.1 What it does

- **17 markers** on the rig (blue dots; on desktop and landscape screens with a short Russian label). Tapping a
  marker opens a card: system, name, «Что это», «Для чего», a Class C note and the progress line
  «Изучено N из 17». A viewed marker turns green; the open one is white with a ring.
- The card closes with **✕**, by tapping the same marker again, or with **Esc** on a keyboard.
  **«Метки: вкл / выкл»** (top left) hides or shows all markers; hiding also closes the card.
- Markers appear in **Free Play** and in the active steps of **Guided Lab** once the rig has loaded. They are
  hidden on the mode screen and while the briefing or summary overlay is open. Going back to Modes closes
  the card.
- **Readability rules** (pure functions in `src/learn/hotspots.js`):
  - a marker whose centre lies under the driller panel is hidden instead of showing through it;
  - overlapping markers (closer than 34 px) are thinned out: the open marker first, then priority 1
    (the mud-circulation path), then the nearer one;
  - markers behind the camera, beyond the far plane or off screen are hidden;
  - distant markers fade (opacity down to 0.5) and shrink (scale down to 0.72) between 35 m and 160 m.
- **Phones (portrait):** labels are hidden except on the open marker; the card is a bottom sheet over the
  driller panel, so the marked equipment stays in view. Desktop and landscape phones: the card sits at the
  top left, the panel stays usable.

### 1.2 Catalogue (`src/learn/equipmentCatalogue.js`, schema `use.hotspots/1`)

| Id | Label | System | Priority | Register candidate (USC-RIG-EQP-REG-001, Draft) |
|---|---|---|---|---|
| `hs-mud-tanks` | Ёмкости | Циркуляция раствора | 1 | — (three tanks in the model; the register lists one candidate record) |
| `hs-mud-pump-1` | Насос 1 | Циркуляция раствора | 1 | `EQ-LR-MUDPUMP-001` |
| `hs-mud-pump-2` | Насос 2 | Циркуляция раствора | 1 | — |
| `hs-standpipe` | Стояк | Циркуляция раствора | 1 | `EQ-LR-STANDPIPE-001` |
| `hs-top-drive` | Верх. привод | Спуско-подъём и вращение | 1 | `EQ-LR-TOPDRIVE-001` |
| `hs-drill-string` | Колонна | Циркуляция раствора | 1 | `ASM-LR-DRILLSTRING-001` |
| `hs-flowline` | Возврат | Циркуляция раствора | 1 | — |
| `hs-shaker` | Вибросито | Циркуляция раствора | 1 | `EQ-LR-SHAKER-001` |
| `hs-mast` | Вышка | Спуско-подъём и вращение | 2 | — |
| `hs-drawworks` | Лебёдка | Спуско-подъём и вращение | 2 | `EQ-LR-DRAWWORKS-001` |
| `hs-drill-floor` | Площадка | Работа с трубами | 2 | — |
| `hs-driller-cabin` | Кабина | Управление | 2 | — |
| `hs-bop` | ПВО | Противовыбросовое оборудование | 2 | — |
| `hs-bop-accumulator` | Аккумулятор | Противовыбросовое оборудование | 2 | — |
| `hs-pipe-rack` | Мостки | Работа с трубами | 2 | — |
| `hs-generators` | Генераторы | Энергоснабжение | 2 | — |
| `hs-vfd-house` | ЧРП | Энергоснабжение | 2 | — |

The ids are stable and are meant to be reused by 1c.2 and 1c.3. The register column is a traceability pointer
to a **candidate** record of the Draft register (its IDs are "proposed pending approval"); it is not an approved
equipment tag, and `—` means the register has no one-to-one candidate record. Marker positions (`anchor`, m,
scene coordinates) are placed on the Class C geometry of `tools/blender/build_rig.py` and are illustrative.

### 1.3 Content rules (Class C)

- Short, generic descriptions of what each kind of equipment is and what it is for, in Russian
  (full RU/EN localization stays in Stage 6).
- **No numbers** in «Что это» / «Для чего»: no ratings, sizes, pressures, limits or counts that could be read
  as equipment data. `validateCatalogue()` rejects any digit there, and `npm test` runs it.
- No manufacturer, model or brand. No operating instructions or field procedures. Where the prototype does
  not model something (BOP control, the underground part of the drill string), the card says so.
- Every card carries the note «Иллюстративно (класс C): упрощённое учебное описание. Не характеристики реального
  оборудования и не инструкция по эксплуатации.»

### 1.4 Architecture

| File | Responsibility |
|---|---|
| `src/learn/equipmentCatalogue.js` | data only: markers, texts, systems, Class C note |
| `src/learn/hotspots.js` | pure logic: catalogue validation, open / close / tap / show-hide state, screen placement, decluttering (no DOM, no three.js) |
| `src/scene/rig.js` | `projectAnchors()` / `scene.project()`: world anchors → normalised device coordinates for the camera of the last drawn frame; `render()` now returns whether a frame was drawn; `scene.viewport`, `scene.isReady()` |
| `src/ui/hotspotLayer.js` | DOM: marker buttons, card, toggle; writes styles only when a value changes |
| `src/main.js` | wiring: markers follow the camera after each drawn frame; the panel rectangle is read only when the UI state changes or the window is resized; a hotspot error switches the markers off and never stops the render loop |
| `index.html`, `src/style.css` | layer (z 1, between canvas and panel), card and toggle (z 3, below the mode overlay) |

`window.__USE_DIAG.hotspots` = `{ total, enabled, open, viewed, shown }` (new field; existing fields unchanged).
The markers are DOM elements, not WebGL geometry, so they add no draw calls or triangles.

### 1.5 Verification performed (22 Dec 2026, build container, software WebGL)

- `npm test`: **79 / 79** passed (17 new in `test/hotspots.test.js`: catalogue validity and Class C rules,
  register-candidate check, state transitions, placement, panel blocking, decluttering, and projection of the
  real anchors with the app's start camera — every marker on screen on desktop 1280 × 800 and every priority-1
  marker on a 412 × 915 portrait phone). `npm run build` passed.
- Headless Chromium (Playwright) on the production build: desktop 1280 × 800, phone 412 × 915 and landscape
  915 × 412 (`medium`), desktop `minimal` (the tier the CI emulator uses). Checked: markers hidden on the mode
  screen and in the briefing, shown in Free Play and Guided Lab steps; a marker tap opens the right card;
  ✕, re-tap, Esc and «Modes» close it; the toggle hides all markers; Start pump still works with the card open
  on desktop; **no console errors**.
- Render budget with `tools/measure_scene.cjs` (Free Play, pump running, tier `medium`): desktop
  **126 / 170 672**, phone **115 / 163 232** main-pass calls / triangles, shadow pass **100 / 149 070** —
  identical to the 1b.2 figures in `BENCHMARK-0.5.md` §6.2. Frame rates in this container are not
  representative of any device and are not reported.

### 1.6 Limitations

- **No occlusion test:** a marker stays visible when other equipment hides its anchor from the current
  viewpoint (for example a pump behind a tank). Raycasting against the rig every frame was judged too costly
  for phones at this stage.
- Labels can overlap a neighbouring dot (decluttering spaces the dots only).
- Not yet tried on the owner's phone; the Android emulator smoke test is unchanged and does not tap markers.
  The device check belongs to item 1b.6.
- Viewed markers are counted per session only (no persistence before Stage 6).

| Desktop: markers and a card | Phone: markers | Phone: card (bottom sheet) | Landscape phone |
|---|---|---|---|
| ![desktop](learn-1c/1c1-desktop-card.jpg) | ![phone markers](learn-1c/1c1-phone-markers.jpg) | ![phone card](learn-1c/1c1-phone-card.jpg) | ![landscape](learn-1c/1c1-landscape-card.jpg) |

Screenshots: headless Chromium, software WebGL (desktop tier `high`, phones tier `medium`); device scale 2
except the landscape view.
