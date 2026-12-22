---
name: ues-3d-asset-pipeline
description: Working rules for the simulator's 3D assets - Blender Python (bpy) generation, geometry, PBR materials, GLB export, Three.js integration, instancing, render budgets and asset licences. Use when changing rig geometry, materials, lighting, props or scene code.
---
# 3D asset pipeline

Flow: `prototype/tools/blender/build_rig.py` → GLB and JSON in `prototype/public/assets3d/models/` → `prototype/src/scene/`.

## Decide first
| Change | Where |
|---|---|
| New or changed static geometry | a `build_*` function in `build_rig.py` |
| A part that repeats | kit part `<kit>__<material>` plus `place()` in `build_rig.py`; drawn by `src/scene/details.js` |
| Colour, wear, stains, signs | runtime code: `rig.js`, `weathering.js`, `markings.js` (no rebuild needed) |
| Motion | runtime animation of a named node; purely visual |

Change runtime code instead of regenerating GLB files whenever that is enough. Build commands, conventions and the budget table are in [references/build-and-budgets.md](references/build-and-budgets.md). Read it before you rebuild or measure.

## Geometry
- Use the existing helpers (`box`, `cyl`, `beam`, `rod`, `pipe`, `ring`, `rail`). They take three.js coordinates: metres, y up.
- Spend triangles on silhouettes the player sees. Small round parts need few segments. Leave out faces nobody can see.
- Parts must connect: check pipe ends, supports and clearances in a close-up. Earlier errors were stubs 6 m from their line and props inside a tank.
- Keep node names stable. The runtime and tests look them up.

## Materials
- Reuse a material from `MATS`. Each new one adds draw calls. The runtime picks textures by name prefix (`Paint_`, …).
- Metalness is near 0 or near 1. Show wear through roughness and masks, not baked shadows.
- Weathering runs on tiers `high` and `medium` only. It costs two extra texture reads per pixel, which draw-call counts do not show.

## Three.js
- One `InstancedMesh` per kit mesh: cost follows the number of kit meshes, not the number of placements.
- Assets must be loaded and warmed up before `__USE_DIAG.assets` becomes `'ready'`. A late first draw stalls the page and breaks the emulator test.
- Avoid new lights and shadow casters. Use emissive surfaces for lamps. Small parts do not cast shadows.
- Every feature needs a defined behaviour on tiers `high`, `medium`, `low` and `minimal`.
- Scene code reads simulation snapshots and never changes them.

## Budget
Target: stable 60 FPS on the owner's phone (tier `medium`), about 300–500 k triangles per frame. That range is an estimate until item 1b.6 measures it. Record before/after numbers in `prototype/docs/BENCHMARK-0.5.md`, main and shadow pass separately.

## Licences and class
- CC0 1.0 or equivalent only. Before you add a file, add its row to `prototype/assets/LICENSES.md`: file, asset, URL, licence, changes.
- No paid, branded or "free for personal use" assets.
- All shapes and sizes are ILLUSTRATIVE (Class C). Never present one as a real specification.

## Done when
- `npm test` and `npm run build` pass. `test/details.test.js` checks the manifest and the GLB.
- Desktop and phone load with no console errors, `assets: ready` and `details.missing: []`.
- Numbers, limitations and at most a few useful close-ups are in the benchmark report.
