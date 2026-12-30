# OUTBREAK realism edition (opt-in)

`npm run build:outbreak-realism` → `dist-outbreak-realism/`. Not an approved edition: the normal application and
`build:outbreak` hold none of it. ILLUSTRATIVE (Class C) looks.

| What | Where |
|---|---|
| surfaces in the game (paint, rust, dirt, water, corners, trim) | `surface.js`, `index.js` |
| surface detail picture | `blender/build.py` → `out/` (not committed) |
| pumps, valves, wellheads, generators, coolers, drums, built again in detail | `blender/machines.py` (with `lib.py`) → `out/` |
| belts, radios, gas detectors, helmet straps, cloth weave, longer reach of the finer figures | `people.js` |
| night sky, moon and horizon | `index.js` (`moonlight`) |
| added pipework, trays, fittings | `blender/structure.py` → `out/` |
| pictures of both editions in the game | `tools/shots.cjs`, `tools/compare.py` |
| everything on GitHub | `.github/workflows/outbreak-realism.yml` |

Local (bpy 4.5.3), before the build: `python -I blender/build.py out` and
`python -I blender/machines.py ../../../public/assets3d out <master folder>`; without `out/` the edition
looks like the normal game. No AI service is called by any of these scripts.

Three levels: master (kept whole, artifact only), high (medium and high tier of the game) and mobile (low tier).

Size: the edition is far beyond the 1.5 MB that the game may add; the owner lifted that limit for this experimental
edition only. Shipping it needs the owner's decision.
