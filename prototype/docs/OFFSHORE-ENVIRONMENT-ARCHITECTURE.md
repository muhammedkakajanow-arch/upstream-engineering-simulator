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
| Lessons on machines (`ops`), tours, game, quiz, console | refer to onshore places | reused as they are, onshore; offshore content in 1g.5b and 1g.6b |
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
src/scene/offshore/jackup.js  the drilling rig: machines, light, people, motion
src/scene/offshore/wellhead.js the wellhead platform under the derrick, and the bridge (1h.3)
src/scene/offshore/platform.js the production platform: light, people, flame
src/scene/offshore/vessel.js  the supply vessel; vesselMotion.js: how it rides the waves (pure logic)
src/scene/offshore/cranes.js  pedestal cranes and ropes; cranePose.js: their geometry (pure logic); lifting.js: a load on its way
src/scene/offshore/craneLesson.js  the same crane under the hands of a learner; liftPlaces.js: where everything is (pure logic)
src/ops/modules/crane.js      the lifting exercise: model, lessons, refusals (in the shared training framework)
src/learn/offshoreCatalogue.js places of the offshore environment, same structure as the land catalogue
src/scene/hoist.js, mudFlow.js, machineDrive.js   ropes, mud markers, moving machines: used by both rigs
public/assets3d/offshore/     offshore models
tools/blender/build_jackup.py, build_wellhead.py, build_platform.py, build_vessel.py  generators of the models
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
- Offshore fetches its own program part (`offshore-*.js`) and its own files. Shared are the sky, surface pictures, people, small parts and, since 1g.3, the ten detailed
  machines of a drilling rig; nothing of the land rig itself (`rig_*`, `site_*`, `props/`) is fetched. A picture that is already there is not fetched twice.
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
- Geology: one model of the rock and one renderer. What stands on the block (land with a drilling rig, or sea with the installations) is a *place*: an object with the things on top, the relief of the ground and an update. Another place needs another such object, nothing else (1g.7).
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

### 1g.3 Jack-up drilling rig
| Part | File | How |
|---|---|---|
| Model | `tools/blender/build_jackup.py` → `jackup_main.glb`, `offshore_kit.glb`, `jackup_details.json`, `jackup_fittings.json`, `jackup_layout.json` | original geometry from a script. A new run gives the same shape, but not the same bytes: Blender changes the order of some corners and a few shading values, so the walking grid has to be built again after it; repeated parts (leg bays, jacking cases, feet, pipes, cranes, lifeboats, tanks) are stored once and drawn as instances |
| Hull and legs | same | three open-truss legs run through the hull down to wide feet in the seabed; nine jacking cases, one at every chord |
| Drilling part | same | two cantilever beams on skid rails carry floor, derrick and blow-out preventer over the well, 10 m outside the hull; conductor down to the seabed |
| Inside the hull | same | pump room with three mud pumps and three mud pits, reached through a hatch with a stair |
| Quarters | same | four storeys, control room, stair tower, helideck, four lifeboats, two pedestal cranes |
| Machines | `src/scene/offshore/layout.js` `MACHINES` | the detailed models of the land rig (1e.4) at other places: no second copy in the application |
| Motion | `hoist.js`, `mudFlow.js`, `machineDrive.js` | taken out of `rig.js` and used by both rigs |
| Moving (1h.3b) | `src/scene/offshore/jackupMove.js`, `jackupLesson.js` | the exercise "Put the rig in place" moves hull, legs, cantilever and drill floor; see `MODERNIZATION-1h.md`, section 5 |
| Walking | `tools/build_nav.mjs jackup` → `jackup_nav.bin` | the grid of 1d.1 with a lower limit: every deck from the pump room (−7 m) to the helideck (16.6 m), nothing of the sea |
| Mini-map | `src/app/explore.js` | the sea is blue |
| People | `CREW_OFFSHORE` | twelve, with the role cards that exist in both languages |

Relations that a test protects (`test/jackup.test.js`): legs without gaps from the seabed to far above the deck, feet sunk into the seabed, hull clear of the waves, a jacking case
at every chord, well centre outside the hull and under the derrick, detailed machines where their simple twins stand, every deck reachable, no step into the sea.

| Measure (software rendering, **not phone performance**) | 1g.2 | 1g.3 |
|---|---|---|
| Overview, high: draw calls / triangles | 7 / 43 k | 104 / 260 k (+85 calls for shadows) |
| Overview, minimal | 6 / 9.5 k | 102 / 226 k |
| Drill floor on foot, high | – | 97 / 338 k (+140 calls for shadows) |
| Under water, high | 9 / 127 k | 14 / 202 k |
| Direct start in Offshore until usable, minimal / high | 1.3 s / – | 2.8 to 3.6 s / 5.9 s |
| Longest pause behind the loading screen, minimal / high | 0.6 s / – | 1.3 to 1.7 s / 2.6 s (the graphics programs are compiled in software here; land rig, minimal: 1.3 s) |
| Memory of the page offshore, minimal / high | 23 MB / – | 29 MB / 42 MB |
| Files fetched before Offshore can be used | sky and program | 3.5 MB (rig, its kit, walking grid) |
| Application files (web) | 28.94 MB | 32.46 MB (+3.5 MB: 3.50 MB models and grid, rest program) |

For comparison: the land rig, view of the whole site, medium: 209 calls, 330 k triangles.

Under water only the legs, the feet and the conductor are drawn; above water the lower bays of the legs are left out, because the sea is opaque.

Checks: `test/jackup.test.js` (21), `tools/check_offshore.cjs` (now with a walk: rail, stair, pump room, map), `tools/check_environments.cjs`, all earlier browser checks.

![Before (1g.2) and after: overview, drill floor, pump room, quarters and helideck, night, sunset, legs under water](offshore-1g/1g3-jackup.jpg)

![On the phone: overview, walk past the driller's cabin, pump room in the hull](offshore-1g/1g3-phone.jpg)

### 1g.4 Fixed production platform
Both installations stand in one sea, about 180 m apart (since 1h.3 they stand side by side, see `MODERNIZATION-1h.md`, section 4). The visitor is at one of them, the *station*; a pair of buttons at the top (*Drilling rig* / *Production platform*) leads to the other.
A station has its own overview, walking grid, lamps, mini-map, sounds and depth marks. Of the other installation only the outside is drawn.

| Part | File | How |
|---|---|---|
| Model | `tools/blender/build_platform.py` → `platform_main.glb`, `platform_kit.glb`, `platform_details.json`, `platform_shared.json`, `platform_fittings.json`, `platform_layout.json` | original geometry from a script. Own kit (trees, valves, pumps, compressors, generators, coolers, anodes); cranes and lifeboats come from the kit of the rig, valves, rails and lamps from the kit of the land rig, so they are stored once |
| Below the water | same | jacket with eight spreading legs, four rows of braces, skirt piles driven into the seabed, mudmats, anodes, conductors, risers, caissons; boat landing with stairs |
| Lower deck | same | six wells with trees, manifold, test separator, export pumps, metering, pig launcher, water treatment, sea water pumps and filters, switch room (open), fire pump, tanks, two lifeboats |
| Main deck | same | two separators, two compressors with scrubbers, heat exchangers, pipe rack, fuel gas skid, control room (open), generators |
| Upper deck | same | air coolers, gas drying, pipe rack, flare drum and boom, laydown area, two pedestal cranes |
| Quarters | same | behind the fire wall, four storeys, roof, helideck, two lifeboats below |
| Program | `src/scene/offshore/platform.js`, `index.js` (`PLACES`, `goTo`) | the world keeps the two stations; `goTo` moves camera limits, grid, light map, foam and seabed. Nothing is loaded twice |
| Walking | `tools/build_nav.mjs platform` → `platform_nav.bin` | one grid for all levels, from the boat landing (−17.6 m) over three decks to the helideck (21.9 m) |
| People | `CREW_PLATFORM` | ten, with four new role cards in both languages: operator, control room operator, platform mechanic, instrument technician |
| Loading | `src/core/loadPlan.js` stage `platform` | optional and after the rig: the rig can be used while the platform arrives; until then its button is off |

Relations that a test protects (`test/platform.test.js`): the jacket stands on the seabed and its piles go into it, steel surrounds the place of every leg at three depths, conductors below every tree,
decks clear of the waves, flame far from the quarters, places in the program equal to those in the model, every deck and room reachable, no step into the sea, people on a floor.

Two older faults were found by the new checks and fixed for both environments:
- When a decoration file failed, the notice *Loading details* stayed for ever and offered no second try, because a build step waited for the missing file. Now it ends and *Try again* appears (test).
- On phones the words of the *Under water* button were wider than the button. The words are shorter, and a check compares them with the buttons. The depth marks are now written along a leg of the
  installation, and the view under water starts closer to it, because on a tall screen the legs were lost in the haze.

| Measure (software rendering, **not phone performance**) | 1g.3, rig | 1g.4, rig | 1g.4, platform |
|---|---|---|---|
| Overview, high: draw calls / triangles | 104 / 260 k (+85 calls for shadows) | 148 / 367 k (+93) | 82 / 318 k (+86) |
| Overview, minimal | 102 / 226 k | 142 / 308 k | 80 / 284 k |
| On deck on foot, high | 97 / 338 k (+140) | 99 / 338 k (+140) | – |
| On deck on foot, minimal | 59 / 179 k | 61 / 179 k | 104 / 314 k |
| Under water, high | 14 / 202 k | 14 / 202 k | 13 / 126 k |
| Direct start in Offshore until usable, minimal / high | 2.8 to 3.6 s / 5.9 s | 3.6 s / 4.7 s | the platform follows behind the rig |
| Memory of the page offshore, minimal / high | 29 MB / 42 MB | 28 MB / 45 MB | 40 MB / 45 MB |
| Files fetched before Offshore can be used | 3.5 MB | 3.5 MB | the platform's own files, 4.8 MB, come after that |
| Application files (web) | 32.46 MB | 37.28 MB (+4.8 MB) | |

The overview of the rig became heavier because the platform is seen behind it. On deck nothing changed: parts of the other installation that cannot be made out from there are not drawn.
APK of the build in CI (artifact, compressed): 1g.3 20.24 MB, 1g.4 21.75 MB (+1.5 MB), 1g.5a 22.14 MB (+0.4 MB).

Checks: `test/platform.test.js` (17), `tools/check_offshore.cjs` with two new parts (`platform`: station, dive, walk, rail, helideck, way back; `repair`: missing file and second try), all earlier browser checks.

![Before (1g.3, same view) and after: overview, wells, separators and compressors, control room, upper deck, night, jacket under water](offshore-1g/1g4-platform.jpg)

![On the phone: overview, under water, walk, helideck](offshore-1g/1g4-phone.jpg)

### 1g.5a Supply vessel and moving cranes
Item 1g.5 was divided: 1g.5a is what one can watch, 1g.5b the exercise in which the learner moves the load.

| Part | File | How |
|---|---|---|
| Vessel | `tools/blender/build_vessel.py` → `vessel_main.glb`, `vessel_fittings.json`, `vessel_layout.json` | original geometry from a script: hull with flared bow, red bottom, two thrusters aft and tunnels forward, cargo deck of timber between rails, containers, tanks, pipes, three storeys, bridge with windows all round, funnels, mast, rescue boat. Three loads are separate parts |
| Motion | `src/scene/offshore/vesselMotion.js` | a pure function of time: mean height and slope of the drawn waves below the hull, damped, and a slow drift of less than a metre. The same second always gives the same place |
| Vessel in the scene | `src/scene/offshore/vessel.js` | hull, deck and house in one group; radar bars turn; lamps, side lights and smoke; three people, one new role card (officer on watch) in both languages |
| Water | `src/scene/offshore/sea.js` | foam along the hull, water stirred up by the thrusters, on every tier but minimal a simple mirror image |
| Night | `src/scene/worldFx.js` | the vessel lies outside the light map of the platform, so its materials get one wide floodlight of their own; other materials are unchanged |
| Cranes | `src/scene/offshore/cranePose.js`, `cranes.js` | house, boom and the new hook block are instances with a new place in every frame; all ropes and slings are one mesh. The ropes that were part of the two models are gone |
| Load | `src/scene/offshore/lifting.js` | one crane carries a tank frame from the vessel to a marked place on the upper deck and later back, a film of four and a half minutes; the other three cranes rest and turn a little |
| Platform | `tools/blender/build_platform.py` | a free landing place with timber and painted corners; pallets moved out of the way |
| Loading | `src/core/loadPlan.js` stage `vessel` | optional, after the platform |

Relations that a test protects (`test/vessel.test.js`): the hull is partly under water and cargo above it; at any second the vessel stays more than 5 m away from the platform; it leans with the water; places in the
program equal to those in the model; its people stand on a deck; asked for a point, the crane brings its hook there; the boom keeps its length; load and hook move without jumps; slings are taut while the load hangs;
the load touches no steel on its way and never hangs over people; the landing place is inside its marks. The test found a lamp post in the way of the load, so it now travels higher.

Two faults were found and fixed: without the platform file the vessel would have waited for ever and the second try would not have been offered (test), and people could be touched through the deck above them.

| Measure (software rendering, **not phone performance**) | 1g.4 | 1g.5a |
|---|---|---|
| Platform, high: draw calls / triangles | 82 / 318 k (+86 calls for shadows) | 120 / 378 k (+116) |
| Platform, minimal | 80 / 284 k | 117 / 344 k |
| Lower deck of the platform, high | 113 / 425 k (+70) | 131 / 449 k (+92) |
| Look over the rail to the vessel, high | 46 / 234 k (+91) | 86 / 295 k (+121) |
| Rig, high | 148 / 367 k (+93) | 169 / 404 k (+115) |
| Under water at the platform, high | 13 / 126 k | 15 / 130 k |
| Direct start in Offshore until usable, minimal / high | 2.5 s / 4.4 s | 2.7 s / 4.8 s |
| Memory of the page, minimal / high | 31 MB / 47 MB | 45 MB / 50 MB |
| Vessel alone | – | 33 k triangles and 10 k of small parts, 1.1 MB |
| Application files (web) | 37.28 MB | 38.43 MB (+1.15 MB) |

Checks: `test/vessel.test.js` (19), `tools/check_offshore.cjs` with the new part `vessel` (missing file and second try, way of the load, motion, a touch on the officer, hull from below), all earlier browser checks.

![Before (1g.4, same view) and after: overview, bow at sunset, load over the water, cargo deck, landing place, night, hull under water](offshore-1g/1g5-vessel.jpg)

![On the phone: overview, load above the cargo deck, landing on the platform](offshore-1g/1g5-phone.jpg)

### 1g.5b Lifting exercise with the crane
The learner works the crane that 1g.5a only showed: choose one of three loads on the vessel, sling it, lift it over the rails, set it down in the marks, free it, raise the empty hook.
It is module `crane` of the training framework that the seven land modules use; no second framework was made. Model, scene and texts are apart:

| Part | File | What it does |
|---|---|---|
| Model | `src/ops/modules/crane.js` | fixed step, repeatable: slewing, boom, hoist in shares of their way; the hook swings after a start or stop; slow speed stops by itself in line with a load or the marks; a load can be set down only in its own place or in the marks; near the platform nothing goes lower than the rails; nothing moves beside people |
| Lessons | same file | Learn "How the crane lifts" (9 steps); Guided "Attach a load" (5) and "Lift, carry, set down" (6); Practice with six things to find out; Assess "Bring the wanted load" (load, start and speed differ, six criteria, three of them needed) |
| Places | `src/scene/offshore/liftPlaces.js` | turns the shares into places beside the platform; ways of the four people |
| Scene | `src/scene/offshore/craneLesson.js` | moves crane, load, slings and people of 1g.5a instead of the film; plumb line, ring below the hook, frame of the marks and the way of the load; the camera rides along with the hook |
| Catalogue | `src/learn/offshoreCatalogue.js`, `offshore.json` (EN, RU) | crane, landing area and vessel with cards, markers and the way into the lessons. `validateCatalogue` now takes limits, systems and areas, so both lists follow one set of rules |
| Interface | `src/app/training.js`, `explore.js` | the menu lists the lessons of the chosen environment; a lesson takes the learner to its installation; three-way levers have their name beside them, so that more fit on a phone |

**No loads, capacities, load charts, wind or wave limits and no procedure** are in the model or the texts. Refusals and automatic stops belong to the exercise and are called so on every card.

If the vessel did not load, the exercise says so and offers another try. A fault was found there: a second try during the rest of the loading waited for the end and failed again; it now starts a new one at once.
Two older flaws were put right on the way: stars in the list of lessons stood below each other on phones, and the message about missing details was squeezed into a narrow column.

Checks: `test/ops.models.test.js`, `ops.lessons.test.js`, `ops.texts.test.js` (the rules of all modules, with seven new cases for the crane: every refusal, every mistake, finished by following the help also after random
actions, solved for 200 different starts, not passed by clicking everything), `test/crane.test.js` (the shares lead to the real places of all three loads and to the marks, load above the rails at the lowest height that the model lets
through, people work beside the load and wait away from it, catalogue rules), `tools/check_offshore.cjs` part `lift` on phone and desktop size.

The change of the catalogue for two environments had broken the search on land: a name was used that was no longer imported. The browser check of the exploring screen found it before the pull request.
`test/names.test.js` now looks for names without a declaration in every program file, so that such a line is found without a browser.

| Measure (software rendering, **not phone performance**) | minimal | high |
|---|---|---|
| Platform overview: draw calls / triangles (1g.5a: 117 / 344 k, 120 / 378 k) | 118 / 345 k | 121 / 379 k (+116 calls for shadows) |
| Lesson, view of the vessel | 100 / 281 k | 126 / 373 k (+116) |
| Lesson, load above the marks | 99 / 254 k | 103 / 288 k (+113) |
| Memory of the page | 29 MB | 47 MB |

Application files (web) 38.43 → 38.50 MB; no new model or picture file, no new download on land. APK 22.17 MB (1g.5a: 22.14 MB).

![Hook above the tank, crew at the tank, from the vessel up over the rails, across to the platform, above the marks, set down and freed](offshore-1g/1g5b-lifting.jpg)

![On the phone: lessons, slings, landing, result, and the message when the vessel did not load](offshore-1g/1g5b-phone.jpg)

### 1g.6a Offshore exploration
Item 1g.6 was divided: 1g.6a is looking around and asking, 1g.6b the learning (tours, the equipment game, the self-check, the start page).
Three places had a card before; now there are **63**: 30 on the drilling rig, 33 on the platform with its vessel, seven of them under water. Each has what the places on land have: marker, card (what, what for, who, parts,
connections), search words, voice, view, way on foot. All in English and Russian.

| Part | File | What it does |
|---|---|---|
| Catalogue | `src/learn/offshoreCatalogue.js`, `offshore.json` (EN, RU) | places with their installation, area, box and connections. Equipment that is the same as on land takes its text from the land catalogue, only what differs is written again. `wet` marks what stands under water, `floor` the deck from which a place is looked at when the rule would guess wrong |
| Search | `src/learn/search.js` | any list of places; what stands on the installation of the visitor comes first, the other one is still found |
| Helper | `src/learn/assistant.js`, `assistant/en.js`, `assistant/ru.js` | knows both installations and says so; "go to the platform", "take me under water", "back to the surface"; tells the visitor when something (a tour, the quiz, the console) is not at sea yet |
| Views | `tools/view_hints.mjs`, `tools/ray_scene.mjs`, `src/nav/offshoreViews.json` | nearly everything at sea has a deck above it. The tool tries lines of sight through the committed models and writes for each place the direction and the distance from which most of it is seen; under water never farther than forty metres, because beyond that the haze hides everything; six views are set by hand in `views.js` |
| Walking | `src/learn/content.js` (`onLevel`, `levelOf`), `src/nav/navGrid.js` (`standBeside`) | a walker sees markers of their own deck only, not of the decks above and below; "Walk there" ends beside the place on its deck |
| Rooms | `src/nav/views.js` | one can go into the driller's cabin of the rig, the control room and the switch room of the platform |
| Screen | `src/app/explore.js` | a place on the other installation takes the visitor there first; a place under water takes the camera down, one above it up again; under water only the markers of what stands there |

Found by the checks and put right before the pull request: the box of the boat landing lay on the wrong side of the platform (no floor beside it); on phones the bar with the two installations covered the upper part of the
picture, now the camera leaves room for it.

Checks: `test/offshoreHelper.test.js` (search and helper: every place by title, label, every search word and by its name in a request, 67 requests in two languages, answers that can be read aloud, suggestions that work),
`test/offshorePlaces.test.js` (each place is in sight from its view on phone and desktop, has a floor beside it, is shown on its own deck and not on others, rooms have a floor), `test/crane.test.js` (catalogue rules for each
installation alone and both together), `tools/check_offshore.cjs` parts `places` and `search`.

| Measure (software rendering, **not phone performance**) | minimal | high |
|---|---|---|
| Drilling rig, first view: draw calls / triangles | 164 / 345 k | 170 / 404 k (+115 calls for shadows) |
| Card of the mud pumps (inside the hull) | 117 / 328 k | 170 / 485 k (+139) |
| Card of the separators | 133 / 351 k | 143 / 462 k (+107) |
| Card of the piles (under water) | 9 / 30 k | 12 / 126 k (+8) |
| Memory of the page | 29 MB (1g.5b: 29) | 47 MB (1g.5b: 47) |

Application files (web) 38.50 → 38.63 MB, all of it texts and program; no new model or picture file. APK of this item: 22,214,991 bytes (1g.5b: 22,170,597; +44 kB).

![Places at sea: jacking system, mud pumps inside the hull, separators, piles under water, control room, on foot](offshore-1g/1g6a-places.jpg)

![On the phone: preventers, hull, wells, pipelines under water, control room, search](offshore-1g/1g6a-phone.jpg)

### 1g.6b Offshore learning
Learn, practise and check yourself now work at sea with the same modules as on land. Only the content is new; there is no second tour, game or quiz engine.

| Part | Content at sea |
|---|---|
| Guided tours | **Get to know the offshore field** (14 stops, both installations, the vessel, under water), **Follow the mud at sea** (9 stops, from the hull through the water into the rock and back), **Follow the oil and gas** (12 stops, from the wells to the pipelines). The last two end with an ordering exercise |
| Find the equipment | 56 task texts; played on the installation where the visitor is. The harder level shows no markers, so it leaves out the rooms inside the hull; what stands under water is never asked |
| Self-check | 32 questions in five topics (how things stand in the sea, drilling, process, safety, supply); ten at a time: choice, order, "show it" and reasoning. A question that asks to show something takes the learner to the right installation first |
| Start from an object | the card of a place lists the tours that come past it, in both environments; the tour begins at that stop |
| Start page, helper | sections Learn, Practice and Check yourself for Offshore; the helper starts tours, game and self-check by voice or text ("follow the oil and gas"), and says that console and geology are on land |

| File | What changed |
|---|---|
| `src/learn/offshoreLearning.js`, `offshoreLearning.json` (EN, RU) | new: the data and texts above |
| `src/learn/tours.js`, `findGame.js`, `quiz.js` | look up tours, tasks and questions of both environments; the lists for land are unchanged, and so are their tests |
| `src/learn/content.js` | which tours, which game and what the helper may start, per environment and installation |
| `src/app/explore.js` | a lesson changes the installation, dives and comes up by itself; when the platform is still loading, the lesson waits and then begins |

Checks: `test/offshoreLearning.test.js` applies the rules of the land lessons to the sea (short stops, texts that can be read aloud, neighbours in an order linked in the catalogue, clues that do not contain the
name, the right option not recognisable by its length, every text in the file in use, both languages), `test/offshoreHelper.test.js` (requests for the lessons), `tools/check_offshore.cjs` part `learn`
(every stop of all three tours in the picture, change of the installation, ordering exercise, game on both installations, ten questions, start from a card, start while the platform is still loading).

Found by the checks and put right before the pull request: in most questions the right option was the longest one, wrong options were written out; the view of the mud pits showed a railing, now it shows the pits. With the button for the tours the bar at the
bottom has six buttons at sea; on phones up to about 400 points wide their words were cut, now two words stand in two lines (checked at 360, 390 and 412 points in both languages).

| Measure (software rendering, **not phone performance**) | minimal | high |
|---|---|---|
| First view of the drilling rig: draw calls / triangles | 164 / 345 k | 170 / 404 k (+115 calls for shadows) |
| Heaviest stop measured: inside the hull (way of the mud, stop 2) | 118 / 331 k | 171 / 498 k (+139) |
| Separators (way of the oil, stop 4) | 133 / 351 k | 143 / 462 k (+107) |
| Under water (way of the mud, stop 6) | 11 / 105 k | 14 / 202 k (+7) |
| Memory of the page after stops of all three tours on both installations | 31 MB | 54 MB |

Memory in 1g.6a was read after four cards (29 / 47 MB); this time the way through both installations is longer, so the two values are not a like-for-like comparison. The memory of the graphics card is not measured.
Application files (web) 38.63 → 38.73 MB, all of it texts and program; no new model or picture file.

![Tours, game and self-check at sea: separators, below the seabed, export pumps, pipelines, find the test separator, question](offshore-1g/1g6b-tours.jpg)

![On the phone, in Russian: start page, shale shakers, export pumps, game, question](offshore-1g/1g6b-phone.jpg)

### 1g.7 Geology below the seabed
The block of rock from 1f now opens at sea too, and it is the same block: one model (`src/geo/model.js`), one renderer, one bit, the same samples. New is only what lies on top of it.

| Part | At sea |
|---|---|
| Top of the block | rippled sand of the seabed, water 50 m deep that is cut open together with the rock, small models of the jack-up rig, the platform, the vessel and a pipeline |
| Well | goes from the rig through a pipe in the water into the rock. The panel says that depths are counted from the seabed here and usually from the drill floor on a rig |
| Bit in the rock | the way of the cuttings to the shakers is longer by the depth of the water; the lag grows accordingly |
| Texts | block, note, first bed and the way back have their own texts at sea; all others are shared with land. The lead says that the sea came later than the old beds |
| Ways to it | start page (Learn: rock below the seabed, bit in the rock), helper by voice or text ("what is below the seabed"), cards of the seabed and of the conductors on both installations |

| File | What changed |
|---|---|
| `src/scene/geology/sea.js` | new: water, relief of the seabed, small installations, views for sea |
| `src/scene/geology/mini.js` | new: the small land rig, moved unchanged out of `blockView.js`, and the helper that builds such models as one draw call |
| `src/scene/geology/blockView.js`, `index.js` | take a *place* (land or sea) instead of building the land rig themselves |
| `src/geo/drill.js` | depth of the water as a second length for the lag; 0 on land, so all values for land are the same as before |
| `src/app/geology.js` | texts of the sea before those of the land, reset of cut and beds after a change of the environment |
| `src/learn/content.js`, helper | what the helper and the cards may open at sea |

Checks: `test/geology.test.js` (texts, water follows the cut and goes with the first bed, installations stand on the block and reach above the water), `test/geoDrill.test.js` (lag), `test/offshoreHelper.test.js`;
`tools/check_geology.cjs` with `ENV=offshore` (the drawn picture and the model name the same rock at about 9000 points, on land and at sea), `tools/check_environments.cjs` part `rock` (geology opened in five
environments one after the other), `tools/check_languages.cjs` with `ENV=offshore` (all cards, lessons and geology panels at sea in both languages; before, this check knew only the land).

Found by the checks and put right: the camera of the block hid the rig behind the buttons of an upright phone; a cut or taken-off bed stayed set after a change of the environment; at 390 points width a button at the bottom
was a few points wider than the bar; a request about the bit at sea led to the shakers.

| Measure (software rendering, **not phone performance**) | minimal, sea / land | high, sea / land |
|---|---|---|
| Block of rock: draw calls / triangles | 14 / 28 k · 10 / 24 k | 14 / 40 k · 10 / 35 k |
| Oil and gas trap | 17 / 32 k · 16 / 28 k | 17 / 44 k · 16 / 39 k |
| Bit in the rock | 14 / 41 k · 14 / 41 k | 14 / 43 k · 14 / 43 k |
| Memory of the page before / after the geology | 11.1 / 12.3 MB · 12.3 / 13.2 MB | 12.9 / 14.0 MB · 14.4 / 15.3 MB |

Memory is read more exactly from now on (what the program holds after tidying up); values up to 1g.6b came from a coarser counter and are higher, so the two must not be compared. The memory of the graphics card is not measured.
Nine changes between sea and land, minimal, geology opened each time: 12.2, 13.6, 14.2, 14.4, 14.7 MB at sea; without geology 11.0, 12.1, 12.4, 12.7, 12.7 MB. The growth gets smaller every time and is far below the size of a world;
the number of models in the graphics memory stays the same (178 or 179 at sea, 190 on land).
Application files (web) 38.73 → 38.74 MB: the geology uses the pictures and models that were there already.

![Sea, cut open together with the rock; rig, platform and vessel; well; bit in the reservoir sand](offshore-1g/1g7-seabed.jpg)

![On the phone, in Russian: start page, block, well, bit](offshore-1g/1g7-phone.jpg)

## 9. Limits
- The rock below the sea is the same invented block as on land (1g.7), with water on top; it is no real field and no reservoir model. The driller's console and the exercises on pumps, preventers and pipe handling are on land; the machines at sea are the same models, so they are not repeated.
- The tours show the way of the mud, oil and gas by words, places and (mud) moving arrows. At sea nothing is calculated: the platform has no process model.
- One cannot walk on the vessel. It is seen from the platform and from outside.
- The water is far clearer than real sea water, so that the whole height from the surface to the seabed can be seen; the application says this.
- Frame rates come from software rendering in the work environment and say nothing about phones. A phone test is item 1b.6.
- In the picture of the block the water, the installations and the well are drawn far too large for the rock; the note on the panel says so.
- Nothing about the rock is calculated beyond its shape and the order of events while drilling: no strength, no pore pressure, no reservoir, no effect of the water on the mud pressure.

## 10. Stage 1g as a whole
| Asked for | Delivered | Item, pull request |
|---|---|---|
| One application with a choice of Onshore and Offshore; Onshore is the default and unchanged | registry of environments, separate loading, way there and back, one world in memory | 1g.1, #45 |
| Sea, horizon, seabed, view under water | done | 1g.2, #46 |
| Jack-up drilling rig, walkable | done | 1g.3, #47 |
| Fixed production platform, walkable | done | 1g.4, #48 |
| Supply vessel, moving cranes, lifting exercise | vessel can be seen, not entered | 1g.5a #49, 1g.5b #50 |
| Exploration with cards, search, helper, voice | 63 places | 1g.6a, #51 |
| Learning at sea | three tours, game with 56 tasks, 32 questions | 1g.6b, #52 |
| Geology below the seabed through the shared model | done | 1g.7, this item |

| Size | Before 1g | After 1g.6b | Reason |
|---|---|---|---|
| Android APK of the CI build (artifact) | 19.21 MB | 22.24 MB | +1.0 MB jack-up rig, +1.5 MB platform, +0.4 MB vessel and cranes, rest program and texts; the size with 1g.7 is on the pull request |
| Application files (web) | 28.9 MB | 38.73 MB | the same, not compressed |
| Fetched at the start on land | – | none of the offshore files (tested) | separate program part and files |

What the checks cover: 1405 unit tests; in a browser the switching, start-up, failures, walking, places, lessons, lifting, geology, training on machines and all texts in both languages, at phone and desktop size;
in CI the build of the APK and a smoke test on the Android emulator that goes to sea, opens the rock below the seabed and comes back.

**Not checked: a real phone.** Neither frame rate, warmth, battery nor memory of the graphics card is known. This is item 1b.6 and needs the owner's phone.
