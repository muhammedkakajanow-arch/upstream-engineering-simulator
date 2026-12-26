# Modernization of the simulator — Stage 1h

Owner authorization: 26 Dec 2026, «MASTER MODERNIZATION DIRECTIVE». Everything below is ILLUSTRATIVE (Class C): speeds, distances and sizes are chosen for a believable picture. They are no traffic rule, no safe distance and no procedure for a real site.

## 1. Audit before the first change

Inspected commit: `develop` at `66d7e0e` (26 Dec 2026).

| Measure | Value | How |
|---|---|---|
| Automated tests | 1443 passed in 44 files | `npx vitest run` |
| Tests of the add-on | 173 passed in 13 files | `npm run test:outbreak` |
| Web build | 38.76 MB, 3.4 s | `npm run build` |
| Frame rate on a phone | about 45–50 FPS in both overviews, before item 1d.9 made the shadows cheaper | owner's phone, reported in `BENCHMARK-0.5.md` section 9; not measured again since |
| Loading time, memory, frame rate now | not measured on a device | needs the owner's phone; software rendering says nothing about it |

What exists and is kept: one renderer with two worlds, walking grids for the site, the jack-up and the platform, instanced crew with a detailed figure near the camera, driving vehicles, cranes and a vessel, the geological model with block, bit and core views, the wellbore cutaway, machine models with exercises in `src/ops`, voice in and out with the native plugin, both languages, quality tiers, tests and Android builds.

Defects found:

| Subject | Finding | Item |
|---|---|---|
| Walls, rails, machines | Solid already. All triangles of the three worlds were drawn at run time and compared with the walking grids between 0.45 m and 1.6 m above the floor. Missing were only the drill string at the well centre (site and jack-up) and three sign posts of the site. | 1h.1 |
| People, vehicles, loads on a crane | Not solid. People and vehicles followed their curves whatever was in the way, through each other and through the player. | 1h.1 |
| Rounds of two people | The round on the jack-up led through a hatch and that on the platform along the edge of a steel frame. | 1h.1 |
| Geology | Opens from the start page, from a search result and from the card of the seabed only. In the running simulator no button leads there. | 1h.2 |
| Jack-up and platform | About 180 m apart. The jack-up drills beside its own hull; its cantilever reaches no platform. | 1h.3 |
| People | One stiff model in five parts, one more detailed figure near the camera, no skeleton. | 1h.5 |

## 2. Collision (1h.1)

- `src/nav/bodies.js`: what moves or was put there later is an upright post or an upright turned box with a height. A list of some twenty bodies, no physics engine.
- `src/nav/walker.js`: the player is pushed out along the surface and slides past. When there is no room between a body and a wall, the player stays where they were. Without the list the walker moves exactly as before, so the add-on is not touched.
- `src/nav/traffic.js`: people on a round look 2.1 m ahead, go around what stands there, wait for what drives, and come to rest in a standing pose instead of freezing in a step. A vehicle looks along its own way, slows down, stops about 2.4 m in front of anybody and drives on when the way is free. It never drives into somebody who steps in front of the wheels.
- The same rules hold on the site, on the jack-up and on the platform. Loads that the crane carries or has put down are solid too.
- On foot the page says in both languages that a vehicle waits (with a short horn when the sound is on) or that a load hangs overhead.
- The camera behind the shoulder no longer ends inside a vehicle.

**Not done here:** the people of the vessel cannot be met on foot, since nobody can walk there. Hands do not touch anything yet (1h.4).

**Checked.** All of it by programs, nothing on a phone yet.

| Check | Result |
|---|---|
| `npm test` | 1458 passed in 45 files, 15 of them new (`test/traffic.test.js`): among other things a quarter of an hour on every installation without anybody inside anybody, with everybody getting on |
| `npm run test:outbreak` | 173 passed in 13 files, unchanged |
| `node tools/check_editions.mjs` | the normal build contains nothing of the add-on; the add-on adds 1477.6 kB as before |
| Browser, new: `check_traffic.cjs` | site on a phone screen 7 checks, sea on a desktop screen 5: a person and a vehicle are walked into, the pickup stops and waits |
| Browser, existing: exploration, environments, geology, offshore on all four tiers | 264 checks, no failure |
| Add-on in the browser | 30 runs through all three chapters on a phone and a desktop screen, 649 checks, no failure |
| Web build | 38.77 MB (38.76 MB before) |
| Cost per frame | about 0.1 ms for people and vehicles of the site, measured in Node on the build machine; not a phone value |

## 3. Geology that can be found (1h.2)

**Why it was hard to find.** Nothing was broken: the block, the bit in the rock and the samples loaded and worked. But in the running simulator no button led there, the
wellbore cutaway was a second, separate picture with rocks of its own that did not match the block, and nothing said which of the pictures shows a region and which one well.

**What changed.** No second geology was built; the parts of Stage 1f and 1g.7 are used further.

- A button "Geology" («Геология») stays in sight on land, at sea and on foot. It is out of the way during a tour, a game or an exercise.
- One switch leads through four depths: **Region** (a piece of ground 3.2 km wide and 2.3 km deep), **Wellbore** (one well cut open, not to scale), **Bit** (about a metre of rock) and
  **Samples**. A line under the switch always says what the picture shows and whether it is to scale. The depth is kept from one to the next.
- **Wellbore** (`src/scene/subsurface.js`) now takes its rocks and depths from the geological model (`src/geo/model.js`) and looks like the block. Casing, cement, open hole, drill pipe,
  drill collars, bit, annulus, mud and cuttings are named, can be tapped and are explained. A slider moves the bit; "Drill" goes on from there. New rock is announced; below the depth of
  the casing shoe the hole becomes narrower and the casing appears.
- **Region**: the casing with its shoe, the heavy pipes above the bit, and the planned path beside the actual one. One can ride down the well.
- The cards of the wellhead, the preventers, the drill string and the annulus lead into the well. The helper understands "show me the wellbore" and «покажи ствол скважины».
- At sea everything counts from the seabed, as before.

Depths, casing depth, planned path and rocks are invented for this picture (Class C). No real field, no survey and no casing design stands behind them.

![At sea](modern-1h/1h2-sea.jpg)

![Phone](modern-1h/1h2-phone.jpg)

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1471 passed in 46 files, 13 of them new (`test/wellInside.test.js`) |
| `check_geology.cjs`, extended | land 49 and sea 53 checks, each on a phone and a desktop screen, both languages: no failure |
| `check_languages.cjs` | the geology screens in both languages without missing or cut texts |
| Browser, existing: exploration, environments, offshore, walking | no failure |
| Web build | 38.80 MB (38.77 MB before) |
| Add-on | `npm run test:outbreak` 173 passed; `check_editions.mjs`: nothing of it in the normal build, 1477.6 kB as before |
