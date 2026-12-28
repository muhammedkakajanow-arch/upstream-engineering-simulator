# Stage 1e.5–1e.7 — Working equipment: framework and seven modules

The learner operates machines. Every action changes the state of a small deterministic model, the 3D model follows that state, and the
lesson checks the state. Logic and texts are in sections 1 to 8, the screen and the 3D machines in section 9.

**Кратко (RU):** семь машин, 29 уроков. Ученик сам открывает задвижки, пускает насос, поднимает талевый блок, ставит клинья, настраивает
вибросито. Действие меняет состояние модели, и 3D-машина движется вслед за ним. Четыре вида уроков: показ, шаг за шагом, свободная практика,
самопроверка. Ошибки объясняются. Это учебная модель класса C, а не инструкция и не аттестация.

**Status and limits**

- Prototype code beside `src/sim/circulation.js`. It is **not** the Stage 2 kernel and claims nothing about its architecture (Gate A is closed). It is to be ported when Stage 2 opens.
- **ILLUSTRATIVE (Class C)** throughout. The numbers are chosen for a believable response. They are no data of real equipment, no limits and no settings.
- Results are a self-check. Every result carries the sentence that it is no exam and confirms no qualification. `SCN-DRL-MUD-001` and competence assessment stay in Stage 5.
- Lessons teach cause and effect. They are no field procedures, and the notes of all modules say so.

## 1. Files

| File | Task |
|---|---|
| `src/ops/machine.js` | `createMachine`, `dispatch` → `{ ok, key }`, `tick` (fixed step of `src/sim/circulation.js`), `viewOf`, save and restore |
| `src/ops/training.js` | runs one lesson: `createTraining`, `act`, `advance`, `back`, `replay`, `answer`, `handIn`, `tickTraining`, `trainingView`, `sceneOf` |
| `src/ops/progress.js` | best result per lesson, storage injected, versioned |
| `src/ops/modules/*.js`, `src/ops/index.js` | the seven modules, `MODULES`, `moduleById`, `moduleFor(itemId)`, `moduleView(module)` |
| `src/i18n/locales/{en,ru}/ops.json` | all texts: `ops.common`, `ops.<module>` |
| `test/ops.models.test.js`, `test/ops.lessons.test.js`, `test/ops.texts.test.js`, `test/opsPlayer.js` | 114 tests and the scripted players |

`src/learn/consoleTask.js`: one function is now exported (`beginConsoleStep`), because the cabin module runs the same five steps.

## 2. How the four kinds of lesson work

| Mode | What happens | Finished when |
|---|---|---|
| `learn` | the runner operates the machine itself; the learner looks, goes on, back, or repeats a demonstration | the last step was seen |
| `guided` | every step has a goal on the machine state and a sentence that names what is missing now. All actions work at any time. Steps already fulfilled in another order are passed one by one and still explained. Unwise actions are carried out, count as mistakes and are explained | the goal of the last step is reached; stars by the number of mistakes |
| `practice` | no steps; every accepted action and every notable change gets a cause-and-effect comment; a list of things to find out | everything on the list was found (practice goes on) |
| `assess` | a seeded start, no help and no comments. The learner acts, names the cause where there is one (the first answer counts), and hands in | criteria over the end state and the history; essential ones must all be met |

Hints get clearer: at first only the sentence, after one mistake or some time without progress the part, then the control.

## 3. Modules

| Module (items) | Lessons | Moves | Effects |
|---|---|---|---|
| `mudPump` (`hs-mud-pump-1`, `hs-mud-pump-2`) | learn `works` · guided `bringOnLine`, `stopBleed` · `practice` · assess `onLine`, `whatIsWrong` | `suction_valve`, `discharge_valve`, `bleed_valve`, `relief`, `needle`, `drive` | `reliefFlow`, `bleedFlow`, `knock`, `lineFlow`, `opened` |
| `circulation` (`hs-standpipe`, `hs-flowline`, `hs-drill-string`, `hs-annulus`) | learn `reading` · guided `settle` · `practice` · assess `whatChanged` | `standpipe_valve`, `needle`, `drive`, `shaker`, `relief` | `flowIn`, `flowOut`, `pit`, `overflow` |
| `tanks` (`hs-mud-tanks`, `hs-mixing-hopper`) | learn `works` · guided `drawThree` · `practice` · assess `lineUp` | `tank1_suction`…`tank3_suction`, `equalizer12`, `equalizer23`, `agitator1`…`agitator3` | `level1`…`level3`, `sediment1`…`sediment3`, `returnFlow`, `draw`, `spill`, `air` |
| `shaker` (`hs-shaker`, `hs-cuttings`) | learn `works` · guided `setUp` · `practice` · assess `runsOff` | `deck`, `tilt`, `feed_gate` | `pool`, `overflow`, `cuttings`, `wet`, `screen { type, blinded }` |
| `hoist` (`hs-drawworks`, `hs-top-drive`, `hs-crown-block`) | learn `works` · guided `raiseLower`, `takeWeight` · `practice` · assess `hangOff` | `drum`, `brake`, `block`, `quill`, `slips` | `load`, `connected`, `stringHeight`, `limit` |
| `bop` (`hs-bop`) | learn `works` · `practice` · assess `whatCloses` | `annular`, `ram_pipe`, `ram_blind` | `hole`, `tight`, `seals`, `outOfService` |
| `cabin` (`hs-driller-cabin`) | guided `console` (the five steps of 1d.7), `combine` · `practice` | those of `circulation` and `hoist` | the same, and `cuttings` |

The specification named `hs-bop-control`; the catalogue has `hs-bop-accumulator` for the control unit. Since ROADMAP 1h.7c it has a module of its own, `closing` (docs/MODERNIZATION-1h.md, section 19). `hs-choke-manifold` has `manifold` since 1h.7c2 (section 20 there).
Ranges of all moves and effects stand above `scene` in each module.

## 4. State, behavior and assumptions

What the learner cannot see (hidden fault, anomaly, onset) is in the state and never in the view; a test compares the views.

| Module | State variables | Behavior and assumptions |
|---|---|---|
| `mudPump` | positions and commands of `suction`, `discharge`, `bleed`; `running`, `target`, `spm`, `phase`; `fill`, `lineFlow`, `bleedFlow`, `reliefFlow`; `psi`, `behind`; `relief`; `fault`, `inspected`, `renewed` | Delivery = strokes × prototype displacement × filling. Pressure of the open line = the quadratic law of the prototype. Closed line: pressure climbs, relief valve opens above everything the healthy pump makes, stays open until it is reset with the pump stopped. After a stop part of the pressure stays trapped. A closed discharge valve keeps it in the standpipe (`behind`), and it comes back when the valve opens. Blocked suction lets a fixed flow through, so the pump fills again at a low rate. A worn valve takes a fixed share and swings the needle once per turn; air takes a changing share. A part is opened only when the pump is stopped, the discharge valve is closed, the pressure is let out with the bleed valve left open, and the suction is closed. The second pump on the same line is named in the texts but not simulated; neither are leaking valves and the lockout of the drive |
| `circulation` | `pumpOn`, `targetSpm`, `spm`, `flowInGpm`, `flowOutGpm`, `sppPsi`, `pitBbl`, `strokes`; `valve`, `relief`, `shaker`, `flood`; `anomaly`, `onset`, `grow`, `reported` | Without an anomaly identical with `src/sim/circulation.js` (compared step by step in a test). Anomalies grow over some seconds: `losses` return less, `influx` adds a constant flow that does not stop with the pumps, `washout` and `restriction` change only the resistance, `pumpFault` lowers delivery and return at the same strokes. A stopped shaker loses mud after a while. In reality several changes come together and signals are weaker |
| `tanks` | `level[3]`, `suction[3]`, `eq[2]`, `agitator[3]`, `speed[3]`, `settled[3]`, `pump`, `flow`, `back`, `spilled` | Levels are shares of a full tank and change many times faster than on a rig. Open suction valves share the draw by level. No flow between tanks through the common suction line. Volume is conserved except for what spills and what is on its way in the well. Sediment narrows the outlet of its tank |
| `shaker` | `motor`, `amp`, `feedCmd`, `feed`, `tiltCmd`, `tilt`, `screen`, `blind`, `pool`, `over`, `lost`, `wet` | Pool = feed ÷ capacity; capacity from vibration, screen, angle and free openings. Screens are changed only on a deck that is still and empty. One shaker; the rest of the feed goes to another one that is not modeled |
| `hoist` | `height`, `v`, `lever`, `brake`, `limit`, `slips`, `seat`, `load`, `connected`, `rotating`, `rpm`, `ridden`, `landed` | Limited acceleration; braking curve before both ends of the travel (function only, no distances claimed); an electric drive that holds the drum when the lever is at stop. Weight passes between slips and hook over a small travel. The string is always held by the slips or by the connection (tested with random commands) |
| `bop` | `hole` (`pipe`, `collar`, `empty`), positions of `annular`, `pipeRams`, `blindRams`, `outOfService` | Recognition only: what fits around what. No pressures, no sequence, no closing times. The question is always what stands in the stack, not in the hole. Pipe rams of one fixed size, closed on the body of the pipe; tool joints and shear rams are only mentioned, variable bore rams not at all. The inside of the pipe stays open, and the texts say so (`well`: `around` instead of `tight`) |
| `cabin` | both states above and `bed` | Links: no pumping through a disconnected top drive, no disconnecting under pressure. Settled cuttings lie above the bottom; circulation washes them away, faster with rotation. No drilling, no depth |

## 5. Checks (as run in the build container)

`npx vitest run test/ops.models.test.js test/ops.lessons.test.js test/ops.texts.test.js`: 114 tests passed. They cover:

- same commands at the same steps give the same state; a refused command changes nothing; every reason to refuse has a case and a text;
- physical behavior of each module (relief valve, trapped pressure, conservation of mud, weight always supported, what is tight around what);
- all learn lessons run through; all guided lessons are finished by doing what the help sentence says, without a mistake, and also from random states a learner got into;
- a pump that is still running, open to the standpipe, under pressure or open to the tank cannot be opened, in any order of the steps; whoever tries it fails `whatIsWrong` on all 200 seeds;
- every unwise action of the texts is recognized; steps are accepted in another order;
- every assessment is solved with three stars for 200 seeds by a player that reads only what the screen shows; pressing every control in turn never passes one of them for 200 seeds; random players pass less than four in a hundred;
- pump faults and loop anomalies differ pairwise on the instruments;
- texts complete in both languages, no spare ones, no digits, abbreviations or foreign letters in spoken sentences; 200 random players leave every view complete and finite.

## 6. Technical statements and sources

Opened on 23 Dec 2026 through web search and page fetch (the tool returns excerpts and summaries, partly from stored copies, not the full layout of a page).
The statements are common knowledge of the trade and are used without numbers. A source here supports the statement; it does not raise the class of the model.

| Statement in the lessons | Source opened |
|---|---|
| A pump that meets a blocked way builds up pressure until something is damaged; a relief valve opens above its set pressure, leads the mud away and is reset after the cause is removed | US 6,918,407 (patents.google.com/patent/US6918407); NOV Mission Triplex Mud Pump Booklet (assets.nov.com): always provide a pressure-relieving valve |
| Pressure built up by a pump started against a closed standpipe valve burst a hose and killed a man | BSEE (then MMS) Safety Alert 90, December 1979 |
| Knocking of a mud pump comes among others from restrictions in the suction line, from air or gas in the mud and from washed-out valves | NOV Mission Triplex Mud Pump Booklet, section Pump Knocking |
| A pump that is not filled completely delivers badly and wears; air gets in through leaks | OSTI 6735383, "Know your triplex mud pump – 4" (abstract); trenchlesstechnology.com, inlet manifold of the mud pump |
| Cavitation is linked with too little supply for the speed of the pump | trenchlesstechnology.com (same article); drillingcontractor.org, mud pump cavitation (p=48334) |
| A worn valve lets fluid slip past, lowers efficiency and pressure | US 11,808,260 (patents.google.com/patent/US11808260) |
| Before work on a mud pump: lock it out and release the pressure through a valve close to the pump | IADC, Working on Mud Pumps (iadc.org/safety-meeting-topics/working-on-mud-pumps); lockout also OSHA eTool, Maintenance Activities; IADC Alert 08-14: a pump was started while a man was working on it, suction valve to be locked closed and bleed valve locked open |
| Pressure can stay in a line that is believed to be empty | BSEE Safety Alert 509 (a gas line; used only for the general point); IADC Alert 13-28 (iadc.org/?p=6404): pressure trapped in the lower part of a standpipe |
| Same strokes, pressure and both flows down: the pump. Pressure down with flows about equal: a hole in the string | drillingmetrics.com, Drillstring washout vs mud pump failure; PetroWiki, Kicks: a washout makes pump pressure decrease |
| Pressure up at an unchanged flow: a restriction such as a plugged nozzle | open-exam-prep.com, IWCF level 4, Plugged nozzles, float failures, washouts; cuttings in the annulus: PetroWiki, PEH Drilling Problems and Solutions |
| Losses: less comes back, the level in the tanks falls | SLB Energy Glossary, lost returns; PetroWiki, Lost circulation |
| Signs of a kick: more flow out at constant rate, pit gain, flow with the pumps off | PetroWiki, Kicks (primary signs); order of Rostechnadzor 408 of 19.12.2024, item 9 («прямые признаки», «перелив»); OSHA eTool, Well Control (rising mud level) |
| On a primary sign the well is shut in at once, the report follows | PetroWiki, Shut-in procedures; order 408, annex 4. Named in the texts, not taught |
| Falling pump pressure can also be a sign of a kick | PetroWiki, Kicks (secondary sign) |
| Agitators keep solids from settling; the shaker stands on the tank; the suction line links tanks and pumps | Wikipedia, Mud tank |
| Tanks have suction and equalization lines | Drilling Fluids Processing Handbook, chapter 5, excerpt on globalspec.com |
| Pool and beach on the shaker; mud that covers the last screen runs off the end and is lost; the angle of the basket controls the pool, uphill for a rush of mud | US 7,331,469 and US 7,278,540 (patents.google.com) |
| Small grains get stuck in the openings (blinding); finer meshes and lower conductance; angle set for the flow | Wikipedia, Shale shakers; PetroWiki Glossary, Blinding |
| Do not work on mud cleaning equipment in operation; switch off and lock out | IADC, Safety Around Mud Cleaning Equipment (iadc.org/?p=224233) |
| Slips are wedges that the weight of the string pulls tight; lifting the string frees them | SLB Energy Glossary, slips |
| Do not stop moving pipe with the slips; do not let slips ride on the pipe | drillingmanual.com/drilling-slips; dnaop.com, safety rules, item 6.5.19 (slips only after the string has stopped), item 6.5.16 for the wording «посадка колонны на клинья» |
| "Hang-off" means something else: the string supported on a closed pipe ram or in the wellhead | IADC Lexicon, Hang-off (iadclexicon.org/?p=3582) |
| One turn of the pump shaft is one full stroke, in Russian «двойной ход» | data sheet of the pump NB-125 («число двойных ходов в мин»), wording only |
| At least one of slips and top drive must carry the string; each lets go only after the other has taken the load | US 9,903,167 (patents.google.com/patent/US9903167) |
| A device stops the traveling block before the crown | IADC, Traveling Block Safety Control and Crown Block Warning Devices (iadc.org/?p=224114); Russian term «ограничитель высоты подъёма талевого блока»: order 101 of 2013, item 141 (older edition, wording only) |
| Connection at the bottom: pumps on, lift, slips out, rotation, lower to bottom | OSHA eTool, Drilling Ahead (kelly rig) |
| Cuttings settle when the pump is shut down; rotation helps to remove them | PetroWiki, Mechanical pipe sticking and PEH Drilling Problems and Solutions |
| Pipe rams have half-round cutouts for one size or a small range and do not close properly on tool joints and drill collars | SLB Energy Glossary, pipe ram; order 408, item 36: the smooth part of the pipe stands in the zone of the preventers |
| Pipe rams close only the space around the pipe; the inside is closed by a separate valve | Penn State PNG 301, blowout preventers (pipe rams); order 408, item 55 («шаровой кран») |
| Blind rams have no space for pipe and close a well without a string; shear rams cut pipe | SLB Energy Glossary, blind ram and shear ram; PetroWiki Glossary, Blind rams. Penn State PNG 301: blind rams crush the pipe. That page also says they pinch it off; the texts claim only that they are not made to seal on pipe |
| The annular preventer closes around different shapes; closing it on an empty hole is possible in principle, strains the rubber and is kept for emergencies | open-exam-prep.com, IWCF level 2, Annular preventers; drillingmanual.com (p=6053): open-hole sealing depends on model and element |
| Accumulators store pressurized fluid for the preventers | OSHA eTool, Illustrated Glossary |

**To verify** (common knowledge of the trade, but no page with a clear passage was found or could be opened):

- rotating the string while it hangs in the slips damages pipe and slips (nearest passage: dnaop.com, item 6.5.20 forbids engaging the rotary while the slips are not secured against jumping out; it says nothing on damage);
- friction pressure in pipes grows faster than the flow (already in the exercise of 1d.7; the page opened, PetroWiki Fluid friction, shows the variables but not the relation);
- a pump with a restricted suction runs quietly again at a low rate (follows from filling; the sources only link the noise with too high a speed; the text says that the blockage stays);
- after a stop the well gives back some mud for a while, and the tank level dips after a start (Pason, Flowback Fingerprint, confirms the return after pumps-off, not the dip);
- a leaking valve makes the pressure swing once per turn, and air makes it irregular (simplified signatures of this model);
- raising the end of the deck makes the cuttings travel more slowly;
- a stop from a low rate gives the line a smaller jolt;
- a closed discharge valve can leak a little; a gauge can be blocked;
- the block is stopped before its weight comes onto the pipe.

Several sources are secondary (training publishers, Wikipedia, patents as descriptions of the state of the art). Before anything is raised above Class C it needs the standards and manuals themselves.

## 7. Known limits and open points

- For an influx the lesson accepts "stop the pumps and report", because the model ends there. On a real rig the driller shuts the well in at once by the approved procedure and then reports. The texts say this in one sentence and give no steps. **The owner should see this wording**, because it touches well control.
- `hs-mixing-hopper` opens the module `tanks`, which does not simulate the hopper itself.
- State changes in steps of a tenth of a second: the 3D parts should be eased towards the values.
- The texts were checked by tests, by reading and by one domain review (agent, 23 Dec 2026), not yet with learners or a person of the trade in either language.

## 8. Domain review of 23 Dec 2026

46 findings, those on the texts of this stage judged one by one. Taken over: 1 to 15, 17 to 20, 22 to 29, 33, 35, 39, 40, 43, and the parts of 16 and 38 that concern `ops.json`.
Changed against the proposal:

| Finding | What was done instead, and why |
|---|---|
| 6 | "Empty stack" became "Nothing in the stack": an empty stack can be misread as a missing one |
| 7 | The accident is worded without "in just this way": the page confirms the closed valve, the burst hose and the death, but nobody saw it |
| 8 | "They are not made to seal on it" kept, although Penn State writes that blind rams pinch the pipe off: SLB and PetroWiki name only the well without pipe |
| 1 | Beyond the proposal: an open suction valve counts as an unsafe attempt too, and trapped pressure behind the closed valve is now part of the model, so that the warning of finding 3 can be seen |
| 5 | Beyond the proposal: the readout of the well says "sealed around the pipe" instead of "sealed" when pipe stands in the stack |
| 28 | The stop at the lower end keeps its general name: no source for a common term was opened |

## 9. Screen and 3D machines

| File | Task |
|---|---|
| `src/app/training.js` | menu of machines and lessons, the lesson card (step, help, controls, instruments, events, result), labels on the machine, voice, progress |
| `src/scene/opsBinding.js` | which models a module uses, where each part is, how the camera looks at it |
| `src/scene/opsView.js` | moves valves, levers, rods, block, slips, rams from `sceneOf(training)`; mud, cuttings and overflow on the shaker; rings that show where mud moves |
| `src/scene/console.js` | the two screens and the moving levers of the cabin |

- **Ways in:** start screen → "Work with the equipment", the button "Operate" on an equipment card, a request to the helper ("train on the mud pump").
- **Operating:** the buttons of the card, the label of a part, or a tap on the part itself. The label shows the present state ("Suction line valve · closed"). Where dots stand close together (phone), the nearest dot counts and the one touched last keeps its text.
- The site follows a lesson that has a mud loop of its own: gauges, cabin screens, flow markers and shaker show the values of the lesson.
- The view rides with the traveling block. The blowout preventers are shown cut open on their own stage.
- Detailed models that are not loaded yet are fetched when the lesson starts. If that fails, the lesson still works with the card.
- The exercise "At the console" of 1d.7 is now the first lesson of the cabin module; its old screen is gone.

### Checks
| Check | What it does |
|---|---|
| `test/opsView.test.js` | every part has a place on a model that exists, every move exists, the block stays between floor and crown, a label text covers no other marker |
| `tools/check_training.cjs` | all 29 lessons in a browser with the buttons of the page: learn lessons to the end, guided lessons to three stars, every control pressed in practice, self-checks answered and handed in, taps on three neighbouring valves in the 3D view, leaving a lesson |
| `tools/check_languages.cjs` | menu, lesson lists and one lesson of each kind per machine in both languages at 360 px and desktop size |
| Android smoke test | starts a pump lesson on the emulator and opens a valve |

### Limits of the presentation
- The second mud pump, the other valves of the manifolds and the choke manifold stand still. Tank 1 draws through a valve that ends in a blind flange on the model.
- The sound of a knocking pump is a text and a small shaking of the machine, not a sound.
- Moving through a lesson on foot is possible only in the cabin.

![pump lesson](ops-1e/pump.jpg) ![shaker](ops-1e/shaker.jpg)
![hoist](ops-1e/hoist.jpg) ![blowout preventers](ops-1e/bop.jpg)
![tanks](ops-1e/tanks.jpg) ![cabin](ops-1e/cabin.jpg)

