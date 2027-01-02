# Onshore field operations from the operator's seat — Stage 1k

Owner authorization: 2 Jan 2027, «ADDITIONAL REQUIREMENT — FULL FIRST-PERSON COILED TUBING UNIT OPERATION» and «MASTER STAGE 1J — ONSHORE FIELD OPERATIONS, WELL INTERVENTION AND FIRST-PERSON EQUIPMENT CONTROL» (Project Owner in Claude chat). The owner's typed text makes the coiled tubing cab mandatory; it overrides the pasted document, which called it optional.

**Base:** the Draft PR targets the branch of PR #109 (`claude/well-intervention-1j`, head `8a36b05`). PR #108 and PR #109 were still open and unmerged, and their CI had passed. Nothing is merged. PR #8, #105 to #109 and `main` were not changed.
Everything below is **ILLUSTRATIVE (Class C)**: simplified training controls and values. It is no operating procedure, load chart, rating or data of any real machine. No manufacturer document was available, and no brand or model number is used.

## 1. What was added

| Machine | Where | What the player does (first person, from the seat or the platform) |
|---|---|---|
| Field pickup | rig pad, inside the gate | Walk up to the driver's door and get in. Then: engine, lights, gears (drive, neutral, reverse, park), steer, accelerate, brake, stop and reset. Drive out of the gate on the access road, west on the field road and south on the production road. Park and get out beside the pickup. It turns like a car (about 12 m turning circle) and stops on anything solid. |
| Mobile telescopic crane | new equipment yard west of the production road (x −141…−116, z 86…112), off the power line | Climb into the crane cab. Then: engine, beams out and in, jacks down and up, slew, boom up and down, extend and retract, hook up and down, hoist speed, hook on and off, stop and reset. The view turns with the cab. Three loads: tool basket, tubing bundle, tank. A load hangs under the hook, lands on what is below it and cannot pass through the ground or the equipment. Lifting needs the beams out and the jacks down. A simplified load-moment limit stops any motion that would go past the capacity and warns near it. |
| Slickline unit (1j model) | at the well of the slickline job | Enter the winch cab. Then: power pack, drum brake, run in, stop, pull out, slower, faster, stop and reset. The drum, wire, level wind, measuring wheel, sheaves and toolstring move with the line. The gauges show depth, line speed and tension. |
| Coiled tubing unit (1j model) — **mandatory** | at the jet pump well (job «coiled tubing») | Enter the control cab, which is raised on its frame at the well so that the operator sees over the reel to the gooseneck and injector. Then: power pack, injector grip, stripper, reel brake, run in, stop, pull out, slower, faster, pump, less rate, more rate, stop and reset. The reel turns by the length of tubing paid out. The level wind follows the wraps, the injector chains run at the tubing speed, and the paint marks on the tubing move with it. The pumped fluid and the returns move in the lines. The gauges show depth, speed, weight, injector load, hydraulic pressure, pump rate and pressure, returns and wellhead pressure. |
| Workover rig (агрегат КРС) | spotted at the ESP well P-2; waits on the yard while the slickline job is on P-2 | Climb onto the operator's platform. Then: engine, rear jacks, mast up and down, mast lock, top section out and in, top lock, brake, hoist, lower, speed, elevator, slips, break out, lay down, stop and reset. The mast rises on its rams. The block hangs from the crown on its lines and follows the drum. One joint of tubing is pulled, set in the slips, broken out and laid on the rack. The working floor with its well-control stack stands over the wellhead, and the tree is cut away under it. |

Each machine has a short list of training steps on its panel (for example the coiled tubing one: power pack on, prepare, run in, watch the reel and injector, pump and watch, stop, pull out, shut down). The steps only guide. Nothing is played back: every motion comes from a button held or pressed.

**One framework** (`src/ops/operate.js`) runs all five. A machine is a set of controls, gauges, warnings and steps over a deterministic fixed-step state (1/60 s). The operator states are idle, entering, ready, operating, paused, emergency stopped and exiting. While seated, walking and the other on-site actions are off. On exit the walker is put back beside the door of the machine. The five units are in `src/ops/units/`. The panel, keys and seat camera are in `src/app/operate.js`, and the models are moved in `src/scene/fieldOps.js` and `src/scene/intervention.js`.

**Panel:** only the current machine's controls and instruments. Buttons are large, held buttons work while the finger stays on them, and keys are shown on the buttons. The emergency stop stays visible. English and Russian. On a phone held upright the panel is at the bottom. On its side it is at the right, and long lists scroll under the emergency stop. Driving puts steering under the left thumb and the pedals under the right.

**Models:** a new generator, `tools/blender/build_field_ops.py` (pickup, crane, yard, workover rig, workover floor), reuses the 1j kit. It writes MASTER (kept in `assets/master/fieldops`, not used by the app), HIGH and MOBILE. The slickline and coiled tubing models are those of 1j.

Not built, as asked: no offshore, no plant, no new engine.

## 2. What was checked

Automated:
- The full test suite: 2641 tests in 80 files, all passed. The web build succeeds.
- The new tests `test/fieldOps.test.js`:
  - the generated models and the logic use the same sizes (crane, workover rig, yard, seats, doors), and both tiers carry the same moving parts;
  - the yard keeps clear of the pads and the power line;
  - every control, gauge, warning, refusal and step has its text in both languages.
- `test/operate.test.js`: the framework and the five units.

In the browser (Chromium, software graphics in the container, not a phone; all with the real buttons or keys of the panel unless said):

| Check | Result |
|---|---|
| Walk to each machine; the prompt names it; get in; first-person view | all five |
| Pickup: engine, drive, steer along the real roads from the rig pad, through the gate, to the production road and the yard; park; get out | drove the whole route on the roads, in two recorded runs; the earlier run logged no collision; parked at the yard and got out beside the pickup |
| Crane: beams out, jacks down, boom up, slew and extend to the basket, hook down, hook on, lift (load moment 23 %), slew and extend to the dunnage, set down, hook off | done; the basket stands on the dunnage |
| Slickline: power, brake off, run in (depth and tension move), stop, pull out, emergency stop | done |
| Coiled tubing: power pack, grip, stripper, brake off, faster, run in, pump on (pressure, rate, returns), stop, pull out to the surface, pump off, brake on, grip and stripper open, power pack off | done; depth back to zero and the power pack winding down |
| Workover: engine, jacks, mast up and locked, top section out and locked, brake off, block to the coupling, elevator, slips out, one joint hoisted, slips in, broken out, laid on the rack, block down, brake on | done; one joint laid, all steps complete (in the first recorded run the mast button was let go too early by the test script, so this part was recorded again) |
| Get out of every machine; walking again | all five |
| Phone held upright (412 × 915) and on its side (915 × 412), touch: all five panels, measured | no overlapping buttons. The emergency stop is always on screen. Buttons are at least 46 px high on the side and 52 px upright. On its side, the crane and workover lists scroll. |
| Phone upright (390 × 844) and on its side (844 × 390), touch, after the last layout fixes | coiled tubing: get in, power pack, grip, stripper, brake, faster, run in and pump with real touch taps; depth, weight, pressure and returns moved. Pickup: engine, drive, accelerator held by touch to 24–29 km/h. Both ways round. |
| Production inspection of 1i still opens | yes |
| Errors in the page | none |

Software graphics ran at 2 to 4 frames a second. The machines step at most 20 fixed steps per frame, so in the container they moved slower than real time. This says nothing about a phone. Nothing has been tried on a real phone.

## 3. Limits

- Between machines, the test moved the walker to the next door to save time. The drive itself went on the road the whole way. The game has no teleport for the player.
- All values are illustrative: speeds, pressures, weights, the crane capacity curve and the masses of the loads are chosen so the training responds believably. No real chart or rating is used.
- The coiled tubing cab is raised by an illustrative 1.5 m at the well. Screenshots 27 to 29 and the coiled tubing part of the recording come from the run made before that change, so they show the older, lower view. Screenshots 24, 25 and the phone screens show the raised cab.
- One workover operation only (pull and lay down one joint). There is no running back in, no well-control drill and no rig-up drive: the rig starts spotted at the well.
- Off the drilling site the player can now walk on the open ground after getting out of a machine, but the equipment on the other pads does not yet stop the walker. The pickup does stop on it.
- The drilling activities were not replayed in this stage. The drilling site and its code were not changed apart from the walkable ground beyond its edge; the existing tests of the rig all pass.

## 4. Evidence

Screenshots are in `docs/field-ops-1k/`, numbered in the order of the run: the field (01–04b), on foot to the pickup and driving (05–11), crane (12–16), workover rig (17–22), coiled tubing (23–29), slickline (30–33), production inspection (34) and phone screens (`m-…` upright, `l-…` on its side).

The demonstration recording is `docs/field-ops-1k/demo.webm`, about 4 minutes. It is cut from one continuous run and sped up 2 to 8 times, because software graphics ran at 2 to 4 frames a second. It shows the drive, the crane lift, the workover joint, the coiled tubing cycle and the slickline run.
