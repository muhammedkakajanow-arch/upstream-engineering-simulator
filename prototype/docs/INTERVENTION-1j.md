# Well intervention — Stage 1j

Owner authorization: 1 Jan 2027, «STAGE 1j — REALISTIC WELL INTERVENTION SYSTEMS» (Project Owner in Claude chat). Draft PR to the branch of PR #108 (`claude/busy-curie-sxd5mj`), which was open and not merged at head `f2cd7fd`. Nothing is merged.
Everything below is **ILLUSTRATIVE (Class C)**. No manufacturer drawing, document or data was available in the repository or the workspace, so no geometry, size, rating, material grade or text comes from one. No manufacturer name, brand or model number is used. No pressure rating, limit, certification or procedure is given.

## 1. What was added

| Part | Where | What |
|---|---|---|
| Service pad | gravel pad south of the production pad, beside the pad road (x −146…−119, z 48…74) | Parking bays with wheel stops for the slickline unit, the coiled tubing (CT) trailer and the pump truck; tank spot; jersey barriers on the open sides; lubricator rack, tool container, injector stand, stack skid, hose reels, cable drum, treating iron rack; fire extinguishers and first-aid box at the entry; windsock; signs in two languages; two light poles |
| Slickline unit | on the service pad, or at a well | Truck with cab, chassis and deck; control house with operator console and window to the drum; drum on its stand with drive, brake and level wind; depth counter wheel; hydraulic tank and pump; tool lockers |
| Slickline pressure control | on the rack, or on the tree of the well | From the tree up: wellhead adapter, wireline valve, three lubricator sections with bleed valve, tool catcher, stuffing box with top sheave; gin pole with lifting clamp; hay pulley, load cell and anchor chain at the foot |
| CT spread | on the service pad, or at a well | Reel trailer: reel with tubing wound on it, reel stands, reel drive and brake, reel swivel, level wind, depth counter; power pack (engine and pumps, hydraulic tank); control cab with console; accumulators; hose reels; landing legs. Tractor. Injector head on telescopic legs with gooseneck. Stack: flow cross, four-ram BOP, riser, stripper. Pump truck (plunger pump, engine, suction and discharge manifold). Fluid tanks with filter pod and return tank |
| Jobs | the card of the service pad | One job at a time: «both units on the service pad», «slickline: gauge cutter run in the ESP well», «slickline: pulling the jet pump», «coiled tubing: jetting the jet pump well» (shown first). The chosen unit is placed at the well and rigged up (there is no driving animation); the other stays on the pad |

Rig-up at a well (runtime, `src/scene/intervention.js`):
- **Slickline:** the truck stands beside the well; the stack stands on the tree and is turned towards the truck; the wire runs from the drum over the hay pulley and the top sheave into the stuffing box (a tube a few millimetres thick, with a one-pixel line along it so it stays visible from afar). Posts and tape mark the exclusion zone round the well and open where the wire passes.
- **Coiled tubing:** the reel trailer stands beside the well and its landing legs are lowered. The tractor stays on the service pad: with it hooked up, the spread would stand on the flowline of the well. On the tree stand the flow cross, BOP, riser and stripper, with the injector on its legs on top. One continuous tubing line runs from the reel over the level wind, up to the gooseneck and down through the injector. Three lines run on the ground:
  - the suction hose from the tanks to the pump truck;
  - the treating iron from the pump to the reel swivel;
  - the return line from the flow cross to the return tank.
  Moving beads show the pumped fluid (blue) and the returns (orange). The reel turns, the chains run, and the tubing goes in and out every 16 s.

Which unit may go to which well follows from the completions of 1i:
- The rod pump well (P-1): its rods fill the tubing, so it gets no job.
- The ESP well (P-2): slickline works only above the pump. Coiled tubing in this well is not shown.
- The jet pump well (P-3): its tubing is open down to the pump cavity, so both units can work there.

The card states this. Nothing is duplicated at the wells, and both units never stand at the same well.

Not built, as the brief asked: no processing plant, no tank farm, no permanent spreads at the wells.

## 2. Inspection

The inspection view of 1i is reused: the same code, controls and panel (`src/scene/inspectView.js`, `src/app/completion.js`). Seven new entries open from the cards:

| Card | Entry | Configuration shown | Parts |
|---|---|---|---|
| Slickline unit | Inspect slickline unit | Truck-mounted unit, drum in a control house | 15 |
| | Inspect slickline pressure control | One common arrangement (see §1); the stack depends on the well and the job | 19 |
| | Inspect slickline toolstring | Three make-ups: gauge cutter run, pulling tool run, running tool with a lock mandrel; rope socket, stem, jars, knuckle joint and fishing necks above are common | 12 |
| Coiled tubing unit | Inspect coiled tubing unit | Reel trailer with power pack and control cab, tractor | 17 |
| | Inspect injector and gooseneck | Two chains with gripper blocks, sprockets, traction cylinders, drive motors, load cells, depth encoder, gooseneck, legs | 12 |
| | Inspect CT pressure control | Flow cross, four-ram BOP (from the top: blind, shear, slip, pipe rams, each a pair), riser, stripper with packer elements | 13 |
| | Inspect CT downhole assembly | Two make-ups: jetting nozzle; motor with power and bearing sections and a mill. Connector, double check valve, hydraulic disconnect and circulating sub above are common | 10 |

What the view does, as in 1i: turn, zoom, move, reset, select a part by tapping it or from the list, highlight, section, casing shown / transparent / hidden, only this part, exploded view and restore. The panel gives the English and Russian names, function, construction, connections, model size, materials, parameters and drawing.

New in 1j:
- **Make-up buttons** (toolstring, BHA): show one make-up at a time; the tools of the others are hidden.
- **Tool library** (toolstring, BHA): the tools grouped by what they are run for (running, pulling, fishing, gauging, jarring for slickline; connection, check and disconnect, circulation, cleaning and jetting, milling for CT). A modelled tool opens its part; the others are listed and marked «not modelled».
- **Motion:**
  - the drum, reel and chains turn;
  - the tubing and the wire run in and out, with a line saying which;
  - the jar opens slowly and strikes quickly;
  - the BHA shows its pumped and return flows, and the mill and motor rotor turn.
- **Sizes of vehicles** are given as length × width × height measured from the model; tools as diameter and length, as in 1i. Both say they are model sizes, not verified ones.

A text is a general description with no figure in it. Where it gives an order or an arrangement (the ram order, the stack from the tree up), it says that the real one depends on the well and the job. `SOURCES` in `src/learn/completions.js` is ready for documents and drawings for each assembly and part, and is empty today.

## 3. Assets

Generator: `tools/blender/build_intervention.py` (Blender Python, the Hero kit of 1i). `python -I tools/blender/build_intervention.py [master|high|mobile ...] [model ...]`. The same models are used in the world and in the inspection view; only the toolstring and the BHA exist for the view alone.

| Model | MASTER triangles | HIGH triangles / size | MOBILE triangles / size |
|---|---|---|---|
| int_staging (service pad) | 12 376 | 7 062 / 256 KB | 4 916 / 202 KB |
| sl_unit | 34 960 | 19 292 / 721 KB | 12 476 / 534 KB |
| sl_pce | 15 813 | 8 382 / 349 KB | 4 953 / 242 KB |
| sl_tools | 10 956 | 4 868 / 179 KB | 2 744 / 121 KB |
| ct_unit | 71 353 | 35 501 / 1271 KB | 20 811 / 809 KB |
| ct_injector | 27 546 | 17 738 / 876 KB | 11 836 / 662 KB |
| ct_pce | 19 064 | 12 186 / 531 KB | 7 739 / 368 KB |
| ct_bha | 12 938 | 5 128 / 190 KB | 3 082 / 133 KB |
| ct_pump | 24 850 | 13 728 / 434 KB | 8 457 / 291 KB |
| ct_fluids | 18 344 | 9 662 / 344 KB | 5 906 / 234 KB |

MASTER (`prototype/assets/master/intervention/`, 8.2 MB, not served) uses twice the segments, small fasteners and 64 AO rays. HIGH (5.2 MB) and MOBILE (3.6 MB) in `public/assets3d/intervention/high|mobile/` come from the same code with fewer segments; MOBILE drops small fasteners. The quality tier `high` loads HIGH, every other tier MOBILE. The field models load as an optional stage after the production wells ('Well service equipment' on the loading screen); if they fail, the rest of the world works. The toolstring and the BHA are fetched only when their view opens. Materials: painted steel in several colours, galvanised and stainless steel, chrome, brass, rubber, floor plate, glass, concrete and carbide, with the project's texture sets and baked contact shading.

## 4. Checks

| Check | Result |
|---|---|
| `npm test` | 2609 passed in 78 files (new: `test/intervention.test.js`, 35 tests; extended: hotspots, search, find game, completions) |
| `npm run build` | built |
| World, HIGH quality | service pad, both units parked; each of the four jobs rigged up; same pictures from PR #108 for comparison; no console errors |
| Drilling and production | the rig, the production pad and its three wells load and draw as before (overview and comparison pictures); the 1i tests pass unchanged |
| Browser, desktop 1280 × 800, mouse, MOBILE models | all seven entries: open from the card, turn, zoom, reset, list selection, tap selection, section, transparent casing, exploded, restore, back to the card; make-ups switched on the toolstring and the BHA; no console errors |
| Browser, phone-sized screens, touch | see §4.1 |
| Android | debug APK from the CI of the PR (`prototype-0.1-build.yml` runs for pull requests into any branch) |

Frame times from software WebGL in the container are not device performance and are not reported. Nothing was tried on a real phone.

Draw calls, HIGH quality, same session and camera, with and without the new equipment:

| View | Without | With |
|---|---|---|
| slickline job at the jet pump well | 58 | 230 |
| service pad, both units parked | 53 | 202 |
| whole field from high up | 294 | 452 |

In the field, the parts that do not move there are joined into one mesh per surface. This cut the first view from 415 to 230 draw calls. What is left is one mesh per surface of each vehicle and piece of equipment, plus the moving parts (drum, reel, level winds, injector chains). The inspection views drew 21–85 draw calls (2 100–21 500 triangles) in MOBILE quality. Whether this is fast enough on a phone has to be seen on a real device.

### 4.1 Phone screens

Chrome with touch input through the DevTools protocol (Playwright), MOBILE models. This is a phone-sized browser in the container, not a phone.

| Screen | Entries | What was done | Result |
|---|---|---|---|
| 412 × 915, upright | injector and gooseneck; slickline toolstring | one-finger turn, two-finger pinch, reset, part from the list, section, casing, exploded, restore, make-up switch, back | all worked; pinch zoomed 41 m → 10 m (injector) and 25 m → 6 m (toolstring). A tap on the model selected the gooseneck. On the toolstring the check found no spot where a tap would land on a part: the string is a few pixels wide on this screen. It was selected from the list only |
| 915 × 412, on its side | CT pressure control; CT downhole assembly | the same | all worked; a tap on the model selected the blind rams and the CT connector; make-up switched to milling |

The panel becomes a sheet at the bottom when the phone is upright and a narrower column when it is on its side, as in 1i. The tool buttons show icons only. No console errors in either run.

## 5. Limitations

- Walking on foot does not reach the pads (as in 1i); the camera reaches them from the cards and the map.
- No verified data: every size in the panel is a model size; every «parameters» field says that no figure is given.
- The CT tractor is unhooked and left on the service pad during the job, so the spread fits between the flowline and the cable tray.
- The slickline job at the ESP well and the CT job at the jet pump well are fixed layouts; a unit cannot be driven or placed freely.
- The dark patch on one hill in the distance was already in PR #108; it is not from this stage.

## 6. Screenshots

In `docs/intervention-1j/`:
- The world, HIGH quality (taken at 1600 × 900, stored at 1280 × 720):
  - `01-field-overview`: drilling site, production pad and service pad;
  - `02`–`03`: the service pad;
  - `04`–`06`: slickline at the jet pump well and at the ESP well;
  - `07`–`10`: CT spread, reel–gooseneck–injector, stack, pump and tanks.
- Before and after, from the same camera:
  - `before-01` / `01`: the field overview;
  - `before-04` / `04`: the slickline job;
  - `before-11` / `11`: from above.

  The "before" pictures are PR #108 at `f2cd7fd`.
- The inspection views, desktop 1280 × 800: `<entry>-assembled`, `-selected`, `-section`, `-exploded` for all seven; `sl_tools-variant` and `ct_bha-variant` (another make-up); close-ups `sl_tools-close-*` (rope socket, jar, the three bottom tools), `sl_tools-library`, `ct_bha-close-*` (nozzle, mill, motor in section), `ct_pce-close-rams`, `sl_pce-close-*` (stuffing box, wireline valve, in section).
- The phone views: `phone-portrait-*` (412 × 915) and `phone-landscape-*` (915 × 412).
- `demo.webm`: the CT card, the injector (turning, the chains, section, exploded view), then the toolstring (the three make-ups, the jar). It was recorded with software rendering, so the motion is not smooth.

![Drilling site, production pad and service pad](intervention-1j/01-field-overview.jpg)

| | |
|---|---|
| ![](intervention-1j/04-slickline-at-jet-well.jpg) | ![](intervention-1j/07-ct-spread-at-jet-well.jpg) |
| ![](intervention-1j/05-slickline-pressure-control.jpg) | ![](intervention-1j/09-ct-pressure-control-stack.jpg) |
| ![](intervention-1j/ct_pce-section.jpg) | ![](intervention-1j/ct_injector-exploded.jpg) |
