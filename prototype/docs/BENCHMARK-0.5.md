# Prototype 0.5 — Realism pass (ROADMAP Stage 1b): build & performance-budget report

Status: **in progress.** Each Stage 1b item adds a section with measured numbers.
Engineering status of all geometry and placements: **ILLUSTRATIVE (Class C)**. This is
educational prototype software, not a validated engineering model and not operational guidance.
Presentation layer only: nothing in Stage 1b reads or changes simulation values.

Budget target (ROADMAP Stage 1b): stable **60 FPS** on the Project Owner's phone (Redmi Note 13 Pro+,
tier `medium`), about **300–500 k triangles per frame** (an estimate to be confirmed by the device
test in item 1b.6).

## 1. How the numbers are measured

- Production build served with `vite preview`; probe: [`tools/measure_scene.cjs`](../tools/measure_scene.cjs)
  (Playwright + headless Chromium 158).
- The build container has **no GPU**: WebGL runs in software (ANGLE → Mesa **llvmpipe**).
  Draw calls and triangles are renderer-independent and valid; frame rates are **not**
  representative of any phone or desktop GPU and are not reported.
- "Per frame" values are `renderer.info.render` for one frame and **include the shadow-map pass**.
- Desktop 1280 × 800 and phone 412 × 915 (portrait), `?quality=medium`, Free Play, pump running
  (the same method as `BENCHMARK-0.4.md`; the 0.4 baseline below was re-measured, not copied).
- Close-ups: 1280 × 800, `?quality=high`, UI hidden, fixed `?cam=` viewpoints listed in the probe.

## 2. Item 1b.1a — mud-system pipework detail and instancing base

### 2.1 What changed

| Area | Before (develop @ 9b023b3) | After (1b.1a) |
|---|---|---|
| Fittings | none (pipes ended in plain collars) | **48 instanced fittings**: gate valves with handwheels, butterfly valves with levers, small ball valves, bolted flange pairs (8 studs + nuts), hammer (wing) unions, pipe stands with U-bolts, back-connection pressure gauges |
| Suction side | tank outlet stubs 6 m away from the lines they should feed | stubs aligned with the suction lines (tank 1, the shaker tank, has none); outlet flange + butterfly valve on each tank outlet and each pump suction; four H-frame stands under the header |
| Discharge side | three plain blocks under the ground run | riser gate valve on each pump, outlet flanges, hammer unions along the run, nine pipe stands, ground isolation valve, gauge on the riser, standpipe valve at floor level, gauge on the standpipe facing the driller's cabin |
| New small lines (static) | — | equalizer lines with butterfly valves between adjacent tanks; mud-gun lines on tanks 2 and 3 (feed riser, supports, two guns each, ball valves); mixing hopper with sack table and mixing line into tank 3 |
| Return | plain flowline | bolted flange at the bell nipple |
| Runtime | — | `src/scene/details.js`: validates `rig_details.json` and draws every `<kit>__<material>` mesh as **one `THREE.InstancedMesh`** |

How it is built: `tools/blender/build_rig.py` now also writes `detail_kit.glb` (each part once, at the
origin; local +X = pipe axis, +Y = stem/handle) and `rig_details.json` (schema `use.rig-details/1`,
units m, Class C; placements `[x, y, z, qx, qy, qz, qw, scale]`, the scale fits the part to the line
radius). The draw-call cost is fixed by the number of kit meshes (13), not by the number of fittings,
so items 1b.1b–1b.1d can add more placements of the same parts without new draw calls.
`window.__USE_DIAG.details` reports `{ kits, instances, drawCalls, triangles, missing }`.

### 2.2 Kit parts (from `rig_details.json`)

All shapes are generic and illustrative. They do not represent any manufacturer's design, pressure
rating, size class or standard.

| Kit part | Description | Nominal pipe radius at scale 1 (m) | Triangles / instance | Instances | Triangles drawn (one pass) | Casts shadow |
|---|---|---|---|---|---|---|
| `valve_gate` | flanged gate valve, rising stem + handwheel | 0.10 | 1 114 | 4 | 4 456 | yes |
| `valve_butterfly` | wafer butterfly valve between flanges, lever | 0.18 | 764 | 7 | 5 348 | yes |
| `valve_ball` | small threaded ball valve, lever | 0.05 | 200 | 6 | 1 200 | no |
| `flange_bolted` | bolted flange pair, 8 studs + nuts | 0.10 | 698 | 9 | 6 282 | yes |
| `union_hammer` | wing (hammer) union, 3 lugs | 0.10 | 216 | 7 | 1 512 | yes |
| `support_low` | pipe stand, pipe centre 0.30 m above grade | 0.10 | 160 | 9 | 1 440 | yes |
| `support_mid` | H-frame pipe stand, pipe centre 0.62 m above grade | 0.18 | 172 | 4 | 688 | yes |
| `gauge` | back-connection pressure gauge (no live reading) | 0.10 | 196 | 2 | 392 | no |
| **Total** | 8 parts, 13 meshes / draw calls, 5 materials | | 3 520 in the file | **48** | **21 318** | |

### 2.3 Asset budget (measured on the built files)

| File in `public/assets3d/models/` | Before | After | Change |
|---|---|---|---|
| `rig_main.glb` | 1.98 MB, 36 734 triangles, 34 meshes | 2.03 MB, 37 970 triangles, 34 meshes | +0.06 MB, +1 236 triangles (new small lines; three blocks removed) |
| `detail_kit.glb` | — | 0.19 MB, 3 520 triangles, 13 meshes | new |
| `rig_details.json` | — | 4.4 kB, 48 placements | new |
| **Web/APK payload** | ≈ 10.6 MB | **≈ 10.85 MB** | **+0.25 MB** |

### 2.4 Render statistics (measured 2026-12-19, software WebGL, see §1)

| View | Draw calls before → after | Triangles / frame before → after |
|---|---|---|
| Desktop 1280 × 800, medium, Free Play | 96 → **109** | 81 540 → **104 094** |
| Phone 412 × 915, medium, Free Play | 85 → **98** | 74 100 → **96 654** |
| Close-up: pumps (high) | 47 → 60 | 47 348 → 69 902 |
| Close-up: suction manifold (high) | 40 → 51 | 48 220 → 70 382 |
| Close-up: standpipe / drill floor (high) | 50 → 61 | 49 961 → 71 315 |
| Close-up: discharge ground run (high) | 31 → 42 | 38 876 → 60 654 |
| Close-up: mixing hopper / tank 3 (high) | 55 → 66 | 57 170 → 79 332 |

Result: +11 to +13 draw calls and about +22 k triangles per frame (both passes), regardless of the
view. The phone view stays at about **97 k triangles**, well inside the 300–500 k estimate. Software
WebGL with the auto-selected `minimal` tier (as in the Android emulator) also loaded all 48
instances without page errors (`assets: ready`, `details.missing: []`).

### 2.5 Acceptance check (1b.1a)

| Criterion | Result |
|---|---|
| Unit tests (`npm test`) | **44 / 44 passed** locally (36 existing + 8 new in `test/details.test.js`: manifest validity and Class C label, every placed part present in the GLB, no `Line_*` materials in the kit, malformed-manifest rejection, placement maths, instancing build) |
| Production build (`npm run build`) | passed locally |
| Assets load in headless Chromium (desktop, phone, `minimal` tier) | passed: `assets: ready`, `sky: ready`, no page or console errors |
| Draw calls stay low with instancing | 13 draw calls for 48 fittings (one per kit mesh) |
| Android debug APK + emulator smoke test | see the CI run on the pull request; the first run hit a pre-existing UI-stall failure, analysed and addressed in §2.8 |
| 60 FPS on the Project Owner's phone | **not measured** — owner device test is item 1b.6 |

### 2.6 Screenshots (software-rendered; colours and shadows match GPU output, smoothness does not)

| Before | After |
|---|---|
| ![suction before](benchmark-0.5/1b1a-before-suction.jpg) | ![suction after](benchmark-0.5/1b1a-after-suction.jpg) |
| ![pumps before](benchmark-0.5/1b1a-before-pumps.jpg) | ![pumps after](benchmark-0.5/1b1a-after-pumps.jpg) |

| After: standpipe valve and gauge | After: discharge ground run | After: mixing hopper |
|---|---|---|
| ![standpipe](benchmark-0.5/1b1a-after-standpipe.jpg) | ![ground run](benchmark-0.5/1b1a-after-groundrun.jpg) | ![hopper](benchmark-0.5/1b1a-after-hopper.jpg) |

### 2.7 Known limitations

- Valves and gauges are **visual only**: all valves are drawn open, gauges show no reading, nothing is
  connected to the simulation. If valve states are needed later they must come from the kernel /
  equipment model (Stage 2+), not from the scene.
- Instances are culled as one group per kit mesh (combined bounding sphere), and there is no
  distance LOD for small parts (studs, nuts). Fine at 48 instances; revisit if 1b.1b–1b.1d push the
  phone above budget (options: per-tier detail switch, simplified far LOD).
- The mixing hopper has no mixing pump or supply line; mud-gun nozzles are not modelled below the
  tank grating.
- `bpy` writes GLB files that are not byte-identical between runs (same geometry and triangle
  counts); diffs of the binary assets are expected after a rebuild.

### 2.8 CI finding: UI-thread stalls on the software-rendered emulator

- **Symptom.** The Android emulator smoke test failed on the first push of this item with
  `evaluateJavascript timed out` (no answer from the page within 10 s) right after a tap.
- **Not new.** The same job failed the same way on `develop` before this item: push run 50289290676,
  same prototype content as the green PR #24 run.
- **Two causes found.**
  1. The CC0 props loaded *after* `assets: 'ready'`. Their first draw, like any first use of a shader
     program or texture, is synchronous in WebGL. On software GL this can block the page for seconds,
     and it could land in the middle of the touch steps.
  2. The test's polling loops were meant to ignore a failed poll (`catch (Exception)`), but `fail()`
     throws `AssertionError`, which that catch does not catch. So one stall over 10 s anywhere failed
     the run.
- **Changes.**
  - **App (`src/scene/rig.js`).** The rig stays hidden until main assets, props and sky are all loaded.
    `warmUp()` then uploads textures one per frame, runs `renderer.compileAsync`, reveals the rig and
    renders two frames. Only after that does `__USE_DIAG.assets` become `'ready'`; the time taken is in
    `__USE_DIAG.warmupMs`.
  - **Diagnostics (`src/main.js`).** `__USE_DIAG.maxFrameGapMs` and `stalls` (frame gaps over 2 s) record
    UI-thread stalls.
  - **Harness (`AppSmokeTest`).** A poll that times out now counts as "not yet" within the step's
    unchanged 30 s timeout. A single read may wait 30 s. Failures include the diag JSON, and the end of
    the test reports it in the instrumentation output (CI log).
  - All assertions are unchanged.
- **Local check** (headless Chromium, software GL, CPU throttled ×6).
  - The longest main-thread task after `ready` was about 0.5 s, the same as the base.
  - The warm-up took 2.2–5 s before `ready`.
  - Draw calls and triangles are unchanged from §2.4.
  - The emulator itself cannot run in the build container, so the size of its stalls is taken from the
    CI log.

### 2.9 Reproducing

```
# geometry + detail kit + placements (Blender 5.x Python, e.g. `pip install bpy` in a venv)
python -I tools/blender/build_rig.py public/assets3d/models
npm test && npm run build
npx vite preview --port 4173 &
node tools/measure_scene.cjs http://localhost:4173/ out after --shots   # needs Playwright + Chromium
```
