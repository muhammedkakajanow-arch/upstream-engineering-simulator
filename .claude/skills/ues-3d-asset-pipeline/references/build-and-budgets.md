# Build commands, conventions and budgets

## Rebuild geometry
bpy is not a project dependency. Install it in a virtual environment outside the repository:
```bash
python3 -m venv <scratch>/bpy && <scratch>/bpy/bin/pip install bpy
cd prototype
<scratch>/bpy/bin/python -I tools/blender/build_rig.py public/assets3d/models
# with full Blender:  blender -b -P tools/blender/build_rig.py -- public/assets3d/models
```
The bpy wheel needs a matching Python version. If no wheel fits, report that instead of changing the script.

Outputs: `rig_main.glb` (static rig and named nodes), `top_drive.glb` (moved at runtime), `detail_kit.glb` (each part once, at the origin), `rig_details.json` (placements, schema `use.rig-details/1`), `rig_layout.json` (flow path and hose ends).

- GLB files are not byte-identical between runs. Compare triangle and mesh counts, not bytes.
- Rebuild into a scratch folder first, compare, then copy. Do not commit a rebuild that changes nothing.
- Placements are `[x, y, z, qx, qy, qz, qw, scale]`. In kit parts, local +X is the pipe axis and +Y the stem or handle.
- Props: `prepare_props.py <src> <out> [px=512]`, about 1.5 k triangles each, textures 512 px.

## Measure
```bash
npm run build && npx vite preview --port 4173 &
node tools/measure_scene.cjs http://localhost:4173/ <outDir> after --shots pumps,suction
```
Needs Playwright with Chromium (preinstalled in the cloud container, not a project dependency). `--shots` without names renders every view and is slow, so name the views. Stop the preview server you started.

`renderer.info` covers the main pass only. The shadow pass is in `__USE_DIAG.perf.shadowCalls` and `shadowTriangles`.

## Last measured values (22 Dec 2026, item 1b.2, tier `medium`, Free Play, pump on)
| View | Draw calls | Triangles |
|---|---|---|
| Desktop, main pass | 126 | 170 672 |
| Phone, main pass | 115 | 163 232 |
| Shadow pass | 100 | 149 070 |

Newer numbers in `prototype/docs/BENCHMARK-0.5.md` replace this table. Device frame rate with weathering is not measured yet (item 1b.6).

## Quality tiers
Defined in `QUALITY_TIERS` in `src/scene/rig.js`; force one with `?quality=high|medium|low|minimal`. Phones get `medium`. Software WebGL gets `minimal` (8 FPS cap, no shadows). Fixed camera: `?cam=px,py,pz,tx,ty,tz`.
