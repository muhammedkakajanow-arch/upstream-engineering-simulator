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
