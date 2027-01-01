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
| benchmark: the pump bay of the process deck (lamps with real shadows, the bay mirrored by paint and metal) | `lighting.js`, views `bench_*` in `tools/views.cjs` |
| sharper picture on phones (`setPicture`, given back step by step if too slow) | `index.js` → `src/scene/shell.js` |
| the light of the platform at night: every lamp, its shadows and the light thrown back, worked out by Cycles and drawn by the game in place of its estimate | `blender/bake.py` → `out/` (`platform_main.glb` with a second UV set, `bake_*.webp`), `baked.js` |
| the light of all other rooms worked out by Cycles, with and without power; their duvets dropped by Blender's cloth, pillows and curtains built again (the game notes where they are: `mark` in `place/mesh.js`) | `tools/rooms_export.mjs`, `blender/rooms.py`, `blender/cloth.py` → `out/` (`rooms_*.bin`, `rooms_*.webp`), `rooms.js` |
| cabin 03 built again in full detail (wood, cloth let fall by Blender, curtains, its own surfaces), its light worked out by Cycles with and without power | `tools/cabin_spec.mjs`, `blender/cabin.py`, `blender/textures.py`, `blender/packing.py` → `out/` (`cabin.glb`, `cabin_*.webp`), `cabin.js` |
| painted-steel pictures (slopes, roughness, wear, chips, grime) | `blender/build.py` → `out/`, full size in the artifact |
| added pipework, trays, fittings | `blender/structure.py` → `out/` |
| the picture as a film camera takes it: lamps glow into the air, calmer colours, darker corners, fine grain (medium and high tier; drawn as before again if the device stays too slow) | `cinema.js`, `setPost` in `src/scene/shell.js` |
| the lit mist round every lamp of the platform at night, and damper night air | `air.js`, `index.js` (`moonlight`) |
| pictures of both editions in the game | `tools/shots.cjs`, `tools/compare.py` |
| everything on GitHub | `.github/workflows/outbreak-realism.yml` |

Local (bpy 4.5.3), before the build: `python -I blender/build.py out` and
`python -I blender/machines.py ../../../public/assets3d out <master folder>`; without `out/` the edition
looks like the normal game. No AI service is called by any of these scripts.

Three levels: master (kept whole, artifact only), high (medium and high tier of the game) and mobile (low tier).

Size: the edition is far beyond the 1.5 MB that the game may add; the owner lifted that limit for this experimental
edition only. Shipping it needs the owner's decision.
