# Stage 1g — Offshore environment: assessment and architecture

**Кратко (RU):** одно приложение, две среды: «Суша» и «Море». Всё общее (камера, свет, качество картинки, тексты, голос, уроки, геология)
существует в одном экземпляре. У каждой среды свой мир и свои файлы. В памяти всегда только один мир: при переключении старый разбирается,
новый загружается. Файлы «Моря» не скачиваются, пока его не выбрали. По умолчанию открывается «Суша».

Everything here is presentation and an isolated prototype model, **ILLUSTRATIVE (Class C)**. Nothing in Stage 1g opens Stage 2, decides an ADR
or changes a Governance record. The full Stage 8 offshore simulator stays a separate, later matter.

## 1. Assessment before the work (24 Dec 2026, `develop` at `358befd`)

| Part | State before 1g | Decision |
|---|---|---|
| Renderer, quality tiers, governor, lost context, compile and reveal | inside `scene/rig.js` (963 lines), tied to the land rig | **small refactoring:** moved unchanged to `scene/shell.js`, shared |
| Land rig, site, crew, vehicles, well, pump cutaway | same file | stays in `scene/rig.js` as the onshore world |
| Camera director | views and limits of the land site were constants | **small extension:** `setPlace()` |
| Load tracker, fetch with retry, loading screen | one plan for one scene | **small extension:** one plan per environment, screen can be started again |
| Texture and model loader | one tracker for the life of the page | **small extension:** a "visit" per environment |
| Navigation grid, picking, markers, search, card logic | independent of the site | reused; the catalogue is chosen per environment |
| Languages, glossary, voice, sound | independent of the site | reused without change |
| Lessons on machines (`ops`), tours, game, quiz, console | refer to onshore places | reused as they are, onshore; offshore content follows in 1g.5 and 1g.6 |
| Geology (`src/geo`, `scene/geology`) | depth scale starts at ground level | reused; a location profile (water depth, sea floor) follows in 1g.7 |
| Sea, seabed, jack-up, platform, vessel, cranes | missing | new, original geometry (1g.2 to 1g.5) |

Risks found: two worlds in memory at once on a phone (answer: one world at a time), a larger APK (answer: shared surfaces and machines, one compact
model per installation, measured per item), and a slower start of Onshore (answer: offshore program and files are separate, checked by a test).

## 2. Parts

```
src/core/environments.js      which environment is chosen; remembered as use.environment
src/core/loadPlan.js          planOf('onshore' | 'offshore'): stages, files, steps
src/learn/content.js          places, tours and view rules per environment
src/ui/environmentSwitch.js   the two buttons (start page, settings)
src/scene/shell.js            the stage: renderer, camera, light, time of day, surfaces, loop, picking, geology
src/scene/rig.js              onshore world  (in the main program file)
src/scene/offshore/index.js   offshore world (own program file, fetched on demand)
public/assets3d/offshore/     offshore models (from 1g.3 on)
tools/check_environments.cjs  browser check of everything in sections 3 and 4
```

### The registry
`environments.js` holds the list of ids, the present choice and the listeners. It knows nothing about language, quality, mode or progress, and those know
nothing about it. A new installation, blocked storage and an unknown stored value all give `onshore`. The words on the screen are ONSHORE / OFFSHORE
in English and «Суша» / «Море» in Russian.

### A world
A world is what stands on the stage. `shell.js` gives it the tools (materials, compile, reveal, time of day) and asks it for:

| Member | Meaning |
|---|---|
| `place` | overview for wide and tall screens, start of the walk, limits of the camera, shadow box, height of ground or water |
| `load()` | fetches and builds; calls `shell.arrive()` when it can be used; can be called again after a failure |
| `before` / `after` | animation before and after the camera moves |
| `applyTime`, `stage` | time of day; dark stages (well, pump, geology) |
| `nav`, `people`, `areas`, `ops`, `equipment` … | only what the world has; the shell and the interface cope with their absence |
| `roots`, `dispose` | what has to be taken apart |

## 3. Switching
1. The learner presses a button. The choice is stored and announced once.
2. `main.js` closes the open card or task, exchanges the catalogue and the markers and opens the loading screen with the plan of the new environment.
   The start page stays the start page, exploring stays exploring. Language, quality, voice and progress are not touched. The page is not reloaded.
3. `shell.enter()` takes the old world apart: geometry, materials and pictures that are not shared leave the graphics memory, light pools and lamps are cleared.
   The number of the visit goes up; anything still arriving for an earlier visit is thrown away.
4. The new world loads its required part, is compiled, shown, and the loading screen goes. Decorations follow in the background.

If something required is missing, the screen offers *Try again*, *Open Onshore instead* and *Continue without 3D*.

## 4. Loading
- Onshore has the same files and order as before. No offshore file or program part is fetched there.
- Offshore fetches its own program part (`offshore-*.js`) and its own files. Shared are only the sky and surface pictures; a picture that is already there is not fetched twice.
- The Android application contains the files of both environments; "on demand" saves start time and memory there, and transfer on the web.

## 5. Coordinates offshore
Metres, y up. **y = 0 is the main deck of the jack-up rig** and the drill floor is higher, as on land. Height-dependent parts (light maps, dirt, walking
grid, mini-map) therefore work without a second version. The sea lies 20 m below the deck, the sea floor about 50 m below the sea. These numbers are chosen
for a readable picture; they are not a design water depth or air gap.

## 6. Budgets
Same limits as onshore (skill `ues-3d-asset-pipeline`): one world on the stage, tiers high / medium / low / minimal, shared materials, instancing for
repeated parts, detailed machines only near the camera. Results per item are listed in section 8.

## 7. Extension points
- A third environment: an id, a plan, a content entry and a world; nothing else has to be copied.
- Geology: the model gets a location profile (1g.7); the renderer of the rock block stays the same.
- Lessons: an exercise is a module of `src/ops`; it names its places by id, and an id belongs to one environment.

## 8. Results

### 1g.1 (this item)
Measured in the work environment (4 cores, software rendering); comparisons are before / after on the same machine, **not phone performance**.

| Measure | Before 1g.1 | After 1g.1 |
|---|---|---|
| Onshore picture, view of the whole site, medium | reference | mean difference 0.1 of 255 (same calls: 209, same triangles: 330 k) |
| Onshore: loading screen closes, medium | 3.7 to 4.1 s, then the picture freezes for 1.5 to 2.4 s | 5.5 to 6.4 s, no freeze afterwards (longest pause 0.5 s) |
| Onshore: fourth picture on the screen, medium | 6.1 to 7.3 s | 6.8 to 7.7 s |
| Switch to Offshore / back to Onshore until usable, minimal | not possible | 0.4 s / 2.2 s |
| Memory of the page after the start / after five switches, minimal | – | 30 MB / 28 to 31 MB (nothing piles up) |
| Models in graphics memory onshore / offshore | – | 178 to 186 / 13 |
| Application files (web) | 28.9 MB | 28.9 MB (+10 kB program, offshore part 2.4 kB) |

Onshore starts a little later than before but does not freeze right after the start: programs for the graphics card are now built behind the loading screen in
groups of 24 materials. Two faults were found by measuring and fixed: each preparation step drew everything again, and the name plates kept the old world in memory.

Checks: `test/environments.test.js` (13), `tools/check_environments.cjs` (30 on phone and on desktop size: first start, switching, language, restart, quick changes,
failures), all earlier browser checks (explore, training, geology, start-up), smoke test on the Android emulator goes Offshore and back.

![Phone size: start page Onshore and Offshore, open sea, settings, failure](offshore-1g/1g1-phone.jpg)

### 1g.2 Marine foundation
| Part | File | How |
|---|---|---|
| Places and depths | `src/scene/offshore/layout.js` | one list for scene, camera, labels and tests |
| Waves | `src/scene/offshore/waves.js` | sum of five waves; the same numbers move the sea (graphics card) and the buoys (program) |
| Surface | `src/scene/offshore/sea.js` | one mesh, one draw call; mirrors the sky of the present time of day, shadows, foam on crests and around posts, seen from below as well |
| Seabed | `src/scene/offshore/seabed.js` | uneven sand, stones, particles, shafts of light; drawn only under water |
| Buoys, horizon | `src/scene/offshore/buoys.js` | four buoys that ride the waves, one chain with depth marks, far ships and a far platform |
| Under water | `src/scene/offshore/index.js` | button *Under water*; own camera limits, fog, light; ends with the start page or a change of environment |
| Steel in the water | `src/scene/worldFx.js` | wet band, growth and loss of colour with depth for every material offshore; the shaders of the land rig are unchanged (test) |

| Measure (software rendering, **not phone performance**) | 1g.1 | 1g.2 |
|---|---|---|
| Draw calls / triangles above water, high | 2 / 1.3 k | 7 / 43 k |
| Draw calls / triangles above water, minimal | 2 / 1.3 k | 6 / 9.5 k |
| Under water, high | – | 9 / 127 k |
| Switch to Offshore until usable, minimal | 0.4 s | 0.6 to 0.8 s |
| Memory of the page after three switches | 28 to 31 MB | 30 to 31 MB |
| Application files (web) | 28.92 MB | 28.94 MB (offshore program 20 kB; no new picture) |

Checks: `test/marine.test.js` (10), `tools/check_offshore.cjs` (dive on phone and desktop size, all tiers), `tools/check_environments.cjs`.

![Before (first picture) and after: open sea, under water with depth marks, day and sunset](offshore-1g/1g2-sea.jpg)

## 9. Limits
- Offshore has no installation until 1g.3 to 1g.5 are done; the start page says so.
- The water is far clearer than real sea water, so that the whole height from the surface to the seabed can be seen; the application says this.
- Frame rates come from software rendering in the work environment and say nothing about phones. A phone test is item 1b.6.
