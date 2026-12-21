# Prototype 0.4 — Visual Benchmark: build & performance-budget report

Status: **Implemented — awaiting Project Owner device test** (ROADMAP Stage 1).
Engineering status of all geometry and values: **ILLUSTRATIVE (Class C)**. This is educational
prototype software, not a validated engineering model and not operational guidance.

## 1. What changed versus Prototype 0.3

| Area | Prototype 0.3 | Prototype 0.4 |
|---|---|---|
| Rig geometry | ~25 coloured boxes/cylinders built in JS | Generated in Blender (`tools/blender/build_rig.py`) and loaded as glTF: box-girder substructure with X-bracing, drill floor, rotary table, drawworks, driller's cabin, doghouse, BOP stack and cellar, tapered lattice mast with racking board, setback stands, crown, ladder, raising struts, V-door ramp, catwalk, two pipe racks, stairs, three mud tanks with agitators/walkways/rails, shale shaker, two triplex mud-pump skids (power end, crosshead section, 3-module fluid end, pulsation dampener, AC motor, belt guard), suction/discharge/return piping, standpipe and gooseneck, power containers, fuel tank, BOP control unit, light towers |
| Moving parts | Two box "pistons", sinusoidal block | 6 piston rods (2 pumps × 3, 120° phase) driven by `strokesExact`; top drive + travelling block; drill pipe and drill lines follow the top drive |
| Materials | Flat `MeshStandardMaterial` colours | PBR: CC0 texture sets (detail, normal, AO/roughness/metalness) assigned by material name; tinted paints |
| Lighting | Hemisphere + sun | HDRI sky as background and image-based lighting, ACES tone mapping, sRGB output, soft shadows |
| Environment | Flat colour plane | Textured desert ground, gravel pad, fog matched to the sky, CC0 props (drums, crates, extinguishers, gas bottles) |
| Flow display | 60 particles on a loose loop | 80–160 markers following the modelled pipework (tanks → pump → discharge → standpipe → hose → top drive → string → bell nipple → flowline → shaker) |
| Performance | none | Quality tiers + adaptive resolution + on-screen FPS indicator |

The simulation kernel (`src/sim/*`) is unchanged. The scene only reads the snapshot
(`flowInGpm`, `flowOutGpm`, `strokesExact`). All DOM ids and `window.__USE_DIAG` fields used by the
Android smoke test are preserved; `__USE_DIAG` gains `assets`, `sky` and `perf`.

## 2. Quality tiers

| Tier | Selected when | Max pixel ratio | Shadow map | Shadow filter | Anisotropy | Flow markers |
|---|---|---|---|---|---|---|
| high | desktop browsers | 2.0 | 4096 | PCF soft | ≤ 8 | 160 |
| medium | phones / small screens | 1.5 | 2048 | PCF soft | ≤ 4 | 120 |
| low | `?quality=low` only | 1.0 | 1024 | PCF | ≤ 2 | 80 |
| minimal | software WebGL detected (SwiftShader / llvmpipe, e.g. Android emulator) | 1.0 | off | — | 1 | 40, capped at 8 FPS |

Override: append `?quality=high|medium|low|minimal` to the URL (web build). Adaptive resolution lowers the
pixel ratio in 0.25 steps (minimum 1.0) if the frame rate stays below 28 FPS for 4 s.
The current FPS, tier and pixel ratio are shown in the top-left corner.

## 3. Asset budget (measured on the built files)

| Item | Size | Notes |
|---|---|---|
| `models/rig_main.glb` | 1.98 MB | 36.7 k triangles, 34 meshes (merged by material) |
| `models/top_drive.glb` | 0.06 MB | 1.1 k triangles |
| `textures/` (7 sets × 3 maps, 1024 px JPEG) | 5.2 MB | shared by all meshes |
| `env/sky_1k.hdr` | 1.4 MB | equirectangular, 1024 × 512 |
| `props/` (7 GLB, textures 512 px, decimated to ≈ 1.5 k triangles each) | 2.0 MB | 22 placed instances |
| **Total added to the web/APK payload** | **≈ 10.6 MB** | uncompressed |

## 4. Render statistics (measured)

Measured with headless Chromium using **SwiftShader software WebGL** (no GPU) in the build
container on 2026-12-18, `?quality=medium`, free-play mode with the pump running:

| Viewport | Draw calls / frame | Triangles / frame (incl. shadow pass) |
|---|---|---|
| Desktop 1280 × 800 | 96 | ≈ 82 k |
| Phone 412 × 915 (portrait) | 90 | ≈ 79 k |

**Correction (22 Dec 2026, Stage 1b.1b):** the column heading "incl. shadow pass" is wrong. three.js
r170 resets `renderer.info` after the shadow-map pass, so these values are the main pass only. The
shadow pass is now counted separately; see `BENCHMARK-0.5.md` §1 and §3.4. The values themselves are
unchanged.

Before prop decimation the same views were ≈ 197 k / 135 k triangles: the seven CC0 props
alone contributed ≈ 147 k triangles, four times the whole rig.

Frame rates measured in SwiftShader (4–8 FPS) are **CPU software rendering and are not
representative** of any phone or desktop GPU. Real-device frame rate has **not** been measured yet.

## 5. Acceptance check (Stage 1)

| Criterion | Result |
|---|---|
| Unit tests (`npm test`) | 36 / 36 passed locally (31 simulation + 5 quality-tier) |
| Production build (`npm run build`) | passed locally |
| Scene loads all assets without errors (desktop + phone viewports) | passed in headless Chromium (`assets: ready`, `sky: ready`, no page errors) |
| Android debug APK build + emulator smoke test | see CI run on the pull request; the smoke test now also waits for and asserts `assets: ready` inside the APK |
| ≥ 30 FPS overview on the Project Owner's phone | **pending — owner device test requested** |
| Visual quality accepted by the Project Owner | **pending** |

## 6. Screenshots

Software-rendered (SwiftShader) captures; colours and shadows match GPU output, smoothness does not.

| | |
|---|---|
| ![overview](benchmark-0.4/close-overview.jpg) | ![pumps](benchmark-0.4/close-pumps.jpg) |
| ![rotary](benchmark-0.4/close-rotary.jpg) | ![floor](benchmark-0.4/close-floor.jpg) |
| ![tanks](benchmark-0.4/close-tanks.jpg) | ![desktop UI](benchmark-0.4/desktop-freeplay.jpg) |
| ![phone UI](benchmark-0.4/phone-freeplay.jpg) | ![phone scene](benchmark-0.4/phone-scene.jpg) |

## 7. Known limitations / next steps

- No screen-space ambient occlusion or post-processing yet (kept out for mobile cost); contact
  shading relies on shadow maps and texture AO.
- Paint and floor textures use world-space box projection; seams are visible on some cylinders.
- Racking-board fingers, pipe handling, iron roughneck and BOP hydraulic lines are not modelled.
- Engineering-panel screens comparable to the reference images (hook load, torque, pressures,
  block position) belong to Stage 5 (Driller workflow) and are not part of this benchmark.
- Texture compression (KTX2/Basis) and mesh compression (Draco/meshopt) are not used yet; if
  APK size or load time is a problem on the device, they are the first optimisation candidates.

## 8. Reproducing the assets

```
# geometry (Blender 4.x/5.x Python, e.g. `pip install bpy` in a venv)
python -I tools/blender/build_rig.py public/assets3d/models
# CC0 textures (download the sets listed in assets/LICENSES.md, 1k JPG, into <src>/<id>/{diff,nor,arm}.jpg)
python tools/prepare_textures.py <src> public/assets3d/textures
# CC0 props (1k glTF from Poly Haven into <src>/<id>/)
python -I tools/blender/prepare_props.py <src> public/assets3d/props 512
```
