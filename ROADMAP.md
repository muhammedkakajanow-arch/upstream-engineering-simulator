# ROADMAP — Upstream Engineering Simulator (development queue)

Owner authorization (18 Dec 2026, Project Owner in Claude chat):

- **R1** — Stages 0–5 below are authorized for implementation without separate per-stage approval.
- **R2** — Integration branch `develop`. Claude merges its own PRs into `develop` when CI is green and the work is inside an authorized stage. **Only the Project Owner merges into `main`.**
- **R3** — Automation: scheduled runs plus Issue-triggered runs.
- ADR approval (Gate A and later), spending money, and irreversible deletions remain Project Owner decisions.

This file is the single queue that scheduled runs read. Each run takes the **first unchecked item** of the current stage, does it on a branch from `develop`, opens a PR to `develop`, merges it when CI is green, ticks the item here in the same PR and reports in the PR.

## Rules for every run

1. Verify `main`, `develop` and open PRs first. Never commit to `main`, never merge into `main`, never force-push.
2. One work item per run. If an item is too large, split it here into sub-items and do the first.
3. Simulation logic stays separate from rendering. All engineering values in prototypes are labelled **Illustrative (Class C)** unless a cited source supports a higher class. Never invent manufacturer data or standard values.
4. Third-party assets: CC0 or equivalent only, with source and licence recorded in `prototype/assets/LICENSES.md`. No paid assets, APIs or services.
5. A Project Owner decision is needed → open an Issue titled `OWNER DECISION — …` (decision, why owner, options, recommendation, what continues meanwhile) and continue with non-blocked items.
6. Pause switch: if an open Issue carries the label `pause-automation`, do nothing except report that automation is paused.
7. Report every completed item as a short comment on the PR: what changed, test/build results, CI run link, APK artifact link, screenshots, limitations.

## Stage 0 — Stabilization

- [x] Create `develop` from `main` (`5949811`) and land the prototype stack PR #18 → #20 → #22 into it.
- [x] Add this ROADMAP and set up scheduled automation.

## Stage 1 — Prototype 0.4: Visual Benchmark (presentation layer only; Gate A not required)

- [x] Blender (bpy) asset pipeline in `prototype/tools/blender/`: scripts → `.glb` in `prototype/public/assets3d/` (renamed from `assets/` to avoid clashing with Vite's build output folder).
- [x] Modern assets: triplex mud-pump skid with motor, mud tank with agitators, standpipe/manifold, drill floor and mast upgrade.
- [x] CC0 PBR materials and HDRI lighting (Poly Haven / ambientCG), ACES tone mapping, soft shadows.
- [x] Quality tiers (desktop / mobile) and a performance budget report (triangles, draw calls, frame time) — `prototype/docs/BENCHMARK-0.4.md`; real-device frame time is collected in the next item.
- [x] Screenshots desktop + phone, APK from CI, owner device test. **Owner result (18 Dec 2026, Redmi Note 13 Pro+, APK from CI run 50288367641, tier `medium`): about 97–111 FPS on the overview and Guided Lab scenes (video evidence supplied by the owner). Criterion ≥ 30 FPS met.**

## Stage 1b — Realism pass (presentation layer only; Gate A not required)

Owner authorization: 18 Dec 2026, "да, 1b" (Project Owner in Claude chat). Goal: close the visual gap to the owner's reference screenshots while staying on the **land rig** MVP and inside CC0/zero-budget rules. References are style targets only: no copying of commercial assets, brands or names.
Budget target: stable **60 FPS** on the owner's phone (Redmi Note 13 Pro+, tier `medium`), about 300–500 k triangles per frame (an estimate; each item must measure and report). Quality tiers keep lower-end devices usable. Each item adds measured numbers to `prototype/docs/BENCHMARK-0.5.md`.

- [x] 1b.1 Detail density: pipework, cable trays, valves and fittings, handrails, stairs, drill-floor clutter, tool boxes, drums, crates, light masts, containers; instancing to keep draw calls low. Split into sub-items (rule 2, 19 Dec 2026):
  - [x] 1b.1a Mud-system pipework detail and instancing base: instanced detail kit (gate / butterfly / ball valves, bolted flanges, hammer unions, pipe stands, gauges) on the suction, discharge and return lines; equalizer lines, mud-gun lines, mixing hopper; tank suction-stub alignment fix. Measured in `prototype/docs/BENCHMARK-0.5.md` §2.
  - [x] 1b.1b Power and lighting: cable trays and cabling (generator / VFD house → drawworks, mud pumps, agitators), junction boxes, fuel and water lines, extra light masts and floodlights on mast and substructure. Measured in `prototype/docs/BENCHMARK-0.5.md` §3.
  - [x] 1b.1c Access completion: tank stairs, pump-skid walkways, toe boards, swing gates, ladders with cages; handrail posts instanced. Measured in `prototype/docs/BENCHMARK-0.5.md` §4.
  - [x] 1b.1d Drill-floor and site clutter: tool boxes, drums, crates, pallets, storage containers (generic, unbranded); instanced placements. Also re-place the three CC0 propane tanks and one jerrycan that `rig.js` has put inside the footprint of mud tank 3 since 0.4 (found in 1b.1b, see `BENCHMARK-0.5.md` §3.7). Measured in `BENCHMARK-0.5.md` §5.
- [x] 1b.2 Material weathering: rust, dirt, oil streaks, chipped paint, decals, safety markings and tag plates (generated masks plus CC0 textures); per-material roughness variation. Measured in `prototype/docs/BENCHMARK-0.5.md` §6.
- [x] 1b.3 Lighting and atmosphere: day, sunset and night from one HDRI, light pools of the floodlights, lamp glow, contact shading on the pad, haze, exhaust smoke, dust. Decided against: bloom and screen-space ambient occlusion (full-screen passes, too costly for the phone target) and a flare flame (the flare does not burn in normal drilling). `prototype/docs/BENCHMARK-0.5.md` §7.
- [x] 1b.4 Living scene: rotary table, travelling block, shaker, blinking obstruction lights, 15 crew figures with PPE and work, walk and signal poses, two driving vehicles, windsock; all purely visual.
- [x] 1b.5 Camera and UX: a framed view for each of the 38 catalogue items, smooth flights, zoom bar, touch and keyboard control, layout for desktop, phone and landscape.
- [ ] 1b.6 Owner device test (day and night, orbit and walking, geology; APK from CI): accept or adjust the budget. **First part received 25 Dec 2026** (web version on the owner's phone): 48–57 frames per second in five views, below the target of 60. Still open: «Rocks under the seabed», the APK, warmth, voice. Values and what they do not say: `prototype/docs/BENCHMARK-0.5.md` §8.

## Stage 1c — Interactive learning layer (presentation only; Gate A not required)

Owner authorization: 22 Dec 2026, «Одобряю добавить этап 1c (пункты 1c.1–1c.3) в ROADMAP» (Project Owner in
Claude chat). Order: **1b.2 first, then 1c.1–1c.3, then 1b.3 onwards.** Game-like, simulation-style learning;
ideas only from the owner's reference video, no copied graphics, names or text. On-screen texts in Russian,
marked illustrative (Class C) unless a cited source supports more; full RU/EN localization stays in Stage 6.
No operational competence assessment here (that is Stage 5).

- [x] 1c.1 Equipment hotspots: tap a marker on the rig to open a short card (what it is, what it is for). 17 markers, Class C texts; report in `prototype/docs/LEARN-1c.md` §1.
- [x] 1c.2 «Путь раствора»: guided camera tour of the mud circulation (tank, pump, standpipe, drill string, bit, annulus, shaker, tank), 13 stops with a schematic view underground and an ordering exercise. `prototype/docs/LEARN-1c.md` §2.
- [x] 1c.3 Mini-game «Найди оборудование»: find-the-equipment tasks with points and stars, two levels. `prototype/docs/LEARN-1c.md` §3.

## Stage 1d — Explorable living site (presentation only; Gate A not required)

Owner authorization: 22 Dec 2026, «MASTER AUTONOMOUS MISSION — Transform Upstream Engineering Simulator into a realistic,
fully interactive 3D drilling-facility simulation» (Project Owner in Claude chat, with a video reference). Scope taken from it:
everything that is presentation, exploration and learning. It does **not** open Stage 2: the directive itself keeps Gate A.
Reference analysis and gap table: `prototype/docs/REFERENCE-ANALYSIS-1d.md`. Report: `prototype/docs/SITE-1d.md`.

- [x] 1d.1 Free exploration: tapping equipment and people on the 3D model, walking in first and third person with stairs and collisions, joystick, mini-map.
- [x] 1d.2 Whole site: camp, workshop, stores, crane, vehicles, water pit, choke manifold, gas separator, flare line, terrain, roads.
- [x] 1d.3 «Проверка знаний»: self-check with explanations (28 questions). Not a competence assessment (that is Stage 5).
- [x] 1d.4 Search and offline helper for typed and spoken requests.
- [x] 1d.5 Reading aloud and spoken questions through the engines of the device or browser; synthesised site sound. **Voice on a real Android phone is not tested yet** (part of 1b.6).
- [ ] 1d.6 Comparison with DrillScope3D (**blocked**: the APK is in a repository this automation cannot access; the owner has to attach it or put the file into a release of this repository).
- [x] 1d.7 Interiors: driller's cabin and doghouse can be entered; two screens in the cabin show the illustrative model; «За пультом» with a five-step exercise. `prototype/docs/LEARN-1c.md` §8.
- [x] 1d.10 Close-up detail outside: mud pumps, top drive, BOP, shaker (split off from 1d.7). Done as 1e.4.
- [x] 1d.8 Component inspection, mud pump: «Насос в разрезе» with moving piston and valves, eight parts and a worn discharge valve. `prototype/docs/LEARN-1c.md` §7. Further equipment (BOP, shaker, top drive) as new items when needed.
- [x] 1d.9 Performance after the first device test: shadows of still things are kept (heaviest frame of the overviews 40 % and 33 % smaller by triangles), «Auto» tries one careful step of resolution, a speed test for one tap and one screenshot, layout defects from the owner's pictures. The gain on the phone is not measured yet (1b.6). `prototype/docs/BENCHMARK-0.5.md` §9.

## Stage 1e — Reliability, two languages, realism, working equipment (presentation and prototype models; Gate A not required)

Owner authorization: 23 Dec 2026, «APPROVED DEVELOPMENT DIRECTIVE — Realism, bilingual experience, startup reliability and interactive
equipment operations» (Project Owner in Claude chat). It keeps Gate A: no kernel, no ADR decision. Equipment behavior is written as
small deterministic prototype models beside the circulation PoC, Class C, to be ported when Stage 2 opens.

- [x] 1e.1 Start-up: cause of the hanging start found and removed, staged loading with real progress, retry, fallback, lost graphics context. `prototype/docs/STARTUP-1e.md`.
- [x] 1e.2 English (default) and Russian for the whole application, glossary, tests for missing texts, voice in both languages. `prototype/docs/I18N-1e.md`. Real voices are not tested yet (1b.6).
- [x] 1e.3 Rendering quality: benchmark, materials, light, quality settings Auto / Low / Medium / High, levels of detail (takes over 1d.9 as far as possible without the owner's device). `prototype/docs/REALISM-1e.md`.
- [x] 1e.4 Equipment close-up: mud pumps, top drive, drawworks, BOP, shaker, manifolds (takes over 1d.10). `prototype/docs/REALISM-1e.md`.
- [x] 1e.5 Reusable equipment-operation framework: Learn, Guided, Practice, Assess on prototype models with state. `prototype/docs/OPS-1e.md`.
- [x] 1e.6 Modules: mud pump, circulation, tanks and manifold.
- [x] 1e.7 Modules: shaker, driller's cabin, drawworks and top drive, BOP recognition. Self-checks only; competence assessment and `SCN-DRL-MUD-001` stay in Stage 5.

## Stage 1f — Visual fidelity and geology (presentation and isolated prototype models; Gate A not required)

Owner authorization: 24 Dec 2026, «MISSION: TRANSFORM THE UPSTREAM ENGINEERING SIMULATOR INTO A HIGH-FIDELITY INDUSTRIAL 3D ENVIRONMENT
AND GEOLOGICAL DRILLING SIMULATOR» (Project Owner in Claude chat). It keeps Gate A: no kernel, no ADR decision, no rock mechanics.
The geological block is an invented teaching model, Class C, kept apart from the circulation PoC and to be reviewed when Stage 2 opens.

- [x] 1f.1 Reference video and pictures analysed, quality audit, measurable requirements. `prototype/docs/REFERENCE-VIDEO-VISUAL-ANALYSIS.md`.
- [x] 1f.2 Materials, light, tools on the drill floor, people. `prototype/docs/VISUAL-FIDELITY-UPGRADE.md`.
- [x] 1f.3 Geology: architecture, sources, deterministic model of formations, folds, fault, unconformity and well. `prototype/docs/GEOLOGICAL-SIMULATION-ARCHITECTURE.md`, `prototype/docs/GEOLOGY-REFERENCE-AND-EVIDENCE-REGISTER.md`.
- [x] 1f.4 Geological block below the rig: rocks to select, cross-section with depth scale, structures with explanation.
- [x] 1f.5 Bit in the rock: prototype with PDC and roller-cone bit, growing borehole, cuttings, change of formation.
- [x] 1f.6 Cores, cuttings and simplified logs side by side with the formation.
- [x] 1f.7 Measurement, phone sizes, Android build with the geology: smoke test on the emulator opens the block and the bit. Frame rate on a real phone stays in 1b.6.

## Stage 1g — Integrated offshore environment prototype (presentation and isolated prototype models; Gate A not required)

Owner authorization: 24 Dec 2026, «MASTER DEVELOPMENT DIRECTIVE — STAGE 1g: INTEGRATED ONSHORE / OFFSHORE ENVIRONMENTS» (Project Owner in Claude chat).
One application, two environments; Onshore stays complete and is the default. Original 3D models, exploration and illustrative exercises, Class C.
It does **not** approve Stage 2, the kernel, any ADR or a validated offshore simulator; Stage 8 stays later and separate.
One item per PR; a green PR may be merged into `develop` and the next item started without asking.

- [x] 1g.1 Assessment and architecture, choice ONSHORE / OFFSHORE, separate loading, way there and back. `prototype/docs/OFFSHORE-ENVIRONMENT-ARCHITECTURE.md`, `prototype/docs/OFFSHORE-REFERENCE-AND-EVIDENCE-REGISTER.md`.
- [x] 1g.2 Marine foundation: sea, horizon, depth, sea floor, underwater view, light, scale.
- [x] 1g.3 Jack-up drilling rig with walking areas and collision.
- [x] 1g.4 Fixed production platform: jacket, piles, decks, process areas, walking areas.
- [x] 1g.5a Supply vessel beside the platform, pedestal cranes that move, a load on its way between both.
- [x] 1g.5b Illustrative lifting exercise with the crane (Learn / Guided / Practice / Assess).
- [x] 1g.6a Offshore exploration: places on both installations and under water with cards, search, helper, voice, markers and ways on foot, both languages.
- [x] 1g.6b Offshore learning: guided tours, find the equipment, self-check with offshore questions, start page.
- [x] 1g.7 Geology below the sea floor through the shared model, phone sizes, memory, APK size, regression, final report (section 10 of the architecture document). Frame rate on a real phone stays in 1b.6.

## Stage 1h — Modernization of the existing simulator (presentation and isolated prototype models; Gate A not required)

Owner authorization: 26 Dec 2026, «MASTER MODERNIZATION DIRECTIVE — Human Realism, Physical Interaction, Offshore Drilling Integration, Geology, Equipment, Voice Assistant and YAZ Energy Branding» (Project Owner in Claude chat).
Improves what exists; no replacement application, no second system beside a working one. Everything stays illustrative (Class C).
It does **not** approve Stage 2, Gate A or any ADR, and it does not change the architecture, story, saves or modes of OUTBREAK.
One item per PR; a green PR may be merged into `develop` and the next item started without asking. Audit, baseline and results: `prototype/docs/MODERNIZATION-1h.md`.

Priority 1 — fundamental defects
- [x] 1h.1 Collision: player, people, vehicles, loads on a crane and small things that were not in the walking grid; vehicles stop, people go around.
- [x] 1h.2 Geology that is easy to find and visible in the main simulator, onshore and offshore; block and wellbore cutaway clearly told apart.
- [x] 1h.3a Jack-up beside a fixed wellhead platform: cantilever over the platform, drill string in line with one of nine well slots, stair and bridge to the production platform, all of it on foot and under water.
- [x] 1h.3b Positioning exercise: bring the rig beside the platform, legs down, test the ground, raise the hull, extend the cantilever, move the drill floor over the selected slot, lock it. Learn, two guided lessons, practice and assessment.

Priority 2 — physical interaction
- [x] 1h.4a Hands on the mud pumps: walk there, turn wheels, move levers, open the flap, press buttons; every action is a command of the existing machine model. All lessons of the pump on foot, phone and desktop.
- [x] 1h.4b The crane of the platform worked on foot: portable control unit on a strap and a radio as real objects in a cabinet at the rail; take, carry, use, hang back; the lessons of the lift from beginning to end.
- [x] 1h.4c The driller's place worked by hand: a detailed desk with hoisting lever, brake, switches, dials and buttons; own arms on them, one hand stays on the lever; the lessons of the console and of the hoist from beginning to end.
- Manifold valves and the panel of the preventers need walkways and control stations that are not there yet. They are worked by hand as soon as their group in 1h.7 brings these.

Priority 3 — human realism
- [x] 1h.5a People with a skeleton on all installations: bodies, faces, hands, workwear and PPE; walking and stairs without sliding, work with both hands, tools, radio; the player's figure in the view from behind. Came before 1h.4, because a hand that presses a button needs a body.
- [x] 1h.5b Ladders with this body: onto the mud tanks, onto the landings of both cranes of the jack-up and onto the gas dehydration column of the platform; hands and feet on the rungs, a gate that swings, the walkway past the shaker.
- [x] 1h.5c Doors opened by hand, pulled from outside and pushed from inside, that fall shut by themselves: driller's cabin on both rigs, crew room on land, switch room and control room of the platform.
- [x] 1h.5d Lifting with bent knees, carrying and putting down: toolbox, bucket, box for two hands; talking to everybody of the crew, bringing seven of them what they ask for. On land, on the jack-up and on the platform.
- [x] 1h.5e The crew among themselves on all three installations: pairs who talk and listen, a helper who hands the mechanic a spanner, stops on a round, a box that is carried across the deck.
- OUTBREAK can take over the shared people at its next explicit synchronization, not before.
- [ ] 1h.6 The player's own figure from the owner's photographs. Waits for the photographs; they stay private and never enter the repository.

Priority 4 — equipment
1h.7 Equipment and instruments in coherent groups after the gap list in section 16 of the report. Every group brings machines that work, gauges that follow the illustrative model, and exercises. One PR each.
- [x] 1h.7a Making a connection on the land rig: elevators and links that move, slips, iron roughneck with rollers, wrenches and gauges, a stand from the racking board to the joint, a second panel in the driller's cabin; three lessons, free practice and self-check, on the screen and by hand.
- [x] 1h.7b Solids control on the land rig: desander, desilter and centrifuge behind the shaker with two panels, chutes and a third cuttings bin; the way from sand to the finest solids as one exercise, on the screen and by hand at both places.
- [x] 1h.7b2 The other fluid machines by hand: panel and rack of screens at the shaker, panel of the mud tanks, valve levers above the rails, five places along the decks.
- [x] 1h.7c Control unit of the preventers: board with three levers, cover, switches, valve and gauges; an exercise on energy that is stored before it is needed, on the screen and by hand. Shares of full only, no pressures or limits of real equipment, no well-control procedure.
- [x] 1h.7c2 Choke manifold: nine numbered valves, two chokes, gauges and a new panel for the remote choke on the drill floor, with an exercise on tracing the way of the mud, on the screen and by hand. No pressures, no well-control procedure.
- [x] 1h.7d Production, part 1: exercise at the test separator of the platform: taking a well in, pressure and levels, measuring, protection and emergency stop, with the vessel cut open; on the screen.
- [x] 1h.7d2 The same by hand: at the panel of the separator one presses, turns the valves to a place, pushes the emergency button in and pulls it out.
- [x] 1h.7d3 Production, part 2: export pumps and oil meters: filling, venting, starting, changing from one pump to the other, comparing two meters; on the screen and by hand.
- [x] 1h.7e Power on the land rig: three diesel generators, a switch house to walk into, drives; bringing generators into step, sharing the load, coming back after a blackout; on the screen and by hand.
- [x] 1h.7f Safety at sea, part 1: control room of the platform with screens that follow the plant, gas and flame detectors, alarm, shutdown, relief to the flare, fire pump and water above the export pumps; on the screen and by hand. No emergency plan of a real platform.
- [x] 1h.7f2 Safety at sea, part 2: what people do after the alarm: muster area with a board of tags, counting and reporting, lifeboat with straps, winch, brake, engine and hooks; on the screen and by hand. No emergency plan and no manual of a boat.
- [x] 1h.7f3 Safety at sea, part 3: helideck: crane, loose things, deck crew, foam, wind, red lights and the word to the pilot; a helicopter that comes, turns away and leaves; passengers and wedges; on the screen and by hand. No procedure of a real helideck.
- [x] 1h.7g Mixing hopper: jet, gate, sacks of two powders, blocked throat, hanging powder, mud that comes up, water, sample; on the screen, where one of the crew pours, and by hand, where the player carries the sack. No recipe and no rates.
- [x] 1h.7h Production, part 3: gas compressor with scrubber, oil pump, line back, alarm panel and air coolers with fans: starting, surge, stopping, the lamp that came first, drops in the scrubber, four causes of a reading that drifts; on the screen and by hand. No pressures, speeds, limits or procedure of a real machine.
- [x] 1h.7i Production, part 4: first well with its Christmas tree, manifold with two ways for each well and the panel of the wells: opening a cold well, choke, inhibitor, test header, shutting in, protection, four causes of changed gauges; on the screen and by hand. No pressures, limits or procedure of a real well.

Priority 5 — voice
- [x] 1h.8 Voice assistant: explains what is on the screen, answers prepared questions, understands a set of spoken commands, guides exercises; free and on the device.

Priority 6 — graphics and identity
- [x] 1h.9 Materials, light, water, weathering and interiors of all worlds within the phone budget:
  - [x] 1h.9a Light: shade under decks and between machines, rooms lit by their own lamps, eyes that get used to the shade; on land and at sea, worked out before and stored with the models.
  - [x] 1h.9b Water, sky and air at sea: far waves without a repeating pattern, white caps, the installations mirrored in the water, clearer air, wet decks, lamps of the neighbouring installation at night.
  - [x] 1h.9c Surfaces near the eye: hulls and quarters of painted steel plates with weld seams, clean rooms with wall panels and ceiling tiles, stains without mirror lines; ground, floors and equipment were looked at and kept.
  - [x] 1h.9d Below the ground, and one more look at speed and size: worn steel of the bit and the drill string, a core box of boards; compressed surface pictures and lighter shadow maps, so that the scene needs about half of the graphics memory; smaller models in the app package.
- [x] 1h.10 "YAZ Energy" as plain lettering on the start, training and result screens; training report on one page. No invented logo, no claim of approval.

## Stage 1i — Onshore production field (presentation and isolated prototype models; Gate A not required)

Owner authorization: 1 Jan 2027, «ONSHORE PRODUCTION FIELD EXPANSION — Artificial Lift Systems, Producing Wells, Field Infrastructure and Interactive 3D Completion Inspection» (Project Owner in Claude chat).
The owner asked for a Draft PR and no merge: this stage is not merged by automation. Everything stays illustrative (Class C); no manufacturer data, ratings or dimensions.
Results, screenshots and limitations: `prototype/docs/PRODUCTION-1i.md`.

- [x] 1i.1 Production pad beside the land rig: wells with a sucker rod pump, an ESP and a hydraulic jet pump, their surface equipment, gathering manifold, flowlines and a gathering line to the edge of the world, power and cable routes; «Inspect completion» from the card of each well: turn, zoom, move, select parts with English and Russian names and descriptions, section, clear or hidden casing, exploded view, motion of the lift. MASTER, HIGH and MOBILE models from one generator.

## Stage 1j — Well intervention (presentation and isolated prototype models; Gate A not required)

Owner authorization: 1 Jan 2027, «STAGE 1j — REALISTIC WELL INTERVENTION SYSTEMS — Slickline Unit, Coiled Tubing Unit, Surface Equipment, Downhole Tools and Interactive 3D Inspection» (Project Owner in Claude chat).
Built on Stage 1i (PR #108, not merged): its Draft PR targets the branch of PR #108 and is not merged by automation. Everything stays illustrative (Class C); no manufacturer data, branding, ratings or dimensions.
Results, screenshots and limitations: `prototype/docs/INTERVENTION-1j.md`.

- [x] 1j.1 Service pad beside the production pad with a slickline unit and a coiled tubing spread (reel trailer, injector and gooseneck, pressure-control stack, pump truck, fluid tanks); one job at a time rigged up at a producing well, chosen on the card; seven new entries in the 1i inspection view (unit, pressure control and toolstring for slickline; unit, injector, pressure control and downhole assembly for coiled tubing) with make-ups, a tool library and motion. MASTER, HIGH and MOBILE models from one generator.

## Stage 1k — Onshore field operations from the operator's seat (presentation and isolated prototype models; Gate A not required)

Owner authorization: 2 Jan 2027, «ADDITIONAL REQUIREMENT — FULL FIRST-PERSON COILED TUBING UNIT OPERATION» and «MASTER STAGE 1J — ONSHORE FIELD OPERATIONS, WELL INTERVENTION AND FIRST-PERSON EQUIPMENT CONTROL» (Project Owner in Claude chat).
Built on Stage 1j (PR #109, not merged): its Draft PR targets the branch of PR #109 and is not merged by automation. Everything stays illustrative (Class C): simplified training controls, no operating procedure, load chart, rating or data of any real machine.
Results, screenshots and limitations: `prototype/docs/FIELD-OPS-1k.md`.

- [x] 1k.1 One operator framework for five machines (enter by the door, first-person seat or platform, only that machine's controls and instruments, emergency stop, get out beside it): a field pickup driven on the real roads from the rig to the production pad; a mobile telescopic crane on a new equipment yard with outriggers, slewing, boom, telescope, hoist and hooking, lifting and setting down loads with a simplified load moment limit; the slickline winch and the coiled tubing unit (reel, injector, run in and pull out, power pack, pump, gauges) moving the 1j models; a workover rig spotted at the ESP well with mast raising, top section, drawworks, block, elevator, slips and laying down one joint. MASTER, HIGH and MOBILE models from one new generator.

## Stage 1l — Well service base of the onshore field (presentation and isolated prototype models; Gate A not required)

Owner authorization: 2 Jan 2027, «MASTER STAGE 1L — COMPLETE ONSHORE WELL INTERVENTION SITE MODERNIZATION» (Project Owner in Claude chat).
Built on Stage 1k (PR #110, not merged): its Draft PR targets the branch of PR #110 and is not merged by automation. Everything stays illustrative (Class C): no site plan, design rule, safety distance, capacity or rating of any real site.
Results, screenshots and limitations: `prototype/docs/SERVICE-SITE-1l.md`.

- [x] 1l.1 One fenced service base round the 1j service pad and the 1k crane yard: gates (wide gate, main gate with gatehouse and barrier, people's gate), concrete roads, kerbs, drainage, cable trench, markings; a bunded fluid area (tanks, mixing, pumps, filters, manifold, transfer line), support and personnel strip (office, first aid and PPE, shelter, generator, distribution, compressor, eyewash and shower, fire points, windsock, assembly point), tubing racks, workshop, car park, waste area, lifting zone, rig mats at the wells; signs in both languages. Scenery blocks walking and the pickup on the production pad and the base. MASTER, HIGH and MOBILE models from one new generator.

## Stage 2 — Kernel foundation (needs Gate A: ADR-03, 06, 09, 13, 14, 15)

- [ ] Kernel state store, command gateway, fixed-step scheduler, event log, units dictionary.
- [ ] Port the circulation model onto the kernel; keep all existing tests green.

## Stage 3 — Land rig v1

Note (22 Dec 2026): Stage 1d delivers the visible part of both items as presentation. They stay open here until the kernel exists and equipment has state.

- [ ] Full rig layout (substructure, drawworks, top drive, pipe rack, catwalk, mud system, power).
- [ ] Navigation: orbit + walk mode; LOD; phone performance budget.

## Stage 4 — Engineering models Class B (with cited sources)

- [ ] Pump displacement / efficiency model, pressure-loss model, pit volume balance.
- [ ] EDR-style driller display.

## Stage 5 — Driller workflow and first scenario

- [ ] Virtual crew (deterministic), SCN-DRL-MUD-001 reduced pump performance, Learn / Practice / Assess, scoring.

## OUTBREAK — optional survival game (separate queue; Gate A not required)

Owner authorization: 25 Dec 2026, «Outbreak тоже одобряю» (Project Owner in Claude chat), answering the question whether to approve
the proposed architecture and the first episode «Щит на 22 жетона» as a separate edition of the app, with a section of its own
here, and simple shapes first without finished graphics. This covered D1 and D2.

Second owner authorization: 25 Dec 2026, «MASTER DEVELOPMENT DIRECTIVE — OUTBREAK EXPANSION» (Project Owner in Claude chat): the
visual and gameplay upgrade of episode 1, believable people and animation, climbing vertical ladders, more interaction and sound, and
two more campaign levels. Authorized: D3.1–D3.4, D5 and D6, each as its own pull request into `develop`, merged when CI is green.
**Not authorized: D4** (separate APK), anything of `main`, Gate A, Stage 2 or PR #8, paid assets or services, firearms.
Shared files of the simulator may only get opt-in additions to walking and animation, with a test that the simulator behaves as before.

The simulator always comes first: this queue never holds up an item above. The game is fiction, not training and not a safety
instruction. Binding rules: nothing of the game in the normal web build or APK; game code runs only after the player opens it; its
saves are separate from the training progress; no weapons; no third environment in `environments.js`; no copied characters, story,
places, puzzles, pictures, sound or names; only the command `SYNC OUTBREAK DLC WITH THE LATEST UPSTREAM PROJECT` starts a synchronization.

- [x] D1 Connection: list of add-ons (`src/core/addons.js`, empty in the normal build), a world handed to the scene from outside (`scene.load({ guest })`), way in and out with every call guarded (`src/app/addons.js`). `tools/check_editions.mjs` proves that the normal build has no file and no word of the game; `tools/check_addons.cjs` that a failure of the game leaves the simulator running. Synchronization procedure: `prototype/dlc/outbreak/docs/SYNC.md`.
- [x] D2 Grey-box episode 1 «Щит на 22 жетона» («Twenty-two tags»): playable from start to end in English and Russian, simple shapes, deterministic rules, save, two outcomes. Limits (they stay in force): at most 1.5 MB in the APK, interior on `medium` at most 100 draw calls and 150 000 triangles. Done: played to both ends by a test player and in the browser, on phone and desktop size; measurements and open questions in `prototype/dlc/outbreak/docs/D2.md`. Not yet played by a person on a phone.
- [x] D3.1 Climbing vertical ladders: a movement of its own (`src/nav/climb.js`), switched on only where the game puts the player on a ladder; stop and go on, up and down, first and third person, finger and keys. Episode 1 gets the ladder of the crane with a landing, the ladder of the process column and a hatch between the switch room and the control room. Report: `prototype/dlc/outbreak/docs/D3.md`.
- [x] D3.2 Believable people: figures with faces, hair, work clothes and different builds, walking without sliding, more kinds of behaviour, own body of the player, near and far models; 22 crew members that always look the same. Base body from MakeHuman (CC0), clothes, hair, pictures and movement of our own; view from behind in the pause. Report: `prototype/dlc/outbreak/docs/D3.md`. Not yet device-verified.
- [x] D3.3 The place as a real installation, from parts that later levels use again; light, wear, emergency light, traces of the people who lived there.
  - [x] D3.3a The quarters: nine rooms and the corridor furnished with about 80 parts of our own, computed light for lamps, emergency lamps and open doors, dirt and wear, papers in both languages, traces that appear as the story goes on. Report: `prototype/dlc/outbreak/docs/D3.md`. Not yet device-verified.
  - [x] D3.3b Control room and switch room as rooms with a light of their own, the decks with what people left there: equipment, screens, lit signs, warning lights, puddles, tape and tarpaulins in the wind; 39 more parts. Report: `prototype/dlc/outbreak/docs/D3.md`. Not yet device-verified.
- [x] D3.4 Sound of the place, more things to use, and the two modes «Investigation» and «Survival» with rules of their own.
  - [x] D3.4a Sound: every place with its own wind, sea, machines and ventilation, steps that sound like the floor, sounds dulled by walls and shut doors and coming from the side of the open door, voices without words for everybody who speaks, alarm and captions; all made by the browser, no sound file, no service. Data files packed: the game is 212 kB smaller. Report: `prototype/dlc/outbreak/docs/D3.md`. Measured, not yet heard by a person, not yet device-verified.
  - [x] D3.4b More to use and people who react: cameras and bells, wedges under doors, 10 places to search, things to examine; five people with rounds of their own who hear, hide, panic and come along; trust with consequences; a painter who can be led out. Both endings and old saves stay. Report: `prototype/dlc/outbreak/docs/D3.md`. Not yet played by a person, not yet device-verified.
  - [x] D3.4c The two modes: «Investigation» as before, and «Survival» («Ten minutes»): the vessel waits ten minutes, four people have to be brought out, with breath, wounds, wedges, extinguishers and a clock, no weapon. Rules and saves are separate, older saves go on. Report: `prototype/dlc/outbreak/docs/D3.md`. Not yet played by a person, not yet device-verified.
- [x] D5 Campaign frame (choices, evidence and fates carried on; saves of D2 stay usable) and level 2 «Below the deck».
  - [x] D5a Campaign frame: chapters with places, saves and results of their own, loaded only when they are played; results of older versions count; what a chapter ends with is handed on to the next. Nothing new to see yet. Report: `prototype/dlc/outbreak/docs/D5.md`.
  - [x] D5b Level 2 «Below the deck»: the machinery module under the lower deck, eight rooms, walkways over the sea and two ladders; six people who no longer know who of them is real, an emergency diesel to be started, somebody who answers every telephone; choices that chapter 3 gets to know. Texts of all chapters packed, so the edition stays under 1.5 MB. Report: `prototype/dlc/outbreak/docs/D5.md`. Not yet played by a person, not yet device-verified.
- [x] D6 Level 3 «The last signal», endings of the campaign, final report: the mast to be climbed and the vessel called, people brought together, a list with three cabins that says who goes on board, a word that proves who writes it; six ends, choices of chapters 1 and 2 count. Report, with a summary of the whole expansion: `prototype/dlc/outbreak/docs/D6.md`. Not yet played by a person, not yet device-verified.
- [ ] D4 Separate APK on the owner's phone (**not authorized**).

## Later (not yet authorized)

Stage 6 persistence, replay, RU/EN localization · Stage 7 release candidate and Google Play internal testing · Stage 8 offshore, well control, intervention.
