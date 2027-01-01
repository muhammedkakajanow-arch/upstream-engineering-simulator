# Onshore production field — Stage 1i

Owner authorization: 1 Jan 2027, «ONSHORE PRODUCTION FIELD EXPANSION» (Project Owner in Claude chat). Draft PR to `develop`, not merged.
Everything below is **ILLUSTRATIVE (Class C)**. No geometry, size, rating or text comes from a manufacturer document: none was available in the repository or the workspace (the SLB ESP documents named in the brief were not supplied). No specification, limit or procedure is given.

## 1. What was added

| Part | Where | What |
|---|---|---|
| Production pad | 53 m × 64 m gravel pad west of the rig (x −147…−94, z −22…42), own access road from the site road | Kerbs, perimeter fence with barbed top wire and gate, signs (two languages), crash posts, drainage sump, four light poles |
| Well P-1, sucker rod pump (ШГН) | x −132, z −10 | Beam pumping unit: sampson post, walking beam, horsehead with bridle, cranks with counterweights, pitman arms, gearbox, motor with belt guard, brake, guard fence; wellhead with pumping tee and stuffing box; local control panel. The unit runs: crank, beam, pitman arms, polished rod and bridle follow one solved four-bar linkage (`src/learn/lift.js`) |
| Well P-2, ESP (ЭЦН) | x −132, z 8 | ESP wellhead with cable penetrator, junction box, variable speed drive cabinet, transformer on a plinth, cable on trays and in a buried run |
| Well P-3, hydraulic jet pump | x −132, z 26 | Power-fluid skid: settling vessel, two filters, triplex plunger pump with motor, high-pressure line with flow meter and control valve to the tubing; return from the casing to the vessel and the flowline |
| Gathering | x −100, z 2…14 | Three flowlines on sleepers with a buried crossing of the lane and markers; manifold with check valves, isolation valves and gauges per inlet, header, outlet valve with shutdown actuator |
| Gathering line | from the manifold to about 1.1 km away | Pipe on 78 supports and marker posts following the ground, leaving the visible area towards a remote gathering point (nothing is built there) |
| Power | substation corner of the pad | Fenced transformer area, terminal pole, a spur of six poles from the field power line, cable trays with branches to the three wells |

Not built, as the brief asked: no processing plant, no tank farm, no refinery. The drilling rig stays where it was and keeps working; the pad is separate and fenced.

## 2. Down-hole completions

One coherent configuration per well. The same generator functions draw the wellhead in the world and in the inspection view.

| Well | Configuration shown | Parts (selectable) |
|---|---|---|
| P-1 | Insert (rod) pump locked in a seating nipple at the bottom of anchored tubing, gas anchor below | wellhead, polished rod, stuffing box, casing, tubing, rod string, rod couplings, rod guides, tubing anchor, seating nipple, hold-down, pump barrel, valve rod, plunger, travelling valve, standing valve, gas anchor |
| P-2 | From the top: tubing with drain and check valves, discharge head, multistage pump (12 stages of impeller and diffuser), rotary gas separator, intake, protector with seal bags, mechanical seals and thrust bearing, motor with stator, rotors and shaft, pothead, downhole sensor; flat cable with clamps and guards along the assembly. One stage is set apart beside the pump at twice the diameter for the close look | 29 parts |
| P-3 | Free jet pump with casing return (conventional circulation): power fluid down the tubing, produced fluid up the tail pipe from below the packer, mixture out through the cavity ports into the annulus and up the casing | wellhead, casing, tubing, pump cavity, fishing neck, pump body, nozzle, throat, diffuser, packer, tail pipe, standing valve |

Lengths are compressed and not to scale (the JSON of each completion says so). Flow paths, the stroke of the rod pump and the rotating shafts of the ESP are stored with the model.

## 3. Inspection view («Inspect completion»)

Opened from the card of each of the three wells. The world is not drawn while it is open; the simulation keeps running. Back returns to the card.

| Function | How | Tested |
|---|---|---|
| Turn 360° | one finger or left mouse button | mouse drag (desktop) and touch drag (phone) — camera angle changed |
| Zoom | two-finger pinch or wheel | wheel (desktop), two-finger pinch (phone, Chrome DevTools touch input): distance 45 m → 10.8 m |
| Move | two fingers or right mouse button | code path shared with pinch; moving the midpoint was not measured separately |
| Reset view | button | distance and angles return to the fitted view |
| Select a part | tap on the model or on the parts list | tap on the model picked the part under the finger (tubing, stage diffuser, pump cavity); list selection focuses the camera on the part |
| Highlight | selected part glows and is drawn faintly through the parts in front of it | seen in screenshots |
| Information | English and Russian name, function, construction, connections, model size, materials, parameters, drawing | panel checked for all field headings; the size is measured from the model and marked as such |
| Section | cut through the well axis; cut faces in one flat colour | all three wells |
| Casing | shown / transparent / hidden | all three wells; a clear part lets a tap through |
| Only this part | all other parts transparent | button in the panel |
| Exploded view and restore | parts slide apart along their own axes, then back | all three wells; state after restore: assembled, casing shown, no section |
| Motion | rod pump stroke with valve states (green open, red shut) and a line saying which stroke it is; ESP shafts and impellers turn; flow beads along the power, produced, mixed and gas paths | seen in screenshots and the demo video |

No copyrighted interface was copied: the layout, colours and icons are the project's own (`src/style.css`, `src/ui/dom.js`).

Data for later documents: `src/learn/completions.js` `SOURCES` holds, per well and part, a list of documents and drawings (title, kind, file, pages, verified). It is empty today; the panel shows whatever is listed there without a rebuild.

## 4. Assets

Generator: `tools/blender/build_production.py` (Blender Python, the existing Hero kit). `python -I tools/blender/build_production.py [master|high|mobile ...] [model ...]`.

| Model | MASTER triangles | HIGH triangles / size | MOBILE triangles / size |
|---|---|---|---|
| field (pad, manifold, flowlines, power) | 64 838 | 35 848 / 1168 KB | 22 803 / 864 KB |
| srp_unit | 13 808 | 8 010 / 335 KB | 4 799 / 229 KB |
| esp_surface | 18 202 | 9 982 / 380 KB | 5 603 / 248 KB |
| jet_surface | 27 750 | 15 486 / 553 KB | 9 871 / 384 KB |
| srp_completion | 24 558 | 11 884 / 483 KB | 6 424 / 294 KB |
| esp_completion | 70 137 | 38 546 / 1522 KB | 23 962 / 1049 KB |
| jet_completion | 23 362 | 12 410 / 485 KB | 7 197 / 309 KB |

MASTER (`prototype/assets/master/production/`, 8.0 MB, not served) uses twice the segments, small fasteners and 64 AO rays; HIGH and MOBILE (`public/assets3d/production/high|mobile/`) are built from the same code with fewer segments; MOBILE drops small fasteners. The quality tier `high` loads HIGH, every other tier MOBILE. The completions are fetched only when the view opens. Materials: painted, galvanised, stainless, mill-finish and oiled steel, brass, copper, rubber, epoxy, concrete, wood, with the project's texture sets and baked contact shading. The gathering line and its supports are built at run time (instanced supports).

## 5. Checks

| Check | Result |
|---|---|
| `npm test` | 2560 passed in 77 files (new: `test/completions.test.js`, 20 tests; extended: hotspots, search, startup, find game) |
| `npm run build` | built |
| Browser, desktop 1280 × 800, mouse | all three completions: open from the card, turn, zoom, reset, list selection, tap selection, section, transparent casing, exploded, restore, back to the card; no console errors |
| Browser, phone 412 × 892 upright, touch | jet pump: the same sequence with touch drag and two-finger pinch (Chrome DevTools touch input) and tap; no console errors |
| Browser, phone 844 × 390 on its side, touch | sucker rod pump and ESP: the same sequence; no console errors |
| World | production area, three wells, manifold and gathering line in the running onshore scene; drilling site unchanged |
| Android | debug APK from the CI of the PR (`prototype-0.1-build.yml`) |

Frame times from software WebGL in the container are not device performance and are not reported. The draw calls of the inspection view were 32–53 per frame (12 700–34 200 triangles) in the MOBILE quality; the production area adds about 60–80 draw calls to a close view of the pad in HIGH.

## 6. Limitations

- Walking on foot is not possible on the production pad: the walking grid covers the drilling site. The camera reaches the pad from the cards and the map.
- No verified data: all dimensions in the panel are model sizes; every «parameters» field says that no figure is given.
- The rod pump stroke in the view is shortened; the surface unit and the completion are separate models and are not synchronised.
- The moving part of two-finger gestures was tested together with the pinch, not on its own; the owner's phone has not been used.

## 7. Screenshots

In `docs/production-1i/`: `01-area.jpg` (drilling site and production pad), `02-srp.jpg`, `03-esp.jpg`, `04-jet.jpg`, `05-gathering.jpg` (manifold and gathering line), then per completion `srp-|esp-|jet-` `assembled`, `selected`, `section`, `exploded`, the phone views `phone-*.jpg` and `demo.webm` (54 s: the card, turning, selecting, section, exploded view; recorded with software rendering, so the motion is not smooth).

![Drilling site and production pad](production-1i/01-area.jpg)

| | | |
|---|---|---|
| ![](production-1i/02-srp.jpg) | ![](production-1i/03-esp.jpg) | ![](production-1i/04-jet.jpg) |
| ![](production-1i/srp-section.jpg) | ![](production-1i/esp-section.jpg) | ![](production-1i/jet-section.jpg) |
| ![](production-1i/srp-exploded.jpg) | ![](production-1i/esp-exploded.jpg) | ![](production-1i/jet-exploded.jpg) |
