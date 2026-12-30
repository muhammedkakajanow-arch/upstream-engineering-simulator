# OUTBREAK realism edition (opt-in)

`npm run build:outbreak-realism` → `dist-outbreak-realism/`. Not an approved edition: the normal application and
`build:outbreak` hold none of it. ILLUSTRATIVE (Class C) looks.

| What | Where |
|---|---|
| surfaces in the game (paint, rust, dirt, water, corners, trim) | `surface.js`, `index.js` |
| detail picture and rounded machine parts | `blender/build.py` → `out/` (not committed) |
| pictures of both editions in the game | `tools/shots.cjs`, `tools/compare.py` |
| everything on GitHub | `.github/workflows/outbreak-realism.yml` |

Local: `python -I blender/build.py ../../public/assets3d out` (bpy 4.5.3) before the build; without `out/` the edition
looks like the normal game. No AI service is called by any of these scripts.

Size: the edition is about 0.8 MB larger than `build:outbreak`, which is beyond the 1.5 MB that the game may add.
Shipping it needs the owner's decision.
