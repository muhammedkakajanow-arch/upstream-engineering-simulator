# Stage 1c — Interactive learning layer: build report

Status: items 1c.1, 1c.2 and 1c.3 are done; §4–§6 describe the learning parts of Stage 1d. The card, the marker layer and the
catalogue of §1 were extended by Stage 1d: §1 is the record of the first version, §5 lists the changes.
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

## 2. Item 1c.2 — «Путь раствора» and «Знакомство с буровой»

- Objective: after the tour the learner can trace the mud around its loop and say what happens in each part.
- 13 stops in flow order: tanks, suction line, pump, standpipe, hose and top drive, drill string, **bit and annulus underground**,
  BOP, return line, shaker, cuttings, tanks again. Each stop has two or three sentences and one sentence «what comes next».
- The camera flies to every stop and the equipment lights up. The underground view is a schematic section; the text and a note
  say that it is not to scale. Moving dots show direction only.
- At the end: put the parts in order. A wrong order gets a hint about the first wrong place and keeps the right beginning.
- «Знакомство с буровой»: 14 stops from the gate to the flare. Data and logic: `src/learn/tours.js`.

## 3. Item 1c.3 — «Найди оборудование»

- Six tasks (easy) or eight (harder), by name or by function. The learner taps the equipment on the 3D model. Easy: dots without
  names; harder: no dots.
- First miss: the area. Second: a stronger hint. Third: the answer is shown. Points are never taken away and there is no clock.
  One to three stars and a list «Посмотрите ещё раз» at the end. `src/learn/findGame.js`.

## 4. «Проверка знаний» (1d.3)

- 28 questions: choice, order, find on the model, and teaching situations. A run has ten, mixed by kind and topic. One attempt
  per question, an explanation after each, a summary by topic with «Что повторить».
- It is a self-check. The screen says that it is no exam, certificate or permission to work. Operational assessment stays in
  Stage 5. `src/learn/quiz.js`.

## 5. Catalogue version 2

`use.hotspots/2`: 38 items (21 new). New fields: who works here, parts, connections, search words, area, box for tapping and framing,
spoken title. Rules of §1.3 now cover all card texts, and tests enforce them. Several older texts were corrected (for example the
BOP title). Pump, standpipe, return line and tank cards also show live values of the illustrative model, marked as Class C.

Statements that rest on general knowledge and were not checked against an opened source: who assembles the wellhead, who checks flare
and accumulator, who runs the stores, and the use of «культбудка» for the hut at drill-floor level. Sources that were opened: SLB
Energy Glossary, IADC Lexicon, OSHA drilling eTool, ГОСТ Р 71075-2023, ГОСТ 13862-90 (one page), ЕТКС (assistants, mud mixer). They
were read as extracts for wording and logic; the content class stays C.

## 6. Search, helper, voice (1d.4, 1d.5)

- Search accepts forms of words, «е» for «ё», small typing errors and English names.
- The helper maps typed or spoken requests to actions («покажи вибросито», «зачем нужен превентор», «включи ночь») and answers only
  from the catalogue. It works offline, invents nothing and refuses numbers, procedures and machine control.
- With the voice on, cards, stops and feedback are read aloud. Everything also stands on the screen.
- Not tested with learners or on a real phone.

## 7. «Насос в разрезе» (1d.8, first piece of equipment)

- Objective: the learner can explain how piston and valves move mud, and why a worn valve lowers the delivery although the pump
  makes the same number of strokes. This prepares the later fault scenario `SCN-DRL-MUD-001`, which itself stays in Stage 5.
- Opened from the card of either mud pump. One cylinder of three, cut open: crankshaft, connecting rod, crosshead, piston, liner,
  two valves, dampener. Eight parts can be marked and read. The text follows the stroke: «Сейчас: всасывание / нагнетание».
- «Износ клапана» keeps the discharge valve slightly open and shows mud coming back during suction (orange).
- Slider-crank motion and valve timing are geometry, tested in `test/pumpSection.test.js`. Pace, proportions and the amount that
  leaks are illustrative (Class C). The section does **not** read or change the circulation model, and the note on the screen says
  that delivery and pressure are not calculated.

## 8. «За пультом» (1d.7)

- Objective: the learner can read pump rate, standpipe pressure, delivery and return on the driller's screens, and can say what
  answers at once and what answers later when the pump rate changes.
- Opened from the start screen, the card of the cabin or the request «сесть за пульт». The learner stands in the cabin in front of
  two screens: pumps (rate, set rate, pressure) and circulation (delivery, return, tank volume, trend). They are drawn from the
  snapshot of the circulation model; the buttons use the same commands as the driller panel.
- Exercise with five steps: steady flow, raise the rate, find the lag, stop the pumps, watch the return die away. A step ends when
  the **model state** shows it, not when a button is pressed. A wrong or missing action gets a sentence that says what is missing.
  After each step one sentence explains what was seen.
- Logic: `src/learn/consoleTask.js` (reads snapshots only). The 3 % band that counts as «equal» is illustrative.
- It is general cause and effect on a Class C model, not a pump start-up or flow-check procedure, and the screen says so. The last
  step adds one general statement: on a real rig a return that does not stop is a reason to be alert. No action is taught for it. Source read for this
  sentence: Penn State, PNG 301, page «kick indicators» (`e-education.psu.edu/png301/node/728`), which lists returns that keep
  flowing with the pumps off as a primary indicator. The content class stays C.
- The English Guided Lab and Free Play stay as they are.
