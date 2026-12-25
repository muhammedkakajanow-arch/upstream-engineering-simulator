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
- "Per frame" values are `renderer.info.render` for one frame. **Correction (22 Dec 2026, item 1b.1b):**
  this line said until now that these values include the shadow-map pass. They do not: three.js r170
  resets `renderer.info` *after* the shadow-map pass (`WebGLRenderer.render`), so `calls` and
  `triangles` cover the main pass only. That applies to every number in §2.4 and in `BENCHMARK-0.4.md`.
  Since 1b.1b, `rig.js` counts the shadow pass separately (`__USE_DIAG.perf.shadowCalls`,
  `shadowTriangles`); §3.4 reports both passes.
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

## 3. Item 1b.1b — power and lighting

### 3.1 What changed

| Area | Before (develop @ 4b9534e) | After (1b.1b) |
|---|---|---|
| Cabling | one flat dark channel on the ground (VFD house → 3.5 m short of the substructure) | **61 instanced ladder cable-tray segments** with a cable bundle, on **47 T-post stands**, in 11 runs (below) |
| Route A | — | VFD house east end → along the power area → substructure west face → **vertical riser** to the underside of the drill floor (drawworks side); the 0.4 channel is removed |
| Route B | — | VFD house south side → between tank 3 and the fuel tank → past mud pump 1 → between the pumps; a junction box on a post at each pump skid and a cable to each motor terminal box |
| Route C | — | along the north side of the mud tanks; a local junction box on the tank wall at each agitator (5) and at the shaker, with a cable up the wall and over the rim to each motor |
| Route D | — | along the east ends of the three generator houses into route A; a junction box and a cable on each generator house |
| Fuel | fuel tank only | **supply and return lines** (pair, on sleepers) from the fuel tank to the west end of each generator house; ball valves at the tank and on each supply branch |
| Water | none | generic **water tank** (horizontal, on saddles) south of the fuel tank; **water line** with flange, gate valve, sleepers and a ball valve, up over the south wall of tank 3 |
| Lighting | two trailer light towers | **29 floodlight heads**: 10 on the mast (8 inside the legs at two levels, 2 under the racking board), 4 under the drill floor aimed at the BOP stack, 3 on the doghouse and driller's-cabin roofs, and 12 on **four new 10 m light poles** (mud pumps, mud tanks, fuel / power area, pipe racks) |
| Junction boxes | none | **15** (generators 3, mud pumps 2, agitators and shaker 6, light poles 4) |
| Diagnostics | — | `__USE_DIAG.perf.shadowCalls` / `shadowTriangles` (§1); `__USE_DIAG.maxFrameGapAt` = `{ atMs, step, assets }` of the longest UI-thread stall (follow-up from the 1b.1a CI finding, §2.8) |

How it is built: `build_kit_power()` in `tools/blender/build_rig.py` adds four parts to `detail_kit.glb`;
`build_power_lighting()` records their placements in `rig_details.json` and adds the one-off geometry
(poles, small lines, cables, water tank, riser brackets) to `rig_main.glb`. `tray_run()` fills each
run with 2.0 m segments at a uniform scale between 0.8 and 1.25 (actual range 0.97–1.05), so segments
abut without gaps, and places a stand about every 2.6 m, never within 0.45 m of a pipe crossing under
the tray. Pipe-fitting parts keep `nominalPipeRadius`; the four new parts are not pipe fittings and
have `nominalPipeRadius: null`, with their size at scale 1 stated in `description`.

### 3.2 New kit parts (from `rig_details.json`)

All shapes are generic and illustrative. They do not represent any manufacturer's product, rating,
size class, cable schedule or standard. The floodlights are **emissive surfaces only**: no light
sources were added, so they do not light the scene and cost no shading time.

| Kit part | Description (size at scale 1) | Triangles / instance | Instances | Triangles drawn (main pass) | Casts shadow |
|---|---|---|---|---|---|
| `cable_tray` | ladder tray segment 2.0 m × 0.6 m with 7 cables | 244 | 61 | 14 884 | yes |
| `tray_stand` | T-post stand, tray rung plane 0.55 m above grade | 84 | 47 | 3 948 | yes |
| `junction_box` | wall-mounted box 0.40 × 0.50 × 0.20 m, 3 cable glands | 152 | 15 | 2 280 | no |
| `floodlight` | floodlight head 0.42 m wide on a yoke, emissive lens | 164 | 29 | 4 756 | no |
| **New parts** | 4 parts, **7 meshes / draw calls** | 644 in the file | **152** | **25 868** | |
| 1b.1a parts reused | `valve_gate` +1, `valve_ball` +6, `flange_bolted` +1, `support_low` +19 (fuel and water lines) | — | +27 | +6 052 | as in §2.2 |

The whole kit now has 12 parts, 20 meshes and 227 placements (`__USE_DIAG.details`:
`{ kits: 12, instances: 227, drawCalls: 20, triangles: 53 238, missing: [] }`).

### 3.3 Asset budget (measured on the built files)

| File | Before | After | Change |
|---|---|---|---|
| `models/rig_main.glb` | 2 034 620 B, 37 970 triangles, 34 meshes | 2 380 000 B, 46 418 triangles, 34 meshes | +345 kB, +8 448 triangles, no new mesh (only materials already in the file) |
| `models/detail_kit.glb` | 190 960 B, 3 520 triangles, 13 meshes | 239 420 B, 4 164 triangles, 20 meshes | +48 kB, +7 meshes |
| `models/rig_details.json` | 4 363 B, 48 placements | 15 540 B, 227 placements | +11 kB |
| `dist/` (web build = APK web payload, `du -sb`) | 11 714 761 B | 12 119 846 B | **+0.41 MB** |

### 3.4 Render statistics (measured 2026-12-22, software WebGL, see §1)

Overview (Free Play, pump running, tier `medium`, both passes):

| View | Main pass: calls / triangles, before → after | Shadow pass: calls / triangles, before → after | Both passes: triangles, before → after |
|---|---|---|---|
| Desktop 1280 × 800 | 109 / 104 094 → **116 / 144 462** | 90 / 92 478 → **93 / 124 610** | 196 572 → **269 072** |
| Phone 412 × 915 | 98 / 96 654 → **105 / 137 022** | 90 / 92 478 → **93 / 124 610** | 189 132 → **261 632** |

The shadow pass does not depend on the camera (fixed sun shadow camera). Software WebGL with the
auto-selected `minimal` tier (as in the Android emulator, no shadows): 105 calls / 130 622 triangles,
`assets: ready`, `details.missing: []`, no page or console errors.

Close-ups (tier `high`, main pass only, so comparable with §2.4):

| Close-up | Calls before → after | Triangles before → after |
|---|---|---|
| pumps | 60 → 67 | 69 902 → 110 270 |
| suction manifold | 51 → 59 | 70 382 → 110 798 |
| standpipe / drill floor | 61 → 70 | 71 315 → 112 883 |
| discharge ground run | 42 → 49 | 60 654 → 101 022 |
| mixing hopper / tank 3 | 66 → 74 | 79 332 → 119 748 |
| power area (new view) | 46 → 54 | 71 690 → 112 106 |
| cable riser (new) | 41 → 50 | 59 494 → 101 062 |
| tank-side cabling (new) | 52 → 60 | 61 495 → 101 911 |
| fuel / water tanks (new) | 40 → 48 | 68 900 → 109 316 |
| mast (new) | 48 → 56 | 60 872 → 101 288 |
| cellar lights (new, after only) | — → 47 | — → 98 410 |
| light poles (new, after only) | — → 56 | — → 110 786 |

The "before" values of the first five rows are the 1b.1a "after" values in §2.4 (same probe, same
cameras); the new views were measured on develop @ 4b9534e in this run.

Result: **+7 main-pass and +3 shadow-pass draw calls**, about **+40 k main-pass and +32 k shadow
triangles** per frame. The phone overview is now about **262 k triangles over both passes**, inside
the 300–500 k estimate but closer to its lower bound than §2.4 suggested (that section counted the main
pass only). 1b.1c and 1b.1d should keep to small additions or add a per-tier switch for small parts.

### 3.5 Acceptance check (1b.1b)

| Criterion | Result |
|---|---|
| Unit tests (`npm test`) | **48 / 48 passed** locally (44 existing, 2 of them updated as below, + 4 new in `test/details.test.js`) |
| New tests | trays, stands, junction boxes and floodlights are placed; tray segments are near unit scale and either level with the open side up or vertical risers; every stand is upright, stands on grade and carries a level tray segment; floodlights are above 2 m and aim level or downwards; junction boxes are upright with the door facing sideways |
| Updated tests | `nominalPipeRadius` must be `null` for the four non-pipe parts and > 0 for pipe fittings; kit-mesh budget raised from 16 to 24 (13 + 7 now, room for 1b.1c / 1b.1d) |
| Production build (`npm run build`) | passed locally |
| Assets load in headless Chromium (desktop, phone, `minimal` tier) | passed: `assets: ready`, `sky: ready`, no page or console errors |
| Draw calls stay low with instancing | 7 new draw calls for 152 new parts (one per kit mesh), + 3 in the shadow pass |
| Android debug APK + emulator smoke test | see the CI run on the pull request |
| 60 FPS on the Project Owner's phone | **not measured** — owner device test is item 1b.6 |

### 3.6 Screenshots (software-rendered; colours and shadows match GPU output, smoothness does not)

| Before | After |
|---|---|
| ![power before](benchmark-0.5/1b1b-before-power.jpg) | ![power after](benchmark-0.5/1b1b-after-power.jpg) |
| ![riser before](benchmark-0.5/1b1b-before-riser.jpg) | ![riser after](benchmark-0.5/1b1b-after-riser.jpg) |
| ![tank side before](benchmark-0.5/1b1b-before-tankcables.jpg) | ![tank side after](benchmark-0.5/1b1b-after-tankcables.jpg) |
| ![fuel and water before](benchmark-0.5/1b1b-before-fuelwater.jpg) | ![fuel and water after](benchmark-0.5/1b1b-after-fuelwater.jpg) |

| After: pump motor cabling | After: floodlights under the drill floor | After: light poles |
|---|---|---|
| ![pumps](benchmark-0.5/1b1b-after-pumps.jpg) | ![cellar](benchmark-0.5/1b1b-after-cellar.jpg) | ![poles](benchmark-0.5/1b1b-after-poles.jpg) |

### 3.7 Known limitations

- Everything is **visual only**. No electrical model, circuit, load, cable size, fuel or water flow
  is simulated, and nothing reads or writes simulation state. The cable routes, fuel and water lines
  are an illustrative layout, not an electrical, lighting or piping design.
- Floodlights do not emit light. Real light sources (for a dusk or night scene) belong to item 1b.3
  and would cost shading time on the phone.
- The mast floodlights are small (0.42 m) and mostly seen from behind in the overview; they read as
  fixtures only in close-ups.
- Tray corners are plain butt joints (no elbow or tee fittings); the riser meets the ground run in a
  simple L. Cables between equipment and trays are static tubes, not sagging catenaries.
- No cable routing to the top drive (service loop), the doghouse or the driller's cabin, and no
  lighting circuit cables to the poles (assumed buried).
- Found while checking clearances, not changed here (scope): `rig.js` places three CC0 propane tanks
  (x −22.3…−21.7, z 14.5…14.9) and one jerrycan (x −22.0, z 13.4) inside the footprint of mud tank 3
  (x −26…−15, z 12.5…15.5) since 0.4, so they are hidden in the tank. Added to ROADMAP item 1b.1d.
- As in §2.7, `bpy` writes GLB files that are not byte-identical between runs; `top_drive.glb` was
  rebuilt with the same geometry and left unchanged in the commit.

### 3.8 CI finding: injected taps without effect on the software-rendered emulator

- **Symptom.** The Android emulator smoke test of the first push of this item (run 50927316478)
  failed at `AppSmokeTest.java:86`: after the tap on *Start pump* the pump rate stayed 0 for 30 s.
  The assertion had no message, so the log has no page state.
- **Not new.** The `develop` push run after the 1b.1a merge (run 50412710850, commit 4b9534e)
  failed the same way at an earlier tap: *Modes* on the briefing overlay. The page was responsive
  (`frames` 230, `step` still `briefing`), so that tap had no effect either. That run also logged
  `maxFrameGapMs` 13 300 with 2 stalls; the green 1b.1a PR run logged 13 633. So `develop` has been
  red on its own push CI since 4b9534e, and lost taps are intermittent. The new scene load may make
  them more likely; this is not proven.
- **Likely mechanism (not verified here).** The emulator's UI thread sometimes stalls for more than
  10 s. Android can drop an input event that waits that long before dispatch, so a tap injected
  just before or during such a stall may never reach the page. The evidence artifact (logcat,
  screenshots) cannot be downloaded from the build container (proxy refuses the artifact host), so
  this is not confirmed.
- **Changes (second commit).**
  - `AppSmokeTest`: before each tap, wait up to 30 s until the page has rendered two more frames
    (`waitUntilLive`). This only times the tap; no check of the tap's effect was removed or
    relaxed. The two assertions without a message now print `__USE_DIAG`.
  - `main.js` records more diagnostics:
    - `__USE_DIAG.stallLog`: the last 6 stalls over 2 s, with `atMs`, `gapMs`, `step` and `assets`.
    - `lastPointerDown` and `lastClick`: target id, time and frame, from passive capture listeners
      that only record.
  - With these, a future failure shows whether the tap reached the page at all and when the
    stalls happened.
- **Local check.**
  - Headless Chromium with touch emulation: the taps reach the page and are recorded, and the
    pump starts.
  - `npm test` 48/48 passed and `npm run build` passed.
  - The Java change was syntax-checked with `javac` (no parse errors; Android classes not
    available here). It compiles for real only in CI.

### 3.9 Reproducing

As §2.9. Blender Python used in this run: `bpy` 5.3.1 (pip wheel, Python 3.13). Probe views for
this item: `node tools/measure_scene.cjs <url> <out> <label> --shots power,riser,tankcables,fuelwater,mast,cellar,poles`.

## 4. Item 1b.1c — access completion

### 4.1 What changed

| Area | Before (develop @ 0b401a8) | After (1b.1c) |
|---|---|---|
| Handrail posts | merged into the static mesh | **154 instanced `rail_post` parts** (base plate and two rail collars); a corner shared by two rails gets one post |
| Toe boards | on every `rail()` run | unchanged in kind; the new end rails, walkways and platforms are built with `rail()`, so they have them too |
| Tank decks | side rails only, both ends open | **end rails on all six deck ends**, with openings only at the stair, the walkways and the ladder |
| Tank access | one short uncaged ladder at the east end of tank 1 | **stair** with landing at the east end of tank 1; **two walkways** across the gaps between the tanks; **caged ladder** at the west end of tank 3 |
| Mast ladder | inside the back face, no cage | outside the back face, offset 0.6 m to −z (keeps the drawworks fast line clear), stand-off brackets, **caged** from 2.4 m above the drill floor |
| Gates | none | closed swing gates at the V-door (two leaves), the drill-floor stair landing, the tank stair head and the tank ladder head |
| Mud pumps | no walkway | low grating **platform with rail and step** along the fluid end of each pump |

All of it is visual only and illustrative (Class C). It is not an access design: no standard, load
rating or dimension rule is represented, and nothing reads or writes simulation state.

### 4.2 New kit parts (from `rig_details.json`)

| Kit part | Description (size at scale 1) | Triangles / instance | Instances | Triangles drawn (main pass) | Casts shadow |
|---|---|---|---|---|---|
| `rail_post` | post for a 1.07 m handrail | 48 | 154 | 7 392 | yes |
| `cage_seg` | 0.9 m cage segment: one hoop, five flat bars | 204 | 44 | 8 976 | yes |

The whole kit now has 14 parts, 22 meshes and 425 placements (`__USE_DIAG.details`:
`{ kits: 14, instances: 425, drawCalls: 22, triangles: 69 606, missing: [] }`).

### 4.3 Asset budget (measured on the built files)

| File | Before | After | Change |
|---|---|---|---|
| `models/rig_main.glb` | 2 380 000 B, 46 418 triangles, 34 meshes | 2 424 476 B, 47 298 triangles, 34 meshes | +44 kB, +880 triangles, no new mesh |
| `models/detail_kit.glb` | 239 420 B, 4 164 triangles, 20 meshes | 258 932 B, 4 416 triangles, 22 meshes | +20 kB, +2 meshes |
| `models/rig_details.json` | 15 542 B, 227 placements | 26 714 B, 425 placements | +11 kB |
| `dist/` (`du -sb`) | 12 119 846 B | 12 195 479 B | +0.08 MB |

### 4.4 Render statistics (measured 2026-12-22, software WebGL, see §1)

Overview (Free Play, pump running, tier `medium`):

| View | Main pass: calls / triangles, before → after | Shadow pass: calls / triangles, before → after | Both passes: triangles, before → after |
|---|---|---|---|
| Desktop 1280 × 800 | 116 / 144 462 → **118 / 161 710** | 93 / 124 610 → **95 / 141 858** | 269 072 → **303 568** |
| Phone 412 × 915 | 105 / 137 022 → **107 / 154 270** | 93 / 124 610 → **95 / 141 858** | 261 632 → **296 128** |

Software WebGL with the auto-selected `minimal` tier: 107 calls / 147 870 triangles, `assets: ready`,
`details.missing: []`, no page or console errors, warm-up 2.3 s.

The phone overview is now about **296 k triangles over both passes**, at the lower edge of the
300–500 k estimate, for +2 draw calls per pass. There is still room for 1b.1d, but whether the phone
holds 60 FPS is only known after the owner device test (1b.6).

### 4.5 Acceptance check (1b.1c)

| Criterion | Result |
|---|---|
| Unit tests (`npm test`) | **50 / 50 passed** locally (48 existing + 2 new in `test/details.test.js`) |
| New tests | posts are upright, near unit scale and never doubled; cage segments follow a near-vertical ladder, face west, start above 2 m and stack without gaps, on two ladders |
| Production build (`npm run build`) | passed locally |
| Assets load in headless Chromium (desktop, phone, `minimal` tier) | passed, no errors |
| Handrail posts instanced | one `InstancedMesh` for 154 posts |
| Android debug APK + emulator smoke test | see the CI run on the pull request |
| 60 FPS on the Project Owner's phone | **not measured** — item 1b.6 |

### 4.6 Screenshots (software-rendered, tier `high`)

| Tank stair and gate | Tank walkway | Caged tank ladder |
|---|---|---|
| ![tank stair](benchmark-0.5/1b1c-after-tankstair.jpg) | ![walkway](benchmark-0.5/1b1c-after-walkway.jpg) | ![tank ladder](benchmark-0.5/1b1c-after-tankladder.jpg) |

| Pump platforms | Caged mast ladder | Drill-floor gates |
|---|---|---|
| ![pump platform](benchmark-0.5/1b1c-after-pumpwalk.jpg) | ![mast ladder](benchmark-0.5/1b1c-after-mastladder.jpg) | ![gates](benchmark-0.5/1b1c-after-floorgates.jpg) |

### 4.7 Known limitations

- Gates are static and always closed; they do not open. Walk mode does not exist yet (Stage 3).
- The pump platforms cover the fluid end only, not the whole skid.
- No rest platforms on the mast ladder.
- The shaker still takes up most of the width of tank 1's deck next to it.
- The six new close-up views have "after" screenshots only.

Probe views for this item:
`node tools/measure_scene.cjs <url> <out> <label> --shots tankstair,walkway,tankladder,pumpwalk,mastladder,floorgates`.

## 5. Item 1b.1d — drill-floor and site clutter

### 5.1 What changed

- **34 instanced clutter parts**: tool chests, drums, wooden crates, pallets and three storage containers, on the
  drill-floor edges, a yard north of the substructure, by the pipe racks and in a laydown area east of the pumps.
  All are generic and unbranded (Class C dressing, not a housekeeping or hazardous-area layout).
- **Props bug fixed:** the three CC0 propane tanks and one jerrycan that sat inside mud tank 3 since 0.4 (§3.7) are
  now in the north yard. Prop positions moved to `src/scene/props.js` so tests can check them.
- New tests: clutter stays out of equipment footprints and off the cable trays, parts on one level do not intersect,
  props stay outside equipment. The four old prop positions all lie inside the tank footprint the test uses.

### 5.2 Budget (measured)

| Item | Before (1b.1c) | After |
|---|---|---|
| `detail_kit.glb` | 258 932 B, 4 416 triangles, 22 meshes | 328,568 B, 5 532 triangles, 28 meshes |
| `rig_details.json` | 425 placements | 459 placements, 29,698 B |
| `rig_main.glb` | 47 298 triangles | unchanged |
| Desktop overview, main pass | 118 calls / 161 710 triangles | **124 / 170 518** |
| Phone overview, main pass | 107 / 154 270 | **113 / 163 078** |
| Shadow pass | 95 / 141 858 | **100 / 149 070** |
| Phone, both passes | 296 128 triangles | **312 148** |

Measured 2026-12-22 on software WebGL (§1): triangle and call counts are valid, frame rates are not representative.
`npm test` 54 / 54 and `npm run build` passed. Real-device FPS is **not measured** (item 1b.6).

| Storage yard | Laydown area | Drill floor |
|---|---|---|
| ![yard](benchmark-0.5/1b1d-after-yard.jpg) | ![laydown](benchmark-0.5/1b1d-after-laydown.jpg) | ![floor](benchmark-0.5/1b1d-after-floorclutter.jpg) |

Probe views: `--shots yard,laydown,floorclutter`.

## 6. Item 1b.2 — material weathering and markings

### 6.1 What changed

| Area | After (1b.2) |
|---|---|
| Weathering | `src/scene/weathering.js`: a seeded 256 px mask generated in code, sampled in world space by the painted, container, mud-line, floor, grating and concrete materials: rust patches, paint chips, dirt near the ground and the drill floor, vertical streaks, colour and roughness variation. Glass, lamps, chrome, rubber, wire, bare steel and wood stay clean |
| Moving parts | the travelling block keeps its pattern in object space, so it does not slide while moving |
| Stains | 20 oil / mud stains on the ground and the drill floor (one instanced draw call) |
| Safety marking | yellow / black stripes at the V-door edge, around the rotary table and at two stair feet |
| Tags and signs | MP-1/2, MT-1/2/3, GEN-1/2/3, VFD plates and three Russian signs on posts; all drawn on one canvas atlas, one merged mesh |
| Tiers | weathering on `high` and `medium`; off on `low` and `minimal`. Stains, stripes and plates are on every tier |

No third-party assets were added. Everything is illustrative (Class C): the wear says nothing about the condition of
equipment, the signs follow no safety-sign standard and the tag names are not a numbering system.

### 6.2 Budget (measured 2026-12-22, software WebGL, see §1)

| View (tier `medium`) | Before (1b.1d): calls / triangles | After |
|---|---|---|
| Desktop overview, main pass | 124 / 170 518 | **126 / 170 672** |
| Phone overview, main pass | 113 / 163 078 | **115 / 163 232** |
| Shadow pass | 100 / 149 070 | unchanged |

`dist/` grows by about 10 kB (code only). The cost that these counts do **not** show is shading: every weathered
pixel reads the mask twice more. It was not measured on a GPU, so the 60 FPS target on the owner's phone is
**unverified** (item 1b.6); if it fails, weathering is the first thing to switch off for `medium`.

`npm test` 62 / 62 and `npm run build` passed. Headless Chromium: desktop, phone and `minimal` tier load with no
console errors (a shader that fails to compile would log one).

| Mud tanks | Mud pump | Drill floor | Sign |
|---|---|---|---|
| ![tanks](benchmark-0.5/1b2-after-wxtanks.jpg) | ![pump](benchmark-0.5/1b2-after-wxpumps.jpg) | ![floor](benchmark-0.5/1b2-after-wxfloor.jpg) | ![sign](benchmark-0.5/1b2-after-wxsign.jpg) |

Probe views: `--shots wxtanks,wxpumps,wxfloor,wxgen,wxsign`.

## 7. Items 1b.3, 1b.4, 1b.5 and Stage 1d — whole site, light, life

What was added is described in [`SITE-1d.md`](SITE-1d.md). Measured 23 Dec 2026 with `tools/measure_scene.cjs` (Free Play, pump running,
tier `medium`, overview of the whole site), software WebGL, see §1.

| | Before (1b.2) | After |
|---|---|---|
| Desktop, main pass: calls / triangles | 126 / 170 672 | **191 / 335 892** |
| Phone, main pass | 115 / 163 232 | **190 / 335 652** |
| Shadow pass, each time it is drawn | 100 / 149 070 | **151 / 275 582** |
| Shadow pass, how often on `medium` | every frame | every third frame |
| Average per frame on `medium`, both passes (calculated) | 226 / 319 742 | about **241 / 427 750** |
| Lowest tier `minimal` (emulator), main pass | 116 / 156 578 | 184 / 301 980 |
| Same machine, `minimal`, Free Play: frames in 8 s | 20 | 19 |
| CI emulator: longest stall | 15.0 s | 15.6 s |
| Model files | 2.8 MB | 5.9 MB (`site_nav.bin` 0.37 MB) |
| JavaScript, minified / gzip | 658 kB / 177 kB | 859 kB / 256 kB |

The main pass stays inside the estimated 300–500 k triangles per frame. The counts do not show the cost per pixel: every lit
material now reads one more texture at night and tests one box while something is selected. **Frame rate on the owner's phone is not
measured** (1b.6). If it is too low, in this order: scenery level, weathering, shadow interval, then levels of detail (1d.9).

## 8. First numbers from the owner's phone (item 1b.6, 25 Dec 2026)

Five screenshots from the Project Owner's phone, web version of Stage 1g inside the Claude app, language English, ONSHORE and OFFSHORE by day.
The value is the frame rate shown by the application itself. The pictures are not stored here.

| View | Shown |
|---|---|
| OFFSHORE, drilling rig, overview | 48 |
| OFFSHORE, on foot on the deck of the drilling rig | 51 |
| OFFSHORE, under water at a leg of the drilling rig | 57 |
| ONSHORE, overview of the whole site | 48 |
| ONSHORE, on foot beside the truck crane | 54 |

**The target of a stable 60 is not met.** The overviews are the slowest views on land and at sea.

What the numbers do not say:

- Picture quality and resolution were not visible in this mode, so it is unknown whether «Auto» had already lowered them. It starts phones
  on `medium` and only steps in below 27 frames per second, so a rate near 50 stays as it is.
- The status bar shows a recorder sign. A running recording costs time; how much is unknown.
- A web view may be held to the rate of the display or to 60. Values just under 60 can therefore mean a few missed frames, not that every frame is slow.
- The application averages the rate of single frames. With uneven frames this reads a little higher than frames counted per second.
- No value for the geology view, for the night, for the APK, for warmth, battery or memory.

The only earlier value from this phone was about 97–111 (18 Dec 2026, APK of prototype 0.4, `medium`): a much smaller scene, another way of
running it. The two cannot be compared directly. Work on the speed is item 1d.9.

## 9. Item 1d.9 — smoother picture after the first phone test (25 Dec 2026)

**What stood out.** On `medium` every third frame drew the shadows of the whole installation again: almost twice the work of its two
neighbours. A screen of 60 pictures per second that misses every third one shows about 45–50, which is what the phone reported in both
overviews. That is a plausible cause, not a proven one: the phone itself was not measured in detail.

**What changed**

- `src/scene/shadowCache.js`: shadows of everything that stands still are drawn once and kept. An update copies them and draws only the
  casters that moved. What moves is found out by comparison, nobody has to list it. The kept shadows are drawn again when the light, the lit
  area or the set of still casters changes. A device that refuses the copy falls back to the old way.
- The frame rate on the screen is now the mean length of a frame. The old reading was a little too friendly with uneven frames.
- «Auto» tries one step less resolution when a view stays below 55 for a while, keeps it only if the rate gains at least 3, and never goes
  below 1.25 for this reason.
- Settings → «Speed test»: nine views and two comparisons, one table for one screenshot. Nothing is stored or sent.
- From the owner's pictures: the yellow notice is only as high as its text, the frame rate no longer lies over a button or the map, and the
  name of a marker no longer goes behind the depth marks under water.

**Counts** (`medium`, phone upright, overview; valid for any device)

| | ONSHORE before | after | OFFSHORE before | after |
|---|---|---|---|---|
| Main pass: calls / triangles | 199 / 329 k | 204 / 328 k | 169 / 382 k | 170 / 382 k |
| Shadow update: calls / triangles | 166 / 280 k | **40 / 30 k** | 115 / 300 k | **52 / 72 k** |
| Heaviest frame: calls / triangles | 365 / 609 k | **244 / 358 k** | 284 / 682 k | **222 / 454 k** |

The heaviest frame leaves out the rare ones in which the kept shadows are drawn again, for example while the lit area follows a walker.
`tools/check_speed.cjs` compares the picture with kept shadows with one in which every shadow is drawn: no pixel differs (day, low sun, on foot; both
environments). The kept map costs one more picture of 2048 × 2048 in graphics memory (4096 × 4096 on `high`).

**Not known:** what this gains on the owner's phone. The speed test is there to answer that.
