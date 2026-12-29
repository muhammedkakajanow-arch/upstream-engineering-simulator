# Modernization of the simulator — Stage 1h

Owner authorization: 26 Dec 2026, «MASTER MODERNIZATION DIRECTIVE». Everything below is ILLUSTRATIVE (Class C): speeds, distances and sizes are chosen for a believable picture. They are no traffic rule, no safe distance and no procedure for a real site.

## 1. Audit before the first change

Inspected commit: `develop` at `66d7e0e` (26 Dec 2026).

| Measure | Value | How |
|---|---|---|
| Automated tests | 1443 passed in 44 files | `npx vitest run` |
| Tests of the add-on | 173 passed in 13 files | `npm run test:outbreak` |
| Web build | 38.76 MB, 3.4 s | `npm run build` |
| Frame rate on a phone | about 45–50 FPS in both overviews, before item 1d.9 made the shadows cheaper | owner's phone, reported in `BENCHMARK-0.5.md` section 9; not measured again since |
| Loading time, memory, frame rate now | not measured on a device | needs the owner's phone; software rendering says nothing about it |

What exists and is kept: one renderer with two worlds, walking grids for the site, the jack-up and the platform, instanced crew with a detailed figure near the camera, driving vehicles, cranes and a vessel, the geological model with block, bit and core views, the wellbore cutaway, machine models with exercises in `src/ops`, voice in and out with the native plugin, both languages, quality tiers, tests and Android builds.

Defects found:

| Subject | Finding | Item |
|---|---|---|
| Walls, rails, machines | Solid already. All triangles of the three worlds were drawn at run time and compared with the walking grids between 0.45 m and 1.6 m above the floor. Missing were only the drill string at the well centre (site and jack-up) and three sign posts of the site. | 1h.1 |
| People, vehicles, loads on a crane | Not solid. People and vehicles followed their curves whatever was in the way, through each other and through the player. | 1h.1 |
| Rounds of two people | The round on the jack-up led through a hatch and that on the platform along the edge of a steel frame. | 1h.1 |
| Geology | Opens from the start page, from a search result and from the card of the seabed only. In the running simulator no button leads there. | 1h.2 |
| Jack-up and platform | About 180 m apart. The jack-up drills beside its own hull; its cantilever reaches no platform. | 1h.3 |
| People | One stiff model in five parts, one more detailed figure near the camera, no skeleton. | 1h.5 |

## 2. Collision (1h.1)

- `src/nav/bodies.js`: what moves or was put there later is an upright post or an upright turned box with a height. A list of some twenty bodies, no physics engine.
- `src/nav/walker.js`: the player is pushed out along the surface and slides past. When there is no room between a body and a wall, the player stays where they were. Without the list the walker moves exactly as before, so the add-on is not touched.
- `src/nav/traffic.js`: people on a round look 2.1 m ahead, go around what stands there, wait for what drives, and come to rest in a standing pose instead of freezing in a step. A vehicle looks along its own way, slows down, stops about 2.4 m in front of anybody and drives on when the way is free. It never drives into somebody who steps in front of the wheels.
- The same rules hold on the site, on the jack-up and on the platform. Loads that the crane carries or has put down are solid too.
- On foot the page says in both languages that a vehicle waits (with a short horn when the sound is on) or that a load hangs overhead.
- The camera behind the shoulder no longer ends inside a vehicle.

**Not done here:** the people of the vessel cannot be met on foot, since nobody can walk there. Hands do not touch anything yet (1h.4).

**Checked.** All of it by programs, nothing on a phone yet.

| Check | Result |
|---|---|
| `npm test` | 1458 passed in 45 files, 15 of them new (`test/traffic.test.js`): among other things a quarter of an hour on every installation without anybody inside anybody, with everybody getting on |
| `npm run test:outbreak` | 173 passed in 13 files, unchanged |
| `node tools/check_editions.mjs` | the normal build contains nothing of the add-on; the add-on adds 1477.6 kB as before |
| Browser, new: `check_traffic.cjs` | site on a phone screen 7 checks, sea on a desktop screen 5: a person and a vehicle are walked into, the pickup stops and waits |
| Browser, existing: exploration, environments, geology, offshore on all four tiers | 264 checks, no failure |
| Add-on in the browser | 30 runs through all three chapters on a phone and a desktop screen, 649 checks, no failure |
| Web build | 38.77 MB (38.76 MB before) |
| Cost per frame | about 0.1 ms for people and vehicles of the site, measured in Node on the build machine; not a phone value |

## 3. Geology that can be found (1h.2)

**Why it was hard to find.** Nothing was broken: the block, the bit in the rock and the samples loaded and worked. But in the running simulator no button led there, the
wellbore cutaway was a second, separate picture with rocks of its own that did not match the block, and nothing said which of the pictures shows a region and which one well.

**What changed.** No second geology was built; the parts of Stage 1f and 1g.7 are used further.

- A button "Geology" («Геология») stays in sight on land, at sea and on foot. It is out of the way during a tour, a game or an exercise.
- One switch leads through four depths: **Region** (a piece of ground 3.2 km wide and 2.3 km deep), **Wellbore** (one well cut open, not to scale), **Bit** (about a metre of rock) and
  **Samples**. A line under the switch always says what the picture shows and whether it is to scale. The depth is kept from one to the next.
- **Wellbore** (`src/scene/subsurface.js`) now takes its rocks and depths from the geological model (`src/geo/model.js`) and looks like the block. Casing, cement, open hole, drill pipe,
  drill collars, bit, annulus, mud and cuttings are named, can be tapped and are explained. A slider moves the bit; "Drill" goes on from there. New rock is announced; below the depth of
  the casing shoe the hole becomes narrower and the casing appears.
- **Region**: the casing with its shoe, the heavy pipes above the bit, and the planned path beside the actual one. One can ride down the well.
- The cards of the wellhead, the preventers, the drill string and the annulus lead into the well. The helper understands "show me the wellbore" and «покажи ствол скважины».
- At sea everything counts from the seabed, as before.

Depths, casing depth, planned path and rocks are invented for this picture (Class C). No real field, no survey and no casing design stands behind them.

![At sea](modern-1h/1h2-sea.jpg)

![Phone](modern-1h/1h2-phone.jpg)

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1471 passed in 46 files, 13 of them new (`test/wellInside.test.js`) |
| `check_geology.cjs`, extended | land 49 and sea 53 checks, each on a phone and a desktop screen, both languages: no failure |
| `check_languages.cjs` | the geology screens in both languages without missing or cut texts |
| Browser, existing: exploration, environments, offshore, walking | no failure |
| Web build | 38.80 MB (38.77 MB before) |
| Add-on | `npm run test:outbreak` 173 passed; `check_editions.mjs`: nothing of it in the normal build, 1477.6 kB as before |

## 4. The jack-up beside the platform (1h.3a)

**What was wrong.** The rig drilled into the sea beside its own hull, and the production platform stood about 180 m away. Nobody could see why such a rig has a cantilever at all.

**What stands there now.**

```
 production platform ── bridge 27 m ── wellhead platform │ hull of the jack-up on three legs
                                        nine slots  <──── cantilever with drill floor and derrick
```

- A small **wellhead platform** (`tools/blender/build_wellhead.py`, `src/scene/offshore/wellhead.js`), original geometry: a jacket of its own on the seabed, two decks, nine numbered slots with hatches,
  five finished wells with christmas trees, a well panel. Slot 2 is open; the drill string, the preventers and the conductor of the rig go through it.
- The **rig itself is the old one.** It did not have to be rebuilt: its cantilever, drill floor and derrick already reached over the stern. Now there is something below them. The hull got an opening in its rail for the stair.
- The **production platform is the old one** too. It was moved next to the wells and got a place where the bridge lands. The supply vessel came with it.
- **On foot** one goes from the main deck down the stair to the wells, to the lower deck, up to the bridge and over to the production platform. The installation changes on the way without a break.
- **Under water** the legs of the rig with their spud cans, the two jackets and the conductors are seen beside each other.
- Six new places with cards, two more stops in the tour "Get to know the offshore field", five tasks in the game, one question in the self-check, all in both languages. The helper knows them by name.
- The small model on the block of the geology shows the same arrangement.

**Distances and sizes** are chosen for this picture (Class C). They come from no project, standard or drawing.

| What | Value in the scene |
|---|---|
| Water depth | 50 m |
| Hull above the water | main deck 20 m above sea level |
| Gap between hull and wellhead platform | 4.4 m |
| Wellhead platform | 21.6 m × 22.4 m, decks 15 m and 9.4 m above sea level |
| Slots | three rows of three, 3 m apart |
| Bridge | 27 m long, 20 m above sea level |
| Nearest leg of the rig to the jacket | more than 6 m at every depth |

**Tests** (`test/wellhead.test.js`, 11): the drill string hangs over a slot; legs, hull, jackets and vessel leave each other room; the bridge fits between both platforms; one can walk the whole way; the open hatch cannot be stepped into.

**The add-on** uses the production platform as before. It gets the rail closed where the simulator has the bridge, and loads none of the new files.

**Not done here:** the rig stands in its place already. Bringing it there and moving the cantilever by hand is 1h.3b, section 5.

![The rig over the wells, on the bridge, on the wellhead platform, under water](modern-1h/1h3-sea.jpg)

![Phone](modern-1h/1h3-phone.jpg)

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1482 passed in 47 files, 11 of them new (`test/wellhead.test.js`) |
| Browser, new: `check_offshore.cjs` PART=bridge | from the main deck to the wells, over the bridge to the production platform and back, on a phone and a desktop screen: no failure |
| Browser, existing: offshore on all four tiers, environments, geology, traffic, exploration, crane lesson, repair | 333 checks in all, no failure. Three older checks were brought up to date: the number of places, a place on the small map, and the comparison of the graphics memory after a switch, which now looks at both installations first in both cases (nothing piles up) |
| Web build | 39.88 MB (38.80 MB before): 1.1 MB for the wellhead platform, the bridge and the walking grids |
| Add-on | `npm run test:outbreak` 173 passed; `check_editions.mjs`: nothing of it in the normal build, 1477.6 kB as before; 30 runs in the browser through all three chapters, 649 checks, no failure |

**Cost per frame**, tier `medium`, phone size, main pass, counted in the browser; no frame rate of a phone follows from it:

| View | Before: draw calls / triangles | Now |
|---|---|---|
| Rig, first view | 168 / 380 k | 165 / 350 k |
| Rig, main deck to the west | 75 / 258 k | 131 / 396 k |
| Production platform, first view | 135 / 401 k | 187 / 442 k |
| Production platform, main deck to the east | 73 / 210 k | 150 / 355 k |
| Wellhead platform to the west | – | 114 / 334 k |
| Bridge, both ways | – | 129 / 341 k |

The two installations are now in one picture, so some views cost more. All stay inside the range of 300 to 500 thousand triangles that the project aims at.

## 5. Putting the rig in place (1h.3b)

The learner brings the rig to the platform. The whole rig of the scene moves, not a small model of it.

**The way of the exercise**

| Step | What the learner does | What answers |
|---|---|---|
| 1 | brings the floating rig in, slowly near the platform | the rig stops at its place; a blue outline on the water shows it |
| 2 | lowers the legs | the feet reach the seabed, then the hull rises |
| 3 | lifts the hull a little and fills the preload tanks | the feet sink a little further until the ground holds |
| 4 | drains the tanks and raises the hull to its working height | the hull stands above the waves |
| 5 | moves the cantilever out and the drill floor aside | the well centre comes over the chosen slot: line and ring turn green |
| 6 | closes the locks | the conductor rises through the hatch, the pressure control equipment moves below the drill floor |

Five lessons: how it works, two guided ones, free practice, and an assessment that names one of the three free slots. Thirteen refusals and three careless steps are explained in plain words.
For example, the legs cannot be moved while the cantilever is out, and the hull does not go to its working height before the ground is tested. These rules belong to this training model.

**Beside the picture** a small drawing shows the rig from the side with legs, seabed and platform, and the slots from above with the well centre as a cross. The sea hides exactly these things. A tap makes it larger.

**What was reused.** The training frame of `src/ops` (states, refusals, lessons, stars), the model of the rig, the sea with its foam, the camera that already rides along with a crane hook. New is one module and three small files:

| File | Task |
|---|---|
| `src/ops/modules/jackup.js` | states and rules; knows nothing of the picture |
| `src/scene/offshore/jackupMove.js` | takes the standing rig apart into hull, legs, cantilever, drill floor and pressure control equipment, and puts it together again |
| `src/scene/offshore/jackupLesson.js` | places everything as the module says; cameras, guide lines, labels |
| `src/ui/jackupSide.js` | the drawing |

The generator `build_jackup.py` writes for every repeated part on what it rides, and keeps the lamps of the cantilever and the drill floor apart. The shape of the rig did not change.

**During the exercise** nobody can walk on the rig, the crew is left out, and it is day; the light that the learner had chosen comes back afterwards. The first screen of Offshore has a button for the exercise.

**Illustrative (Class C).** Ways, speeds and the sinking of the feet are chosen for the picture, and everything runs much faster than in reality. Tugs, weights, soil and weather are not modelled. It is not a move procedure.

![On the way, standing on its legs, over the slot, locked](modern-1h/1h3b-sea.jpg)

![Phone](modern-1h/1h3b-phone.jpg)

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1508 passed in 48 files, 26 more than before; new: `test/jackupPlace.test.js` (the rig is taken apart and put together again without a remainder) and the lessons of the module |
| Browser, new: `check_offshore.cjs` PART=place | both guided lessons from the first step to the last, change of language, drawing, leaving, a second start: 25 checks each on a phone and a desktop screen, no failure |
| Browser, existing | offshore on three tiers, both installations on foot and under water, vessel, bridge, search, places, crane lesson, repair, environments, geology, traffic, exploration, all lessons on land: 334 checks together with the two new runs, no failure. Two older checks were brought up to date: the list of buttons on the start page, and the wait for the retry button of the vessel, which hides after 20 s |
| Web build | 39.87 MB (39.88 MB before) |
| Add-on | `npm run test:outbreak` 173 passed; `check_editions.mjs`: nothing of it in the normal build, 1477.6 kB as before; 30 runs in the browser through all three chapters, 649 checks, no failure |

**Cost per frame** during the exercise, tier `medium`, phone size, counted in the browser:

| View | Draw calls / triangles | Shadows, when they are drawn again |
|---|---|---|
| Whole rig on its way | 146 / 273 k | 110 / 251 k |
| Cantilever over the platform | 131 / 266 k | 110 / 251 k |
| The slot from close by | 90 / 264 k | 106 / 237 k |

While the rig moves its shadows cannot be kept and are drawn again with it. On the tiers `low` and `minimal` there are none.

## 6. People with a skeleton (1h.5a)

**What was wrong.** Everybody was one stiff figure in five parts; up to eight near the camera had bent elbows and knees, one face and one kind of overall. Hands touched nothing.

**What stands there now.** 31 invented people (30 of the crews and the player) with a body, a face, hair and clothes of their own.

| Part | What it is |
|---|---|
| Body | 38 bones, among them fingers, thumb, jaw, eyes, eyelids and brows. Heights, builds, ages and faces differ |
| Clothes | overalls in the colours of the trades with folds and reflective stripes, boots, gloves; helmet, muffs, glasses, gas meter, harness, welding shield or headset where the work asks for it |
| Lettering | "YAZ Energy" as plain type on the back, no logo |
| Walking | a foot on the ground stays where it is until the next step, also in a curve; steps of a stair are found one by one; walking and running follow the real speed |
| Hands | go to a place by themselves (inverse kinematics), the fingers close around a handle |
| Attention | people breathe, shift their weight and blink; whoever is spoken to by coming close looks at the visitor |

**What they do.** Twelve kinds of work, each a function of the time alone, so that it can be tested: standing at ease, waiting, handles of the slips on the drill floor, a wrench on a nut, a panel, a desk with keyboard (sitting), writing on a clipboard, crane signals, welding, a hand radio, looking over a machine, walking a round.
Wrench, clipboard, pen, welding torch and radio are real objects in the hand.

**What was reused.** The figures of the add-on had shown the way; their code was brought into `src/people/` and cleaned up there, and the add-on keeps its own copy until it is synchronized. Crew list, routes, collision, cards and the exercises that lead people (crane signals) are the old ones. The stiff figures are still there, for people far away and for the tier `minimal`.
The detailed figure of 1f.2 (`crew_hero.glb`) is no longer needed and was removed together with its generator.

**Found and put right on the way**

- The camera behind the shoulder went into the steps when one walked down a stair. It now stays above them and never ends inside a floor.
- The kept shadows did not notice hands that move while the person stands still.
- Two mechanics turned their wrench in the air; both now stand at a pump. The operator of the control room sits at the desk.

**Cost.** Nobody pays for people who are not near: only the nearest get a body, with less detail further away.

| Tier | People with a body at the same time | Reach |
|---|---|---|
| high | 10 | 45 m |
| medium | 7 | 32 m |
| low | 3 | 16 m |
| minimal | none, the simple figures | – |

Counted in the browser on a phone-sized screen, tier `medium`, main pass; no frame rate of a phone follows from it:

| View on land | Before: draw calls / triangles | Now | Shadows before / now |
|---|---|---|---|
| Drill floor from behind the player | 106 / 323 k | 111 / 312 k | 63 k / 33 k |
| Drill floor | 103 / 320 k | 107 / 306 k | 63 k / 42 k |
| From the camp | 169 / 306 k | 165 / 292 k | 40 k / 25 k |
| Beside the pumps | 121 / 299 k | 123 / 275 k | 59 k / 32 k |

Files: 0.64 MB for all 31 people (0.29 MB less for the figure that went). They are fetched after the site is ready to use. The movement of eight bodies takes 0.2 ms per frame, measured in Node on the build machine; a phone needs longer.

**Not done here:** ladders with this body, doors, carrying and putting down, people who talk to and help each other (1h.5b). The player's hands on controls are 1h.4. The player's own likeness waits for photographs (1h.6).

![On land and at sea](modern-1h/1h5-people.jpg)

![Phone](modern-1h/1h5-phone.jpg)

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1525 passed, 17 more than before; new: `test/people.test.js` (proportions, feet that stay on the floor, hands that hold what they hold, choice of the people with a body, size of the files) |
| Browser, existing | offshore on three tiers, both installations on foot and under water, vessel, bridge, search, places, crane lesson, repair, jack-up exercise on a phone and a desktop screen, environments, geology, traffic, exploration, all lessons on land: 334 checks. One failed once: the traffic check read the message on the screen before the busy browser had shown it. The check now waits for the text and passed |
| Web build | 40.24 MB (39.87 MB before) |
| Add-on | `npm run test:outbreak` 173 passed; `check_editions.mjs`: nothing of it in the normal build, 1477.6 kB as before; 30 runs in the browser through all three chapters, 649 checks, no failure |

Not looked at from close by: the people at night, and the tier `low` near the camera.

## 7. Hands on the machine (1h.4a)

**What it is.** The player walks to a machine and works its controls with the hands: goes to the wheel, takes hold, turns it, lets go. The mud pumps are the first machine. The things one holds in the hand (crane control unit, radio) are 1h.4b, the next machines 1h.4c.

**How one gets there.** Walk to a mud pump and tap "Work with your hands" (key G), or open the training of the pump and choose "On foot, with your hands". Every lesson of the pump in which one works can be done this way: guided, practice and assessment. The way with the buttons on the screen stays as it was.

| Control | How the hands work it | What answers |
|---|---|---|
| Suction and discharge valve | both hands on the rim of the wheel, one grip after the other | the wheel turns, the valve travels, mud flows |
| Bleed valve | one hand on the lever, a quarter turn | the line is relieved or shut |
| Relief valve | reset handle | shuts again after it has opened; when it is shut there is nothing to do, and the lesson says so |
| Control box, new model | the flap goes down first, then the buttons can be reached: start, slower, faster, stop | the button goes in, the lamp lights, the dial moves with the stroke rate, the pump runs up |

**What helps.** Out of reach, a button leads the way ("Go to: …"). In a guided lesson the control that comes next is offered first and marked. The names of the controls stand beside them with the state they are in. Key E, or the button at the edge of the screen, does the first action offered. A covered button cannot be pressed, the player is told so. A wrong action gives the same answer as in the lesson on the screen, for example a pump that runs empty because the suction valve is shut.

**What was reused.** No second state: every action is a command of the existing module `src/ops/modules/mudPump.js` and goes through the same lesson, points and feedback. New in that module is only the flap. Walking, grid, bodies and their movement are the ones of 1h.1 and 1h.5a.

| New | Task |
|---|---|
| `src/hands/points.js` | which controls a machine has, which command each one gives, from where one works it |
| `src/hands/grip.js` | where the hands take hold of a wheel, lever, button or flap |
| `src/hands/reach.js` | reach, take hold, follow, let go; without scene and page, so that it can be tested |
| `src/scene/handBinding.js`, `src/app/byHand.js` | the parts of the models; walking there, buttons, labels |
| `build_controls.py`, `pump_control.glb` | control box, 1549 triangles, 87 KB, one at each pump |

**Found and put right on the way**

- The arms were too short for low controls: the hands ended 5 to 30 cm beside them. The body now bends by itself as far as it has to, and the own view goes along with the head. All nine controls are reached in the tests.
- The arrows for slower and faster were swapped on the first version of the box.
- With the camera behind the player the hands were hidden by the back. The camera now goes to the side while the hands work.

**Not done here:** the other machines on land and at sea, things carried in the hand, the driller's desk (1h.4b and 1h.4c). The tier `minimal` has no bodies: everything works there, only the hands are not drawn.

![At the pump](modern-1h/1h4-hands.jpg)

![Phone](modern-1h/1h4-phone.jpg)

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1546 passed, 21 more than before; new: `test/hands.test.js` (every control exists in the model and in the machine, the hands stay on it while it moves, everything within an arm's length, one hold after the other) and the control box in `test/equipmentModels.test.js` |
| Browser, new | `tools/check_hands.cjs`: a guided lesson from beginning to end on foot and free practice at the second pump, on a phone and a desktop screen, also on the tier `minimal` |
| Browser, all | 24 runs of the simulator on land and at sea, 613 checks, no failure |
| Web build | 40.39 MB (40.24 MB before) |
| Add-on | `npm run test:outbreak` 173 passed; `check_editions.mjs`: nothing of it in the normal build, 1477.6 kB as before; 30 runs in the browser, 649 checks. Four of the runs did not start within the time limit while other browsers were busy on the same computer; with fewer browsers at a time they passed |

Not tried: a real phone, and the hands of somebody at night.

## 8. Things one takes and carries: the crane unit and the radio (1h.4b)

**What it is.** The crane of the platform is worked from the deck. In a cabinet at the rail hang a control unit with a strap and a radio. The player takes them, hangs the unit in front of the body, moves the levers, talks to the slingers and hangs both back. All of it is one and the same exercise as before, "Cargo from the supply vessel".

**How one gets there.** Walk to the cabinet on the main deck of the platform and tap "Work with your hands", or open the training of the crane and choose "On foot, with your hands". Guided lessons, practice and assessment work this way.

| Object | What one does with it | What answers |
|---|---|---|
| Control unit | three levers (slew, boom, hook), a switch for the speed, a red stop button | the crane; the lever on the unit goes over and the thumb with it |
| Radio | order a load, call the slingers, sling, unsling, send them away | the people on the vessel and on the deck; what is said is written on the screen and, with the voice switched on, spoken |
| Cabinet | take, hang back | without the unit the crane has no levers, without the radio nobody hears a call |

**How it feels.** A lever stays where one puts it, so that one can walk and look while the crane moves. The same button brings it back to the middle. After taking the unit the player steps to the rail beside the cabinet, because the cabinet itself would hide the vessel. While the crane moves, the view goes along with the hook or the load and keeps it in the part of the picture that no panel covers. Whoever looks around by hand is left alone for four seconds. On a computer the keys 1 to 6 are the levers, space is the stop, R opens the radio.

**What it refuses, and says why**

- With a load on the hook the unit is not hung back.
- Somebody who stands below the load gets no answer from the levers, and the crane stops.
- A crane that still moves is stopped before the unit goes back into the cabinet.
- Everything else (people beside the load, a load that swings, a hook too high) is refused by the machine model as before.

**What was reused.** `src/ops/modules/crane.js` is unchanged: each lever, button and call is one of its commands. Lessons, points, feedback, voice, collision and the people at the load are the ones that were there.

| New | Task |
|---|---|
| `src/hands/carry.js` | what belongs to which machine, where it hangs and is worn, taking, using and hanging back as a small state machine without scene and page |
| `src/scene/carryBinding.js` | the two things in the cabinet, on the strap, in the hand; the levers follow the crane |
| `src/app/carried.js` | the panel, the keys, the calls, the view |
| `crane_station.glb`, `crane_unit.glb` | own models, 964 and 2016 triangles, 58 and 108 KB, built by `tools/blender/build_controls.py` |

The player no longer wears the painted radio on the belt. There is one radio now, and it is a real one.

**Not done here:** the machines on land other than the mud pump (1h.4c). The deck crane of the jack-up has no exercise. The radio has no range, no channel and no noise. On the tier `minimal` the unit works and the cabinet is fetched when one walks up to it, but no hands are drawn.

![The cabinet, and the unit at work with the hook in view](modern-1h/1h4b-sea.jpg)
![The same lesson on the phone](modern-1h/1h4b-phone.jpg)

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1574 passed, 14 of them new (`test/carry.test.js`) |
| Browser runs of the whole simulator | 30 runs, 686 checks passed, three failed at first |
| Add-on | 173 tests; its own browser runs are listed in the pull request |
| Web build | 40.58 MB, before 40.39 MB |

The three that failed: in a narrow window with a mouse the task lay over the control unit (corrected); on the tier `minimal` the cabinet appeared only when the lesson began (corrected); one check asked too late whether a hand was on the button (the check was corrected, the program was right). All three were run again and passed. New: `tools/check_carry.cjs`.

## 9. YAZ Energy, and the training report (1h.10)

**The name** is plain lettering: the first word heavy, the second light. There is no logo; nobody has supplied one and none was invented.

| Where | What one sees |
|---|---|
| Loading screen, start page | the lettering above the name of the application |
| Header of the running simulator | on screens from 900 px width; on a phone the row of buttons leaves no room for it |
| Every panel: equipment, exercises, geology, knowledge check, results, settings, console lesson | the lettering in the head of the panel, also on a phone |
| Curves: the two screens in the driller's cabin, the logs of the well | small, in the corner |
| Entrance of the site | one sign: "YAZ Energy, training rig site" |

It stands on no machine and on no plate of a machine. A test looks after that. It says whose training application this is, not who built the equipment and not that anything has been approved.

**The training report** is new: one page with the lessons completed in every exercise on land and at sea, and the last knowledge check of each. It opens from the start page, from the list of exercises and after a knowledge check. A line opens the exercise it is about. "Copy as text" puts the same report into the clipboard, to be passed on by hand.
It is put together from the results the application already kept (`src/ops/progress.js`); new is only the last knowledge check (`use.quiz.last`). It asks for no name, stays on the device, and says that it is a self-check: no examination, no certificate, no permission to work.

| New | Task |
|---|---|
| `src/ui/brand.js` | the lettering, for the page and for a canvas; one place for the spelling |
| `src/learn/report.js`, `src/app/report.js` | the report as data and as text; the page |

![Loading, start, exercises, report on the phone](modern-1h/1h10-phone.jpg)
![Report, entrance, driller's cabin on a wide screen](modern-1h/1h10-wide.jpg)

**Not done here:** a logo (waits for the owner's file). The deck at sea carries no lettering yet. The report has no date per lesson, because the application never kept one.

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1580 passed |
| `check_explore.cjs`, phone Russian and desktop English | 46 checks each, all passed; three of them are about the report |
| Languages (phone and desktop, land and sea), geology, training, startup, both environments | 326 checks in 10 runs. One failed at first: the list of activities on the start page now has the report, which that check did not know. The check was corrected and run again, 33 of 33 |
| Add-on (the game): tests, separate edition | 173 passed; nothing of it in the normal build |
| Size | `dist` 40.59 MB (40.58 MB before). The APK is measured by the CI job, not here |

## 10. The helper that speaks and listens (1h.8)

**What was there.** Reading aloud through the engines of the device (the plugin `UesVoice` on Android, Web Speech in a browser), a microphone button in the search panel, and a set of rules that turned a request into an action. There is still only one speech layer and one set of rules; both were extended.

**What it is now.** A button with a microphone opens a small window over the picture. One speaks or types, the answer is written there and, when the question was spoken, also said. The window stands beside a lesson without ending it. On foot its button is in the lines of the lesson.

| One can | Examples |
|---|---|
| have something shown | "Show me the BOP", "Find the drill bit", "Show me the geology", "Take me under water" |
| have it explained | "Explain the mud pump", "What is this equipment?", "What is it for?", "Who works with it?" |
| ask about drilling | thirty prepared questions: what a kick is, why a well gets casing, where oil comes from, why the pressure may fall |
| learn | "Start the training exercise", "What do I do now?", "What did I do wrong?", "Next", "Repeat the explanation" |
| set the voice | on, off, slower, faster, stop |

"What can I ask?" lists all of it; a tap asks it. A test takes every line of that list, in both languages, on land and on both installations at sea, and makes sure that it is understood.

**It knows what is going on.** The machine whose card is open or that the player stands at, the lesson, the step, what is missing in it, the last thing that was refused and why, the instruments. In a lesson "what is it?" means the part of this step, and the parts of this machine come before the catalogue.

**In a lesson it speaks by itself when the voice is on:** a new step, at once why something was refused, warnings of the machine, and other news of the machine when nothing else is being read.

**What it does not do**

- It is no artificial intelligence that can talk about anything. It answers prepared questions and says so when it does not understand.
- It gives no figures and no steps for real work, not for a kick and not for anything else.
- It never ends an exercise because of a word. It says that the request would end it and offers a button for leaving. A bare "stop" stops the voice only.
- It operates no machine. In a lesson the learner does that.
- The microphone opens only when its button is tapped, for one question. Nothing listens in the background. The speech service of the phone or of the browser may send the recording to its provider; the window says so.

**Settings:** voice on or off, language of the voice, slow, normal or fast with an example, what this device can do, the rule for the microphone. Without voices or without a recogniser everything still works by typing and reading.

| New | Task |
|---|---|
| `src/learn/coach.js` | what is going on, as ready sentences; what is read aloud in a lesson; what would end a lesson |
| `src/learn/questions.js`, `answers` and `commands` in `assistant.json` | the prepared questions and answers, what can be shown with them, the list of commands |
| `src/app/talk.js` | the window |
| `tools/check_assistant.cjs` | the whole in a browser, with a stand-in for the voices and the microphone |

![Window, answer, lesson, list on the phone](modern-1h/1h8-phone.jpg)
![Beside a lesson on foot, phone held sideways](modern-1h/1h8-foot.jpg)

Two requests now lead elsewhere than before: "Why do you need drilling mud?" is answered directly (it was the purpose of the mud tanks), and in Russian "Начни упражнение" opens the list of exercises as in English (it was the driller's cabin; "sit at the console" still leads there).

**Not verified:** real voices, real speech recognition and how well it hears beside a machine. That needs the owner's phone. All answers are ILLUSTRATIVE (Class C) and were written for this application; no expert has reviewed them.

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1609 passed |
| `check_assistant.cjs`: phone English and Russian, desktop, at sea, on foot, also 360 px wide and sideways | 128 checks in 5 runs, all passed |
| Everything else in a browser | 506 checks in 15 runs (explore, languages on land and at sea, geology, training, startup, both environments, work by hand, crane on foot). Two runs failed at first. One was a defect of the application: at a low frame rate the player could stop a few centimetres too far from the crane cabinet and was then not offered to put the unit back. The cabinet now answers from 1.8 m instead of 1.5 m. The other was a defect of the check itself, which counted a hidden button as one outside the panel. Both were corrected and run again |
| Add-on (the game) | 173 passed; nothing of it in the normal build |
| Size | `dist` 40.64 MB (40.59 MB before). The APK is measured by the CI job, not here |

## 11. The driller's place worked by hand (1h.4c)

**What was there.** The cabin with its screens, a chair and a desk with a few simple levers. The lessons "Driller's console" and "Drawworks, slips and top drive" were done with buttons on the screen; the levers on the desk only showed what happened.

**What it is now.** One stands at the desk and works it: the left hand has the pumps, the brake and the slips, the right hand the hoisting lever and the top drive. Every lesson of both modules in which one does something can be done this way. The way with the buttons on the screen stays as it was.

| Control | How the hand works it | What it does |
|---|---|---|
| Hoisting lever | a fist round the stick, one notch at a time or straight to the middle; the hand **stays on it** until one walks away or needs that hand | speed and direction of the block |
| Brake | the other fist on the cross bar | holds the drum or lets it go |
| Slips, connection | thumb and fingers on a turning switch | slips in or out, top drive connected or not |
| Pumps, top drive | green and red buttons, a dial for the rate | start, stop, slower, faster |
| Lamps | follow the state | pumps run, top drive turns, slips are set, end of travel, relief valve is open |

**How one uses it.** Tap a control on the desk, or its button at the edge of the screen. A lever or a dial has a small row with its name, the place it is in and one button for every way it can go. The next thing that a guided lesson asks for comes first and is marked. On a computer the digits 1 to 3 work the first row. The buttons keep their places while one uses them.

**Found and put right on the way**

- From behind, the camera stood outside the cabin or in its roof. It now stays inside a room with walls.
- When the body bends over the desk, the view goes along and keeps the desk in the middle; when it rises again, so does the view.
- After "more" the buttons changed places, so that a second tap would have moved another control. The control in use now stays first.

**What was reused.** No second state: the commands are those of `src/ops/modules/circulation.js` and `hoist.js`, the hands those of 1h.4a. New in the modules is only what the desk shows (lever, switches, dials, lamps).

| New | Task |
|---|---|
| `driller_desk()` in `build_controls.py`, `driller_desk.glb` | the panel: 3580 triangles, 29 drawn parts, 174 KB; on both rigs |
| `HANDS.cabin`, `HANDS.hoist`, `actionsOf`, `wantedOf` in `src/hands/points.js` | the controls, what each one offers now, which of it the lesson wants |
| flat controls in `src/hands/grip.js` | fingers from above on a panel, a hand that turns a knob |
| rooms in `src/nav/cameraDirector.js` | the camera stays inside |
| `test/desk.test.js`, `tools/check_desk.cjs` | hands on every control in every place it can take, both guided lessons from beginning to end; the same in a browser |

![Desk on a wide screen: lever, dial, from behind](modern-1h/1h4c-desk.jpg)
![Phone: step of a lesson, dial, lever, from behind](modern-1h/1h4c-phone.jpg)

**Not done here:** the standpipe valve, the shaker and the relief valve of the pumps are not on the desk; in these lessons they stay in the details. At sea the same desk stands in the cabin, but the lessons with it exist on land only. The arrangement of the desk is ILLUSTRATIVE (Class C): it copies no real product and is no proposal for one.

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1628 passed |
| `check_desk.cjs`: phone Russian, desktop English, at sea, tier `minimal` | 73 checks in 4 runs, all passed |
| Everything else in a browser | 385 checks in 13 runs, all passed (work by hand on the phone and on a wide screen, crane on foot, training, explore, languages, both environments, startup, assistant on foot, the sea on tier `low`) |
| Add-on (the game) | 173 passed; nothing of it in the normal build |
| Size | `dist` 40.83 MB (40.64 MB before). The APK is measured by the CI job, not here |

## 12. Ladders (1h.5b)

**What was there.** Ladders were scenery. Four of them led somewhere, but nobody could use them, and some had rungs that ran on through the landing. The deck of the mud tanks was cut in two by the housing of the shaker.

**What it is now.** At a ladder with a floor at both ends the button "Climb up" or "Climb down" appears (key G). Forward goes up, back goes down, letting go stops on the next rung; one can look around there. It works in the view from behind and from one's own eyes.

| Ladder | From – to | Height climbed |
|---|---|---|
| Mud tanks on land | ground – tank deck, through a self-closing gate | 2.8 m |
| Jack-up, both cranes | main deck – new ring landing around the pedestal | 8 m |
| Platform, gas dehydration column | upper deck – ring platform at the column | 7.4 m |

The body does it as a body does: one hand and the opposite foot move together, the fingers close around the rung, above the last rung the hands take the stiles. The gate is pushed open while one passes and falls shut behind.

**What changed in the models**

- Land: steps over the cable tray to the foot of the ladder; a walkway on brackets past the shaker, so that the whole tank deck can be walked; the gate is a part of its own.
- Jack-up: a ring landing with rails around both crane pedestals. The operator's way on into the crane is not shown.
- Rungs end at the landing; above it only the stiles go on.

**What was reused.** The climb itself is `src/nav/climb.js`, made for the add-on (D3.1), unchanged but for one field that tells where a climb began. The body is the one of 1h.5a. New:

| New | Task |
|---|---|
| `src/nav/ladders.js` | where the ladders are, which one is near, how far the gate is open |
| `src/people/onLadder.js` | hands, feet and body on the rungs |
| `src/scene/ownFigure.js` | the player's own figure in one place instead of three |
| `seeds` in `src/nav/navGrid.js` | floors that only a ladder leads to belong to the walking grid |
| `test/ladders.test.js`, `tools/check_ladders.cjs` | rungs in the model where hands and feet go, floors at both ends, up and down on all four; the same in a browser with stick and keys |

**Cost.** Land model + 35 kB, jack-up model + 63 kB, no new material. Nothing runs while nobody climbs.

![On land and at sea](modern-1h/1h5b-ladders.jpg)
![Phone](modern-1h/1h5b-phone.jpg)

**Not done here:** the ladders of the masts, of the legs and of the platform's crane stay closed; they have no landing to stand on. During a lesson no ladder is offered. The simple figure of the tier `minimal` moves arms and legs only roughly. The movement is made for the picture and is no instruction for the use of ladders; fall protection is not a subject here. ILLUSTRATIVE (Class C).

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1646 passed |
| `check_ladders.cjs`: phone Russian, desktop English, tier `minimal` | 141 checks in 3 runs on all three places, all passed |
| Everything else in a browser | 464 checks in 18 runs (walking, lessons, work by hand, desk, radio, geology, sea, traffic, languages, start), all passed |
| Add-on (the game) | `npm run test:outbreak` 173 passed; `check_editions.mjs`: nothing of it in the normal build, 1474.1 kB |
| Size | `dist` 40.95 MB (40.83 MB before). The APK is measured by the CI job, not here |

## 13. Doors (1h.5c)

**What was there.** Five rooms one can enter. Their doors were painted boards that stood open for good; one walked through a hole in the wall.

**What it is now.** The doors are shut. In front of one the button "Open the door" appears (key G). The player steps beside the swing, takes the handle, pulls the leaf from outside or pushes it from inside, and lets go. The closer above shuts it again. Whoever simply walks against a shut door opens it too, so nobody is ever locked in. It works from behind and from one's own eyes.

| Door | Place |
|---|---|
| Driller's cabin | drill floor, on land and on the jack-up |
| Crew room (doghouse) | beside the drill floor on land |
| Switch room, with a sign of electrical danger | lower deck of the platform |
| Control room | process deck of the platform |

**How it behaves**

- The leaf is something solid: one cannot walk through it, and it does not swing through people. It waits for whoever stands in the way.
- After opening, walking forward leads to the middle of the opening and not into the wall beside it.
- With the door shut it is quieter inside; the latch and the door falling shut can be heard.
- The camera behind the player stays inside the room. Before, it could stand outside the wall in the doghouse, the switch room and the control room.

**Found on the way.** A brace of the platform's deck ran right through the switch room, behind its door. It is gone. The driller stood where the cabin's door is opened from inside; both drillers now stand one step aside.

**What was reused.** Reaching, closing the fingers, following a moving part and letting go: `src/hands/reach.js` of 1h.4. Solid things and who touches them: `src/nav/bodies.js` of 1h.1. The body: 1h.5a. New:

| New | Task |
|---|---|
| `src/nav/doors.js` | where the doors are, how a leaf moves, when it waits; no picture, no page |
| `src/scene/doorways.js` | frame, leaf, handle, closer; made in code, no new model file |
| `src/app/doorHand.js` | the way to the handle, the hand, the view |
| `test/doors.test.js`, `tools/check_doors.cjs` | all of it by rule and in a browser with stick and keys |

**Cost.** No new file and no texture. Two doors take 15 draw calls and 3,100 triangles when one is near them, 5 draw calls and 700 triangles from afar. Nothing is calculated for a shut door.

The add-on (OUTBREAK) keeps the open leaves of the platform's model as they were.

![On land and at sea](modern-1h/1h5c-doors.jpg)
![Phone](modern-1h/1h5c-phone.jpg)

**Not done here:** other people do not use these doors; nobody of the crew walks through one yet. There are no locks. A door is made for the picture: no make, no fire rating, no rule for escape routes. ILLUSTRATIVE (Class C).

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1675 passed |
| `check_doors.cjs`: phone Russian, desktop English, tier `minimal` | 225 checks in 3 runs, all passed. The phone and the `minimal` run used the final build |
| Everything else in a browser | 511 checks in 19 runs, all passed: ladders, machines by hand, crane with its unit, lessons, exploring, vehicles, both environments, languages, start, geology |
| Add-on (the game) | 173 tests passed; the normal build has no file and no word of it |
| Size | `dist` 40.96 MB (40.95 MB before); the three models are a little smaller, because the leaves are drawn separately now. The APK is measured by the CI job, not here |

## 14. 1h.5d — carrying, and talking to the crew

**What was there.** The hands of the player could work a machine, hold a ladder and open a door. Nothing could be lifted. People looked at the player and a tap opened a card about their job, but nobody answered.

**What it is now**

- **Lifting and carrying.** In front of a thing the button "Pick up the toolbox" appears (key G). The player steps up to it, bends the knees, takes hold and stands up. A toolbox or a bucket hangs from the left hand, a box is carried with both arms before the body. One walks slower with it and does not run. "Put it down" looks for a level free place in front of the feet.
- **Talking.** In front of anybody of the crew the button "Talk" appears. That person stops working, turns round, looks at the player, speaks with lips and hands, and goes back to work afterwards. Somebody on a round stops and walks on later. Everybody has at least two things to tell about the job. The sentences are written and can be read aloud.
- **Lending a hand.** Seven people ask for something: tools, thread compound, spare parts. A yellow label shows where it stands and how far it is, at the edge of the picture with an arrow when one looks elsewhere, and a yellow dot shows it on the map. After that the label leads to the person. Whoever gets it says thank you, explains what it is for, and looks it over.

| Place | Thing | For |
|---|---|---|
| Land | toolbox beside mud pump 1 | rig mechanic |
| Land | bucket of thread compound in the doghouse | floorhand |
| Land | box of spare parts behind the mud pumps | rig electrician |
| Jack-up | bucket at the edge of the drill floor | floorhand |
| Jack-up | toolbox in the pump room | rig mechanic |
| Platform | toolbox near the stairs of the process deck | platform mechanic |
| Platform | box of spare parts outside the switch room | instrument technician |

**What does not go together**

- A ladder and a machine need free hands: one is told so.
- A door can be opened with a toolbox or a bucket in the left hand. With the box in both hands one is told to put it down first. No box has to be carried through a door.
- When a lesson, a tour or the view from above begins, the thing stands on the floor where the player stood.

**What was reused.** Reaching and gripping of 1h.4 (`src/people/acts.js`), solid things of 1h.1 (`src/nav/bodies.js`), the button and the way to a place of 1h.5b and 1h.5c, the voice of 1h.8. New:

| New | Task |
|---|---|
| `src/hands/loads.js` | the things, where they stand, how they are lifted; no picture, no page |
| `src/scene/loads.js` | their shapes, made in code, no new model file |
| `src/people/heed.js` | how somebody turns to the player and back to work |
| `src/app/loadHand.js`, `src/app/meeting.js` | what is offered, the hands and the view; the talk and the errand |
| `src/i18n/locales/*/talk.json` | what people say, English and Russian |
| `test/loads.test.js`, `tools/check_loads.cjs` | all of it by rule and in a browser with stick and keys |

**Cost.** No new file and no texture. The three things have 284, 970 and 812 triangles, one draw call each, the bucket two; beyond 45 m they are not drawn.

![On land and at sea](modern-1h/1h5d-carry.jpg)
![Phone](modern-1h/1h5d-phone.jpg)

**Not done here:** the crew does not carry anything yet and does not talk among themselves (1h.5e). The sentences are general teaching texts, not a dialogue with a machine that understands questions; for questions there is the assistant of 1h.8. No weights and no rule for lifting by hand. ILLUSTRATIVE (Class C).

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1716 passed in 57 files |
| `check_loads.cjs`: phone Russian, desktop English on the tier `minimal` | 420 checks in 2 runs, all passed |
| Everything else in a browser | 586 checks in 20 runs, all passed: machines, desk, radio and control unit, doors, ladders, voice, sea, exercises, start, geology, languages, traffic. `check_traffic.cjs` counted three loads on the platform; it now also expects the two things one can carry |
| Add-on (the game) | 173 passed; the game still adds 1474.0 kB and nothing of it is in the normal build |
| Size | web build 40.96 → 41.00 MB, no new model or picture file |

## 15. 1h.5e — the crew among themselves

**What was there.** Everybody worked alone. A round was walked without a stop, and nobody looked at anybody but the player.

**What it is now**

- **Two talk.** They turn to each other and take turns: one speaks with lips and hands, the other listens and nods now and then. Then both go back to work. Nothing is said aloud and nothing is written, because it is not meant for the player.
- **A helper hands over a spanner.** The mechanic gives the spanner back, the helper kneels down at the open toolbox, puts it in, takes another one and hands it over. For a moment both have a hand on the shaft.
- **Stops on a round.** Whoever walks a round stops to look at something, to write or to use the radio, and walks on. The electrician on land carries a toolbox and puts it down meanwhile.
- **Somebody carries.** On the deck of the jack-up a box goes from one end to the other in both hands, and on the next round back.

| Place | Two who talk | Hands over | Stops on a round |
|---|---|---|---|
| Land | shaker hand and mud engineer | helper to the mechanic at mud pump 1 | toolpusher, electrician with the toolbox, somebody in the camp who stops for a chat |
| Jack-up | two slingers at the containers | helper to the mechanic in the pump room | roustabout with the box, toolpusher |
| Platform | two operators in the control room | helper to the mechanic on the process deck | operator on the round |

Three people are new, one helper on each installation, and with them the job "Roustabout" in the catalogue, in English and Russian. One slinger of the jack-up became a roustabout. Three people stand a few steps from where they stood, so that a talk is possible.

**With the player.** One can speak to anybody in the middle of it. The other one of the two goes back to work, and so does the first when the talk is over. The button "Talk" is not offered while a spanner changes hands. What the crew carries is not offered to the player.

**What was reused.** Lifting and carrying of 1h.5d, poses and reaching of 1h.5a, routes and solid bodies of 1h.1. New is one file, `src/people/company.js`: the plan of each installation and who does what when, without a picture and without touching a machine. `test/company.test.js` and `tools/check_crew.cjs` check it.

**Found and mended on the way.** Somebody on a round could turn round on the spot faster than a person does; there is a limit now. A stop could be missed by a rounding error; the test walks many rounds and counts the stops.

**Cost.** Four things of the crew, 1712 triangles and four draw calls if all of them were near. Three more people, but the number of people with a skeleton at once is limited by the tier as before. Two new looks: `people.bin` 393.0 → 395.9 kB, relief picture 60.7 → 61.4 kB.

![Spanner, toolbox, box on deck, platform, control room, slingers](modern-1h/1h5e-crew.jpg)
![Phone](modern-1h/1h5e-phone.jpg)

**Not done here:** nobody of the crew walks through a door or climbs a ladder. The tier `minimal` has no skeletons: there the simple figures turn to each other, and the spanner is not seen. The movements are chosen for a believable picture. They are no work instruction, no duty list and no rule for lifting. ILLUSTRATIVE (Class C).

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1748 passed in 58 files |
| `check_crew.cjs`: phone Russian, desktop English | 154 checks in 2 runs, all passed. In a first round the line "the bodies talk, too" failed three times in each run: the script asked for a value that does not exist. It is corrected |
| `check_loads.cjs`: phone Russian, desktop English on the tier `minimal` | 420 checks in 2 runs. One failed: the script took a person who was just looking at a colleague for one at work. Corrected, and that thing passed when it was run again |
| `check_ladders.cjs` | 47 checks passed after a correction: somebody on a round may now come by and offer a talk where the script expected no offer at all |
| Everything else in a browser | 539 checks in 19 runs, all passed: machines, desk, radio and control unit, doors, voice, sea, exercises, start, geology, languages, traffic |
| Add-on (the game) | 173 passed; the game still adds 1474.0 kB and nothing of it is in the normal build |
| Size | web build 41.00 → 41.02 MB |

## 16. 1h.7 — the gap list, and making a connection (1h.7a)

### What was there, and what was missing

Looked up in the catalogue, the models and the lesson modules before the first change of 1h.7. "Works" means: it has a control, the machine model answers and the picture shows it.

| Group | Works | To be seen, with a card | Only decoration or missing |
|---|---|---|---|
| Hoisting and pipe handling | drawworks, brake, travelling block, crown block, top drive, slips | drill string, drill collars (in the geology), rotary table: with a top drive it only carries the slips | iron roughneck, elevators, links and tongs stood still; the stands never moved; no exercise for the most frequent work on the floor |
| Drilling fluids | mud pumps, suction and discharge valves, tanks, equalizers, agitators, hopper, shaker, standpipe manifold | flow line, chemicals, water | desander, desilter and centrifuge do not exist; no control station at shaker and tanks, so they cannot be worked by hand |
| Well control | preventers: which element closes around what | accumulator, choke manifold, gas separator, flare | nothing moves at the accumulator and at the choke manifold; the lines have no valves to work; no panel |
| Power and control | screens and desk of the driller | generators, VFD house, switch room, control rooms | none of them has a control or a gauge that lives |
| Production | — | wells, manifold, separators, pumps, compressors, metering, coolers, flare | no working machine, no gauge that follows a state, no shutdown |
| Offshore and support | cranes, jacking, cantilever; trucks and loader drive | lifeboats, helideck, fire pump, fire wall, boat landing | life-saving and fire equipment have no function |
| Instruments | pump pressure, standpipe pressure, tank levels, block height, hook load, revolutions | — | temperature, vibration, alarm panel |

From this come the groups 1h.7a to 1h.7f in the ROADMAP. The first one is the work a drilling crew does most often.

### Making a connection

**What was there.** One could raise the block, set slips and turn the string. How the string becomes longer was not shown: the iron roughneck was a statue and the stands at the racking board were part of the mast.

**What it is now.** The whole way of one stand, on the land rig:

1. Rotation and pumps off, string down to the floor, slips set, weight given to them, top drive unscrewed.
2. Block up to the racking board. The links swing out with the open elevator, the derrickman leads a stand in, the elevator closes.
3. The stand is lifted off the floor, the links swing back, the lower end goes over the well and slowly down into the joint.
4. The iron roughneck comes to the pipe, its rollers spin the stand in, its wrenches tighten the joint. It goes back.
5. The top drive takes the string, the slips come out, the elevator opens, pumps first and then rotation.

**Everything that moves has a reason in the model.** `src/ops/modules/connection.js` builds on the machine of the hoist (`hoist.js`) and adds links, elevator, stand, joint, roughneck and pumps. There is no second hoist.

**What does not go is refused with a reason.** Twenty kinds of refusal, for example: the elevator does not open while a stand hangs in it, the roughneck does not come while a stand swings, the wrenches do not pull before the thread is spun in, the pumps do not start with an open pipe, the links do not swing into a pipe with the elevator closed. Who lowers too fast hits the joint. That is told and costs a star.

**Lessons**

| Lesson | Kind |
|---|---|
| How a stand is added | shown |
| Hang the string in the slips · Fetch a stand and set it in · Screw it in and take over | step by step |
| Try everything | free practice |
| Make a whole connection | self-check, from drilling to drilling without hints |

**By hand.** A second panel stands at the left of the driller's desk: links, elevator, roughneck, spin, tighten, three lamps and a gauge for the joint. All steps can be done standing there, the lever and the brake with the desk of 1h.4c.

**The crew steps back.** The two floorhands leave the rotary table when the exercise begins and come back afterwards.

**One hears the machine.** Slips, elevator, pipe on pipe, rollers and wrenches have a sound when it happens, quieter from inside the cabin. The hoist and the driller's place got the same. Synthesised, no recording.

**Equipment**

| Model | Change |
|---|---|
| `drill_floor` | iron roughneck new: column, carriage, head with four rollers, two wrenches, console with three gauges; it travels on rails and its head goes to the height of the joint. 1167 → 1303 kB |
| `top_drive` | links and elevator with a door as moving parts. 829 → 841 kB |
| `pipe_panel` | new, 1912 triangles, 104 kB |
| Stand of pipe | made in code, no file |

New card "Iron roughneck" on land and on the jack-up, with a clue for the game and words for the search. Three texts that said "not shown" were corrected.

**Not done here**

- The exercise runs on the land rig only. On the jack-up the machine stands there with its card.
- Tongs, air winch and subs remain things to look at.
- One stand is added, none is laid down or tripped out. Drill collars and heavy pipe are not handled.
- Order, heights and speeds are chosen for teaching the relations. There is no torque, weight or time of a real rig in it, and it is no working instruction. ILLUSTRATIVE (Class C).

![Stand in the elevator at the racking board, open joint, stand set in, iron roughneck at the joint](modern-1h/1h7a-connection.jpg)
![By hand on a phone](modern-1h/1h7a-phone.jpg)

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1790 passed in 60 files, among them 11 for the connection and 4 for the sounds of machines |
| Android emulator on GitHub | The first run failed: the smoke test expected seven machines with exercises, there are eight now. The number is corrected, and a unit test now compares it with the list of machines |
| `check_desk.cjs`: phone Russian, desktop English, sea | 84 checks in 3 runs, all passed. Two lessons of the connection were done from the first to the last step with the buttons of the hands |
| `check_training.cjs`: phone, desktop | 88 checks in 2 runs, all passed: every lesson of all eight machines played to its end |
| Everything else in a browser | 1024 checks in 19 runs, all passed: crew, loads, ladders, doors, hand controls, voice, exploring, environments, traffic, start, geology, languages, sea. Two scripts were corrected first: one counted 36 places at sea, there are 37 with the iron roughneck, and one looked for the build only in `dist` |
| Slow picture | With twice the pixels and software graphics (one or two pictures a second) the block cannot be stopped in time and the lesson does not end. With about four pictures a second it does. A phone has to show how it feels |
| Add-on (the game) | 173 passed; the game still adds 1474.0 kB and nothing of it is in the normal build |
| Size | web build 41.02 → 41.34 MB |

## 17. 1h.7b — solids control: desander, desilter, centrifuge

**What was there.** The shaker was the only machine that took anything out of the mud. Its card said that desander, desilter and centrifuge follow; they did not exist.

**What it is now.** The whole way of cleaning on the land rig, each machine for finer solids than the one before it:

| Machine | Where | What moves and shows |
|---|---|---|
| Desander (two large cones) and desilter (row of small cones) | in a frame on the last mud tank, next to the shaker | two pumps, levers that open and close the outlets, two gauges, the spray under every cone, solids running down the chute into a new bin |
| Centrifuge | on the first tank, on a stand | bowl, belt and gearbox turn, valve of the feed, paste in the chute |
| Panel of the cones, panel of the centrifuge | at the machine | buttons for start, stop and wash; lamps, gauges for head, speed and load |

**The picture tells what is wrong.** A cone in good order throws the solids out as a wide spray. When more solids come than the outlet lets through, they leave as a rope: the cone cleans badly and plugs after a while. When the outlet is too wide, good mud is lost with the solids. All three can be seen under the cones and heard.

**The machines depend on each other.** This is the point of the exercise:

- While there is much sand in the mud, it plugs the small cones. So the desander goes first.
- While there is much silt, it overloads the centrifuge, which then closes its feed by itself.
- The feed is locked until the bowl is at speed. Who stops a full bowl has to wash it before it turns again.

**Lessons**

| Lesson | Kind |
|---|---|
| How the mud gets cleaner | shown |
| Bring the machines on line · Stop in the right order | step by step |
| Try everything | free practice |
| The mud stays dirty | self-check with one of four faults to find: the desander stands, an outlet is too narrow, cones are plugged, the feed is shut |

**By hand at two places.** The cones and the centrifuge stand at the two ends of the tanks. The way on foot leads over the decks and around the shaker, about thirty meters. A button leads from one to the other, and the learner stands in front of the panel there. Buttons for washing are offered only when there is something to wash.

**Outside the exercise** both machines run while mud comes back from the well and stop when it does not.

**What was reused.** Training frame, state machine helpers, panels, hands, sounds, equipment loader and card system. New in the program are `src/ops/modules/solids.js` (pure logic) and `src/scene/solidsFlow.js` (spray, chutes, paste). There is one new ability of the hands: a lesson may have two places.

**Equipment**

| Model | Triangles | Size |
|---|---|---|
| `hydrocyclones` | 11,920 | 489 kB |
| `centrifuge` | 6,112 | 269 kB |
| `cone_panel` | 2,656 | 126 kB |
| `bowl_panel` | 2,148 | 107 kB |

They are loaded with the other detailed machines after the start, not before it. Two simple stand-ins are part of the rig model for the view from far away. New cards "Hydrocyclones" and "Centrifuge", a stop in the mud tour, clues for the game, words for the search. The mud engineer now stands at the cones with the clipboard.

**Not done here**

- Shaker, valves between the tanks and mixing hopper still have no place to work them by hand: 1h.7b2.
- On the jack-up there are no such machines yet.
- Shares and times are chosen for teaching the relations; everything goes many times faster than on a rig. No cut points, no pressures, no speeds of real machines, and no working instruction. ILLUSTRATIVE (Class C).

![Frame with the cones on the last tank, wide spray, the rope when the outlet is too narrow, centrifuge, paste in the chute, panel](modern-1h/1h7b-solids.jpg)
![By hand on a phone, at both places](modern-1h/1h7b-phone.jpg)

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1851 passed in 61 files |
| `check_panels.cjs` (new): phone Russian, desktop English | 43 checks in 2 runs, all passed: both guided lessons done with the buttons of the hands, the way between the two places, free practice |
| `check_training.cjs`: phone, desktop | 98 checks in 2 runs, all passed: every lesson of all nine machines played to its end |
| `check_crew.cjs`: phone Russian, desktop English | One real fault was found. Beside the cones there is now somebody to talk to and a machine to work: both offers lay on each other, and the key G began the exercise instead of the talk. Now they stand one above the other, G is for the talk, H for the machine, and both keys are written on the buttons. Then 160 checks in 2 runs, all passed |
| `check_explore.cjs`: phone, desktop | Stopped in the first round, because the script counted on twelve stops of the mud tour and there is one more now. It reads the number from the page now; 92 checks in 2 runs passed |
| `check_carry.cjs` | One of 28 checks failed while three browsers were running (the hook was out of the picture when the script looked). Run again: all 28 passed |
| Everything else in a browser | 834 checks in 17 runs, all passed: loads, ladders, doors, desk, hands on the pump, voice, environments, traffic, sea, start, geology, languages |
| Add-on (the game) | 173 passed; the game still adds 1474.0 kB and nothing of it is in the normal build |
| Size | web build 41.34 → 42.48 MB |

## 18. 1h.7b2 — mud tanks and shaker by hand

**What was there.** Both exercises existed on the screen only. The valves of the tanks sat low on the outside of the tank walls, behind the rails, where nobody on the decks can reach them. Agitators and shaker had no switches at all.

**What it is now.** Every control of both exercises has a place where a person stands and takes hold of it.

| Place | What one works there | What answers |
|---|---|---|
| Panel at the rail of the middle tank | start and stop of the three agitators and of the pump that draws from the tanks | three level gauges, one flow gauge, lamps for each agitator, for the pump and for air in the suction |
| Suction valves of tanks 1, 2 and 3 | red levers above the rails; a rod leads down to the valve | the valve below turns with the lever, the level falls or stands |
| The two lines that let the tanks level out | levers at the gaps between the tanks | the levels meet |
| Panel beside the shaker | start and stop, knob for the feed, knob for the angle of the deck | gauge for the shaking, lamps for running and for mud that runs over |
| Rack with new screens | one lifts a fine or a coarse screen out of the rack | it goes away with the hand and is on the deck; the next one stands in the rack |

**Several places in one exercise.** The tanks are five places along twenty meters of deck. A button leads to the control that the step asks for, two more lead to the next place on either side. The learner arrives facing the control. The panel has one column per tank, in the order in which the tanks stand there, with one, two or three bars above it.

**Outside the exercise** the same gauges and lamps follow the circulation: levels, flow and shaking are those of the running rig.

**What was reused.** Exercises, state machines and texts of 1e, the panels and the hands of 1h.4 and 1h.7b. New is the ability to have more than two places, and the pull of something that one takes away.

| Model | Triangles | Size |
|---|---|---|
| `pit_panel` (new) | 4,044 | 200 kB |
| `shaker_panel` with the rack (new) | 3,232 | 178 kB |
| `tank_fittings` with levers, rods and brackets | 16,782 | 727 → 765 kB |

**Not done here**

- The **mixing hopper** has a card but no exercise, so there is nothing yet that a hand could work. It needs a small lesson of its own and is item 1h.7g now.
- The panels stand on the land rig only.
- Levels, shaking and feed are shares. No volumes, no rates, no limits of real equipment, no working instruction. ILLUSTRATIVE (Class C).

![Levers above the rails at the three tanks and between them, panel of the tanks, panel and rack at the shaker](modern-1h/1h7b2-places.jpg)
![By hand on a phone: panel, suction lever, line between two tanks, screen, knobs](modern-1h/1h7b2-phone.jpg)

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1881 passed in 62 files |
| `check_panels.cjs`, desktop English | 56 checks, all passed: the guided lessons of cones, tanks and shaker done with the buttons of the hands, the ways between the places, free practice |
| `check_panels.cjs`, phone Russian | 58 of 59 passed. The one failure was the script's: it asked for the next work while the hand was still on its way back. It waits now; the part concerned was run again twice, 22 of 22 passed |
| `check_training.cjs`: phone, desktop | 98 checks in 2 runs, all passed |
| `check_explore.cjs`: phone, desktop | 45 of 46 passed on the desktop in the first round (a walk came 1.41 m far instead of 1.5 m, with three browsers running). Run again: all 46 passed; phone 46 |
| Everything else in a browser | loads 88, crew 80, geology 49, ladders 47, environments 33, languages 28, hands on the pump 23, start 20; all passed |
| Add-on (the game) | 173 passed; the game still adds 1474.0 kB and nothing of it is in the normal build |
| Size | web build 42.48 → 42.91 MB |

## 19. 1h.7c — the control unit of the preventers

**What was there.** The accumulator stood on the site as a model with a card. Nothing on it moved, the card said that it could not be operated, and the exercise on the preventers closed them with buttons that belong to no machine.

**What it is now.** An exercise of its own on one idea: the energy to close the preventers has to be stored **before** it is needed. Pumps push fluid into bottles with gas; the squeezed gas closes the preventers later, also when no pump runs.

| On the board | What one does | What answers |
|---|---|---|
| Three levers with three positions: annular preventer, pipe rams, blind rams | open, middle, close | the element of the stack moves in the drawing; a green or a red lamp shows its end position; the store falls by what the movement took |
| Yellow cover over the lever of the blind rams | lift it, lower it | under it the lever cannot be moved; it cannot be lowered while the lever stands in its way |
| Two switches: electric pump, air pump | off, automatic | the pumps start by themselves when the store has fallen, the electric one first, and stop when it is full; a lamp for each |
| Valve of the bottles | shut, open | with the bottles cut off the pumps fill only the lines, and one movement empties these |
| Three gauges | read | the store, and what stands behind the annular preventer and behind the rams |

**Lessons.** How it works (6 steps) · *Make the unit ready* (guided: bottles, pumps, levers, cover, full store) · *Close without pumps* (guided: both pumps off, two elements closed from the store, then back to ready) · free practice with nine things to find out · self-check: one of four causes why the unit is not ready, found from what gauges and lamps show, and put right. All of it on the screen and by hand at the board.

**Refusals with a reason.** While pipe is in the stack the blind rams do not close, and the comment says why. A lever under its cover asks for the cover to be lifted first. A store that has run down does not finish a movement, and the comment says why.

**The preventers stand under the drill floor** and cannot be seen from the board. A small drawing beside the picture shows the stack with its three elements, green for open and red for closed; a tap enlarges it. It uses the drawing of the jack-up exercise, which is now one shared part with two contents.

**Outside the exercise** the gauges of the unit show a full store, and pumps and lamps stand ready.

**Defects found on the way**

- A fire extinguisher stood exactly where one has to stand in front of the board. It is 1.5 m farther along now.
- The label of the control in work ran under the drawing or over the edge of a narrow screen when neither side had room for it. It goes below its point then, in every exercise.
- `check_offshore.cjs` was behind the simulator in two places: the button of the training report on the start page at sea (1h.10) and the number of exercises on land. Corrected.

**What was reused.** State machine, lessons, comments, hands and panels of 1e, 1h.4 and 1h.7. No new state system.

| Model | Triangles | Size |
|---|---|---|
| `accumulator` with working levers, cover, switches, valve, gauges, lamps | 12,299 | 460 → 573 kB |

**Sources**, for terms and principles only; no value was taken from them: [Offshore Magazine on accumulators](https://www.offshore-mag.com/drilling-completion/article/16763701/selecting-sizing-maintaining-accumulators-for-bops), [DrillingFormulas on accumulators](https://www.drillingformulas.com/accumulators-for-surface-well-control-system-and-requirements/), [Drilling Manual on accumulator units](https://drillingmanual.com/bop-accumulator-units-rig-operations-requirement), [IWCF glossary](https://www.iwcf.org/glossary/master-control-valve/), IADC safety alerts [20-4](https://iadc.org/wp-content/uploads/2020/05/SA-20-4.pdf) and [8-20](https://iadc.org/wp-content/uploads/2020/10/Safety-Alert-8-20.pdf) on levers left in the wrong position.

**Not done here**

- The store is a share of a full one. No pressures, no closing times, no required reserve, no test, and no order of actions for a well that flows. ILLUSTRATIVE (Class C).
- The second panel of the preventers at the driller's place is not there; the exercise of 1e on what closes around what still uses buttons on the screen.
- The choke manifold is the second half of 1h.7c and gets a PR of its own.

![The board with two elements closed, and the whole unit with the cover lifted and all three closed](modern-1h/1h7c-board.jpg)
![By hand on a phone: valve of the bottles, pumps on automatic, cover, levers, bottles cut off](modern-1h/1h7c-phone.jpg)

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1906 passed in 63 files |
| `check_panels.cjs`, desktop English, phone Russian | 18 and 19 checks, all passed: both guided lessons done with the hands at the unit, free practice |
| `check_training.cjs`: phone, desktop | 54 checks each, all passed; the new exercise is in the list |
| `check_explore.cjs`: phone, desktop | 46 each, all passed |
| `check_offshore.cjs`, phone | 146 of 148 in the first round. Both failures were old expectations of the script: it did not know the report button on the start page and counted the exercises on land before this one. Corrected; the parts concerned were run again, 29 of 29 passed |
| Everything else in a browser | loads 88, crew 80, geology 49, ladders 47, environments 33, languages 28, hands on the pump 23, start 20; all passed |
| Add-on (the game) | 173 passed; the game still adds 1474.0 kB and nothing of it is in the normal build |
| Size | web build 42.91 → 43.08 MB |

After the first round one thing changed in the program: a label goes below its point when neither side has room. The unit tests and the parts in the table that show labels (exercises on a phone, hands at the unit, exercises at sea) were run again after that.


## 20. 1h.7c2 — the choke manifold

**What was there.** Pipes, valves and two chokes as a model with a card. The card said that the manifold cannot be operated, the valves had no numbers, and nobody could tell from the model which way the mud takes.

**What it is now.** An exercise on one skill: **trace the way of the mud**, and hold it back at the right place. Exactly one line is open, with a choke in it that works; the others are shut, and a spare one stands ready.

| Where | What one does | What answers |
|---|---|---|
| North side: valves 1, 2, 7, 8, 3 and the hand choke | turn the wheels with both hands | the pointer on the number plate turns along the pipe or across it; the needle moves |
| South side: valves 4, 5, 6 | the same | the same |
| End of the chamber: valve 9 towards the flare | the same | a comment: mud does not belong there |
| Drill floor: panel of the remote choke (new) | two buttons, narrower and wider | gauge before the chokes with the marked middle part, gauge for the place of the choke, red lamp at the end of the scale |

**The plan drawing.** Whoever stands in front of the manifold sees the nearest valves only. A small plan beside the picture shows all nine with their numbers, green for open and red for shut, and draws the mud as far as it gets. Seen from the south it lies the same way round as the model.

**Lessons.** How it works (6 steps) · *Lead the mud through the choke* (guided: begin at the outlet, open the way in, shut the easy way, set the choke) · *Change over to the spare choke* (guided: the needle has risen by itself; try the choke, set the spare one ahead, open the new way, cut off the plugged choke, settle the needle) · free practice with eight things to find out, in which the choke plugs after a while · self-check: a dead end, a plugged choke, a worn choke or an open middle line, told from what the drawing and the two gauges show, and put right.

**Comments on unwise actions.** Shutting the last way out, letting the mud past the chokes, leading it to the flare: the action is carried out, the needle answers, and the comment says why this was not good.

**Controls in rows.** Nine valves did not fit under the picture on a phone. They are small now, three in a row with a green or a red dot, and the picture begins below the drawing instead of behind it.

**Walking around at a machine.** From one wheel to the next the way was sometimes barred by a valve that sticks out. The learner takes some steps back, goes past it and up to the next one. A test walks all these ways.

**Outside the exercise** all valves are shut and the gauges stand at zero, because the preventers are open and nothing comes. Manifold and panel are on the jack-up rig as well.

**What was reused.** State machine, lessons, comments, hands, places and drawing frame of 1e, 1h.4 and 1h.7.

| Model | Triangles | Size |
|---|---|---|
| `choke_manifold` with number plates, pointers, longer stems, shafts to the wheels of the middle line | 19,988 | 766 → 886 kB |
| `choke_panel` (new) | 1,772 | 87 kB |

**Sources**, for terms and principles only (lines side by side, two valves before a choke, plugged and washed-out chokes, first open the new way and then shut the old one): [IWCF level 2 study guide on choke manifolds](https://open-exam-prep.com/study-guides/iwcf-level-2-drilling-well-control/choke-manifolds-auxiliary-control-systems/choke-manifolds-and-chokes), [level 4 on plugging, washouts and switching](https://open-exam-prep.com/study-guides/iwcf-level-4-drilling-well-control/contingency-planning-equipment-complications-diagnostics/choke-plugging-washouts-manifold-switching), [DrillingFormulas on complications](https://www.drillingformulas.com/common-problems-and-complications-during-well-kill-operation/), [Drilling Manual on problems](https://www.drillingmanual.com/well-control-problems-solution-while-operations/) and [on the choke manifold](https://www.drillingmanual.com/choke-manifold/). No source fixes an order for each single valve. The order in the lessons is teaching logic of this simulator; the note of the exercise says that it shows no well-control procedure.

**Not done here**

- Gauges show shares of their scale. No pressures, no limits, no flow rates, no well-control procedure, no kill sheet. ILLUSTRATIVE (Class C).
- Numbers and arrangement of the valves are an example. Real manifolds differ.
- The gas separator behind the manifold has a card and no exercise.

![Manifold with numbered valves, wheels of the middle line, panel of the remote choke, plan drawing](modern-1h/1h7c2-manifold.jpg)
![On a phone: on the screen and by hand](modern-1h/1h7c2-phone.jpg)

**Checked.** By programs, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 1944 passed in 64 files |
| `check_panels.cjs`, desktop English, phone Russian | 26 and 27 checks, all passed: both guided lessons done with the hands at the manifold and at the panel, free practice |
| The other panels by hand, phone Russian | cleaning 22, tanks 27, shaker 12: all passed. Preventers: 18 of 19 twice, a real defect (below); after the correction 19 of 19 |
| `check_training.cjs`, desktop | 59 checks, all passed; the new exercise is in the list |
| `check_explore.cjs`: phone, desktop | 46 each, all passed |
| `check_offshore.cjs`, phone | 148, all passed |
| Everything else in a browser | loads 88, crew 80, geology 49, ladders 47, environments 33, languages 28, hands on the pump 23, start 20; all passed |
| Add-on (the game) | 173 passed; the game still adds 1474.0 kB and nothing of it is in the normal build |
| Size | web build 43.08 → 43.34 MB |

**A dead end of 1h.7c found and corrected.** In the second guided lesson at the control unit of the preventers, the last step waited for an almost full store. The pumps start again only below a somewhat
lower mark. Whoever moved the levers at a certain pace got a store between the two: the pumps rested, and the lesson went on saying that the store was still rising. Now a store is full enough when the pumps
have done their work. A new test follows the help of every guided lesson of every machine at eleven paces, from very quick to slow; without the correction it finds this lesson and no other.

## 21. 1h.7d — the test separator on the platform

**What was there.** Wells, manifold, separators and pumps of the platform as shapes with cards. Nothing of the production part could be worked, no gauge followed a state, and there was no shutdown.

**What it is now.** The first exercise on production. One well is led into the small separator beside the wells. The learner sees **gas, oil and water part**, holds pressure and levels, measures what the well gives, and sees what the protection does when something goes wrong.

| Part | What it does | What answers |
|---|---|---|
| Vessel, cut open during the exercise | water sinks, oil floats on it and runs over the weir, gas rises | liquids at the height of the model, drops, what runs over the weir |
| Gas valve | holds the pressure | gauge with a green part, stem of the valve, rings in the pipe |
| Water valve, oil valve | hold the border between water and oil, and the oil behind the weir | two level glasses, stems, rings |
| Meter on each outlet | show what leaves; a measurement counts only while everything stands still | three pointers, a lamp when the measurement is done |
| Panel (new): well, inlet, choke, three valves with *by itself, shut, half, open*, measurement, reset, emergency button | each switch works on the one state of the exercise | seven lamps, a gauge |
| Protection | shuts the inlet at high pressure or a high level, and an outlet at a low level. It never opens anything by itself | lamp, red frame in the drawing, comment |

**Lessons.** How it works (7 steps) · *Take a well in* (guided: a way for the gas, inlet, well, pressure, a way for the liquids, let it settle) · *Measure the well* (guided) · *Emergency stop and restart* (guided) · free practice with eight things to find out · self-check: one of four causes makes a reading drift; name it, put it right before the protection acts.

**The drawing beside the picture** is a section along the vessel with pressure, both levels and the three valves. It stays in view when the camera looks at the panel.

**Somebody who reads slowly.** The liquids would go on rising while the text of a step is read. In this lesson the machine stands still after each demonstration.

**Found and corrected on the way**

- After an emergency stop the protection could sometimes not be reset, because the cause could not go away with all valves shut. Each protection is released on its own now, and liquids leave slowly by their own weight.
- A green pipe of the upper separator ran through a leg of the jacket and ended in the air. It goes down behind the vessel now and reaches the water treatment.
- In the list of lessons, stars that had not been earned yet were shown bright blue, as if they had. They are grey now, in every exercise.
- Seen from afar and on the lowest quality tier, the separator was missing from the deck: its simple shape had been drawn shifted by the place of the platform, into the sea. The joined simple shapes are now counted from their own root, and a test holds it.
- On a narrow phone, words like "half open" were cut off beside the plus and minus buttons, and protection and emergency button would have had red dots while all was well.

**What was reused.** State machine, lessons, comments and assessment of 1e; equipment loader, close-ups and simple far shapes of 1h.4 and 1h.7; the frame of the drawings from 1h.3b; the rings in pipes from the mud pump; pipes, valves, gauges and materials of the Blender generator. The place on the platform is the one the test separator had before.

| Model | Triangles | Size |
|---|---|---|
| `test_separator` (new): vessel with a cover that is hidden during the exercise, weir, inlet plate, demister, valves, meters, glasses, relief valve | 23,826 | 885 kB |
| `separator_panel` (new) | 4,212 | 202 kB |

**Sources**, for terms and principles only: statements O27 to O32 of `OFFSHORE-REFERENCE-AND-EVIDENCE-REGISTER.md`. They rest on extracts shown by a web search; the pages could not be opened from here.

**Not done here**

- All readings are shares of a scale. No pressures, no set points, no residence times, no limits, no operating procedure. ILLUSTRATIVE (Class C).
- The switches of the panel are worked with buttons on the screen; by hand comes with 1h.7d2.
- The two large separators, the pumps and the metering are still cards (1h.7d3).

![The vessel cut open, the panel, the drawing](modern-1h/1h7d-separator.jpg)
![On a phone](modern-1h/1h7d-phone.jpg)

**Checked.** By programs, not on a phone.

| What | Result |
|---|---|
| `npm test` | 1985 passed in 65 files |
| `npm run build` | `dist` 44.55 MB (43.34 MB before) |
| Browser, exercise at the separator | phone and desktop: all passed |
| Browser, everything else | site, panels, people, loads, ladders, traffic, geology, training, helper, both environments, languages, start-up: passed |
| Add-on | 173 tests passed; it adds 1474.0 kB; nothing of it in the normal build |

The browser checks ran once before and partly once more after the last correction. Two of them failed in the first round: one still expected the old list on the start page, the other found the missing separator described above. Both passed after that. Not repeated after the correction: people, loads, ladders, geology, training and the panels, all on land. The site stands at the origin, so nothing moves there.

## 22. 1h.7d2 — the test separator by hand

**What was there.** The exercise at the separator (1h.7d) with buttons on the screen. By hand one could work only on land.

**What it is now.** The learner walks up to the panel on the platform and works it.

| Control | What the hand does | What answers |
|---|---|---|
| Well, inlet: green and red button each | presses | lamp, oil and gas on their way, drawing |
| Choke: two buttons | presses | what the well gives |
| Three valves | takes the knob and turns it straight to *by itself, shut, half* or *open* | stem of the valve in the pipe, levels, pressure |
| Measurement, reset | presses | lamp, comment |
| Emergency button | the palm pushes it in, and it stays in. To let it out one takes hold of it and pulls | the well and all valves shut; the reset works only after the button is out |

**Switches with several places.** Until now a switch went one step to the left or to the right. A valve with four places would have passed through *shut* on its way from *by itself* to *half*, and the protection would have answered. The buttons of the hand now name the places, and the knob goes straight there.

**On a narrow screen** the drawing of the vessel lies over the upper part of the panel, where the valves are. It moves to the other side while the left hand works, and stays there until the right hand takes over.

**What was reused.** The one state, the lessons and the texts of 1h.7d; the hands, the grips and the ways to a machine of 1h.4 and 1h.7b. New is that this works at sea as well: places to stand are counted in the world, and only machines of the site one is on offer themselves.

**Not done here**

- Shares of a scale only. No pressures, no set points, no operating procedure. ILLUSTRATIVE (Class C).
- Export pumps and metering follow in 1h.7d3.

![At the panel, emergency button](modern-1h/1h7d2-panel.jpg)
![On a phone: emergency button, measurement, valve with named places](modern-1h/1h7d2-phone.jpg)

**Checked.** By programs with software graphics, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 2007 passed in 65 files |
| `check_panels.cjs`, separator | phone Russian 19, desktop English 18 checks, all passed: two guided lessons done with the hands only, free practice |
| `check_panels.cjs`, the five panels on land, phone Russian | 107 checks, all passed |
| Everything else in a browser | hands on the pump 45, choke console 40, loads 28, training 59, exploring 46, both environments 33, languages at sea 29, separator, lift and placing from the screen 67; all passed |
| Add-on (the game) | 173 tests passed; it adds 1474.0 kB, nothing of it is in the normal build |
| Size | web build 44.55 → 44.56 MB |

## 23. 1h.7d3 — export pumps and oil meters

**What was there.** Three pumps and a metering line on the platform as simple shapes with cards. Nothing turned, no gauge followed a state.

**What it is now.** The last part of the way of the oil on the platform: two pumps push it into the pipeline to the shore, and two meters count it. The learner fills an empty pump, lets the air out, starts it against a shut outlet, opens slowly, changes from one pump to the other without a gap, and finds out whether a meter can be trusted.

| Part | What it does | What answers |
|---|---|---|
| Inlet valve, vent, outlet valve of each pump | let oil in, air out, oil out | wheels and lever, sight glass at the vent, inlet and outlet gauge |
| Start and stop on a post beside each pump | motor | shaft turns, lamps, gauges for warmth and shaking |
| Small line back | opens by itself while nothing goes out, and keeps the pump cool | valve, comment |
| Check valve | holds the oil back when a pump stands | flap in the drawing; without it the pump turns backwards |
| Protection of each pump | stops it when it gets no oil or too hot. It never starts anything | lamp, red ring in the drawing, comment |
| Switch at the meter panel | first meter, second meter, or both one after the other | valves of the metering line, three pointers, a lamp when the two differ |

**Lessons.** How it works (7 steps) · *Put a pump into work* · *Change the pumps* · *Can the meter be trusted?* (guided) · free practice with eight things to find out · self-check: one of four causes makes a reading drift; name it, put things right without a gap in the flow.

**By hand.** All 11 controls have a place where one stands and takes hold of them: in front of each pump, at its post, at the meter panel. Buttons lead from one place to the next.

**Two machines of the same kind.** Until now an exercise had one machine of each kind, and a label belonged to a part. Here every part exists twice. A tap on the outlet valve of the second pump would have turned the first one. Parts, labels, controls, readings and cameras now know which of the two they belong to, and a step shows only those of the pump it is about.

**Found and corrected on the way**

- The demonstration of the meters ended before the second one had come to rest: it showed 95 % while the text said that both show the same. A browser check found it; a test holds it now.
- A crew member stood in front of the new meter panel. They stand beside it now.

**What was reused.** State machine, lessons, comments and assessment of 1e; the hands of 1h.4 and 1h.7b; equipment loader, close-ups and far shapes; frame of the drawings from 1h.3b; pipes, valves, gauges and materials of the Blender generator. The three pumps use one model.

| Model | Triangles | Size |
|---|---|---|
| `export_pump` (new, stands there three times) | 16,474 | 650 kB |
| `pump_post` (new, three times) | 2,228 | 107 kB |
| `meter_skid` (new) | 14,586 | 576 kB |
| `meter_panel` (new) | 2,396 | 113 kB |

**Sources**, for terms and principles only: statements O33 to O37 of `OFFSHORE-REFERENCE-AND-EVIDENCE-REGISTER.md`. They rest on extracts shown by a web search; the pages were not opened.

**Not done here**

- All readings are shares of what is usual. No pressures, flows, limits, or operating procedure. ILLUSTRATIVE (Class C).
- A real metering station is checked with devices of its own. Two meters behind each other only show the idea.
- The third pump stands beside the others and takes no part in the exercise.

![Change of the pumps, by hand](modern-1h/1h7d3-pumps.jpg)
![On a phone](modern-1h/1h7d3-phone.jpg)

**Checked.** By programs with software graphics, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 2072 passed in 66 files |
| `check_panels.cjs`, export pumps | phone Russian 31, desktop English 28 checks, all passed: both guided changes done with the hands only, the meters, free practice at all three places |
| The exercise from the screen, whole platform, places, tours, lift, vessel | `check_offshore.cjs` phone 185, desktop 42 checks, all passed |
| Everything else in a browser | training on phone and desktop 59 each, both environments 33 each, exploring 46, separator by hand 19, choke manifold 27, hands on the pump 23, helper at sea 8, languages at sea 29, start-up 20; all passed |
| Add-on (the game) | 173 tests passed; it adds 1474.0 kB, nothing of it is in the normal build |
| Size | web build 44.56 → 46.21 MB, mostly the four models |

## 24. 1h.7e — electric power: generators, switch house, drives

**What was there.** Three generators in containers and a closed switch house as simple shapes with cards. Nothing turned, no gauge followed a state, and nobody could go inside.

**What it is now.** The rig gets its power from somewhere, and that can be tried out. The learner starts a second generator, brings it into step with the first one, joins it, shares the load, takes a generator off again without anybody noticing, and brings the rig back after a blackout.

| Part | What it does | What answers |
|---|---|---|
| Engine and generator (three sets, the third one is locked for repair) | make the power | fan, belt, coupling, smoke, lamps, gauge for warmth |
| Speed knob of each engine | alone it changes the speed, together with another generator it moves the load | load gauges, frequency, synchroscope |
| Switch of each generator with a sync check | joins it to the busbar and parts it again; it closes only in step | needle, lamps, drawing, comment |
| Lights and cabins | the first thing to come back | the lamps of the switch house, and at night the lamps of the whole site |
| Drives of the mud pumps and of the top drive | make their own frequency for each motor; they hold back when the generators have no more to give | gauges, warning lamps, comment |
| Protection | takes a generator off that carries too much, is pulled along by the others, or gets too hot | lamp, comment |

**Lessons.** How it works (7 steps) · *Bring in the second generator* · *Take a generator off* · *After a blackout* (guided) · free practice with eight things to find out · self-check: one of four causes disturbs the power; name it, put it right without a blackout.

**By hand.** The switch house has a door that opens and room to walk in front of the cabinets. All 11 controls are pressed or turned where they are. On the screen the front wall and the roof are taken away so that one sees inside; by hand they stay.

**Outside of the exercise.** The generators follow the rig: the second one joins while drilling and rests otherwise, and the gauges in the switch house show it.

**Found and corrected on the way**

- With the view from behind, the camera left the switch house through the roof. The room is known to the camera now; a test walks through it.
- In a guided step that only asks for patience, one button stood out all the same, sometimes the one that stops the engine. Now none does. This holds for every exercise by hand.
- When the light went out at night, nothing at all could be seen. What hangs on batteries stays lit now.
- The knobs were black on black panels.

**What was reused.** State machine, lessons, comments and assessment of 1e; hands and places of 1h.4 and 1h.7b; doors of 1h.4c; equipment loader, close-ups and far shapes; frame of the drawings from 1h.3b; engine and panel parts of the Blender generator. The three generators use one model.

| Model | Triangles | Size |
|---|---|---|
| `genset` (new, stands there three times) | 20,607 | 798 kB |
| `switchboard` (new) | 17,544 | 897 kB |
| `rig_main` (walk-in switch house, containers with openings) | | 2,983 → 3,083 kB |

**Sources**, for terms and principles only; no value was taken from them. They rest on extracts shown by a web search; the pages were not opened.

- In step before closing, the new one slightly faster, needle slowly clockwise, a sync check that keeps the switch open: [Control.com on synchronizing](https://control.com/forums/threads/47992), [Electrotechnology, eCampusOntario](https://ecampusontario.pressbooks.pub/electrotechnology/?p=464).
- Several engine-generator sets feed one bar, drives feed the machines, and too much load or a lost generator can end in a blackout: US patents [4482857](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/4482857), [8604639](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8604639) and [7954558](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7954558) (drives that hold back).
- Take the load off, open the switch, let the engine run without load, then stop it: [Aurora Generators on cooling down](https://auroragenerators.com/blog/generator-cooldown-shutdown-delay/), [Perkins 1104D manual](https://www.manualslib.com/manual/2776428/Perkins-1104d.html?page=45), [Perkins 1103 manual](https://www.manualslib.com/manual/840593/Perkins-1103.html?page=31).
- After a blackout: a generator on the dead bar, then the load step by step: [DNV on blackouts](https://www.dnv.com/news/2024/11-statutory-blackouts-causes-prevention-effective-recovery/), [IMCA on a closed bus](https://www.imca-int.com/resources/dp/dp-incidents/closed-bus-knowing-the-risks/).
- Leakage found by opening one branch after the other: [Marine Insight on earth faults](https://www.marineinsight.com/marine-electrical/how-to-find-an-earth-fault-on-board-ships/), [HSE information sheet 2/2011](https://hse.gov.uk/offshore/infosheets/is2-2011.htm).

**Not done here**

- All readings are shares of what is usual, and everything goes many times faster than on a rig. No ratings, voltages, limits, or switching procedure. ILLUSTRATIVE (Class C). On a rig only trained electricians and mechanics work here.
- Reactive power, voltage control, phases, and automatic start of a generator are left out. The drawing shows one line.
- The screens in the control room of the platform still show a fixed picture. They come to life with the exercise on alarms and fire water (1h.7f).

![Engine, synchroscope, and the board by hand](modern-1h/1h7e-power.jpg)
![On a phone: after a blackout, and sharing the load by hand](modern-1h/1h7e-phone.jpg)

**Checked.** By programs with software graphics, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 2128 passed in 67 files |
| `check_panels.cjs`, power | phone Russian 22, desktop English 21 checks, all passed: bringing in the second generator and the return after a blackout done with the hands only, free practice at both places |
| Doors and the new switch house | 88 checks, one had expected two doors on the site instead of three; corrected and run again, 44 of 44 passed on land |
| Everything else in a browser | training on phone and desktop 65 each, both environments 33 each, crew 80, geology 49, exploring 46, driller's desk 41, helper 37 and on foot 9, languages 28, tanks 27, choke manifold 27, hands on the pump 23, mud cleaning 22, start-up 20, control unit of the preventers 19, shaker 12, traffic 12; all passed |
| Add-on (the game) | 173 tests passed; it adds 1474.0 kB, nothing of it is in the normal build |
| Size | web build 46.21 → 48.08 MB, mostly the two models |

## 25. 1h.7f — safety at sea, part 1: control room, alarm, fire water

**What was there.** A control room with dark screens and one fixed picture. Gas and flame detectors, sirens, a fire pump and nozzles did not exist or were simple shapes. Nothing on the platform could ring, stop or get wet.

**What it is now.** One part of the lower deck, around the export pumps, is watched over. The learner sees what the platform does by itself when oil leaks, and learns to look for what did *not* happen by itself: people first, stop what feeds the leak, take the pressure away, let the water work, then bring everything back to rest.

| Part | What it does | What answers |
|---|---|---|
| Three gas and three flame detectors | one that sees something warns, two are believed | lamps on the panel and on the detectors, buzzer |
| Alarm panel in the control room | quiets the buzzer, sounds and ends the alarm, stops the oil pumps, opens the relief to the flare and the water valve, is reset | lamps, three gauges, sirens and beacons on the deck |
| Export pumps of 1h.7d3 | stop, their valves shut, the pressure falls | the same pumps that the other exercise works with; the flare burns higher while the relief is open |
| Water valve and nozzles above the pumps | open by themselves in a fire, or by lever or knob | spray, wet deck, falling flames, the first pump cools |
| Fire pump behind the fire wall | starts by itself when the pressure of the fire water falls; only a person stops it | engine, coupling, gauge, lamps at its own panel |
| Screens of the control room (four on the wall, twelve on the desks) | overview of the platform, fire and gas, oil meters with the last minute, list of alarms | they follow the three exercises at sea, and the platform at rest |

**Lessons.** What happens by itself (7 steps) · *Test the fire pump* · *One detector sees gas* · *The fire pump does not start* (guided) · free practice in which something else goes wrong each time, with eight things to find out · self-check: one of four causes; name it before acting, then make the platform safe.

**By hand.** Alarm panel, panel of the fire pump and lever of the water valve: nine controls at three places. The two on the deck are reached with a button or on foot.

**Found and corrected on the way**

- The button that resets the panel could be pressed on the screen but not by hand: it had nothing that says whether it does something now. A test looks at every such button in all exercises.
- On a phone two views of the leak looked at pipes from very near. The places of the camera were searched again with the real, small free part of a phone's picture.

**What was reused.** State machine, lessons, comments and assessment of 1e; hands, places and panels of 1h.4 and 1h.7; export pumps of 1h.7d3, flare of the platform, drawings, machine sounds, equipment loader with far shapes, engine and panel parts of the Blender generator. The room, the desks and the dark screens are those that were there.

| Model | Triangles | Size |
|---|---|---|
| `safety_panel` (new) | 4,612 | 225 kB |
| `fire_pump` (new) | 11,188 | 423 kB |
| `fire_pump_panel` (new) | 1,900 | 86 kB |
| `deluge` (new: valve, pipes, nozzles, detectors, sirens) | 10,926 | 433 kB |
| `platform_main` (room for them, pipes, fire wall) | | 3,855 → 3,891 kB |

**Sources**, for terms and principles only: statements O38 to O43 of `OFFSHORE-REFERENCE-AND-EVIDENCE-REGISTER.md`. They rest on extracts shown by a web search; the pages were not opened.

**Not done here**

- What people do after the alarm (muster places, lifeboats, helideck) comes with 1h.7f2. The people on the platform do not react to the sirens yet.
- Only a pool of burning oil is shown, no jet of burning gas, and nothing about fighting a fire by hand. All readings are shares of a scale, and everything goes many times faster than on a platform. No emergency plan, limits or operating procedure. ILLUSTRATIVE (Class C).
- Water is on one part of the deck only.
- The screens cannot be operated; they show.

**Cost.** All sixteen screens are one mesh with one picture, the flames and the smoke one mesh each, the spray one more. With the tier `medium`: in the control room on foot 163 draw calls and 378 k triangles; the fire at the pump 130 and 289 k on a desktop, 119 and 245 k on a phone's picture.

![Fire at the first pump, the control room, and the alarm panel by hand](modern-1h/1h7f-safety.jpg)
![On a phone: the exercise, the panel of the fire pump and the water valve](modern-1h/1h7f-phone.jpg)

**Checked.** By programs with software graphics, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 2195 passed in 68 files |
| `check_panels.cjs`, safety | phone Russian 25, desktop English 24 checks, all passed: the leak and the fire without the pump worked with the hands only, free practice at all three places |
| `check_offshore.cjs` | safety 18 (phone), export pumps 18 (phone), separator 21 (desktop), platform on foot 11 (phone); all passed |
| Everything else in a browser | doors 89, crew 80, training on phone and desktop 65 each, geology 49, exploring 46, driller's desk 41, helper 37 and on foot 9, both environments 33 each on phone and desktop, languages 28, tanks 27, choke manifold 27, hands on the pump 23, electric power 22, mud cleaning 22, start-up 20, control unit of the preventers 19, shaker 12, traffic 12; all passed |
| Add-on (the game) | 173 tests passed; it adds 1474.0 kB, nothing of it is in the normal build |
| Size | web build 48.08 → 49.37 MB, mostly the four models |

## 26. 1h.7f2 — safety at sea, part 2: muster and lifeboat

**What was there.** Two closed lifeboats hung at the lower deck and could only be looked at. There was no way into them, no winch, no straps, and a green area with nothing on it. The people of the platform did not care about an alarm.

**What it is now.** The other half of an alarm: what people do. The learner leads the muster area, finds out who is missing, reports it, waits for the order, and brings the lifeboat to the water.

| Part | What it does | What answers |
|---|---|---|
| People of the platform | leave their work when the alarm sounds, walk to the muster area, each to an own place, go up the stair into the boat, or go back to work | the same people as before, with their own way of walking; they go around each other and around the learner |
| Board with nine tags | whoever arrives turns the own tag to green; buttons for the drill alarm, for counting and for calling names; a switch with three reports and a radio | tags, lamp, siren, numbers in the panel |
| Two straps | hold the boat until a lever takes them off | they fall away from the hull; the boat cannot leave while one is on |
| Winch with brake and motor | the brake is held open and the boat sinks by its own weight; the motor lifts it, and a switch stops it at the top | drum, ropes, the boat itself, down to the waves and up again |
| Boat | engine, door, hooks and rudder; it floats on the same waves that are drawn, and sails away | wake, engine sound, drawing beside the picture |
| Stair and small platform at both boats | the way into the boat | can be walked on |

**Lessons.** From the alarm to the open sea (8 steps) · *Who is missing?* · *Heads and tags do not fit* · *Try the empty boat* · *Leave the platform* (guided) · free practice in which every alarm brings something else, with eight things to find out · two self-checks: what the count says (one of four causes), and leaving with nobody left behind.

**By hand.** Board, both straps, brake and motor of the winch: eight controls at four places. The lessons in which the learner sits in the boat are worked with the buttons on the screen.

**Found and corrected on the way, for all exercises**

- The first step of every exercise measured the free part of the screen before the panel had its text. On a phone the camera stood less than half as far away as it should. All first steps of land and sea were looked at again on a phone.
- In *Pipe connection* a beam of the derrick stood in front of the elevator at the height where the lesson begins, and others passed by on the way up. The camera now looks in through the open front of the derrick.
- Labels: a long one below its dot no longer leaves the screen, texts keep clear of the microphone button, and their width is measured only when they can be seen, so two texts no longer run into each other.

**What was reused.** State machine, lessons, comments and assessment of 1e; people, walking and traffic of 1h.1 and 1h.5; hands and places of 1h.4; waves, drawings, machine sounds, equipment loader with far shapes, board parts of the Blender generator.

| Model | Triangles | Size |
|---|---|---|
| `muster_board` (new) | 3,080 | 187 kB |
| `boat_station` (new: boat, arms, ropes, straps, winch) | 14,791 | 617 kB |
| `platform_main` (stairs and small platforms at both boats) | | 3,891 → 3,958 kB |

**Sources**, for terms and principles only: statements O44 to O51 of `OFFSHORE-REFERENCE-AND-EVIDENCE-REGISTER.md`. They rest on extracts shown by a web search; the pages were not opened.

**Not done here**

- The helideck has no exercise yet: it became an item of its own, 1h.7f3.
- One of the two boats works. Inside it there is no room to look around in, and people are not seen once they have gone in.
- The alarm of the exercise on fire water (1h.7f) does not call the people; each exercise has its own alarm.
- Nine names, one boat, and everything goes much faster than on a platform. No emergency plan and no manual of a boat. ILLUSTRATIVE (Class C).
- The optional game shares this platform: in its third chapter one person now stands a metre from the old place, because the stair is there. Story, saves and modes are unchanged.

**Cost.** The people are those who were there before; board and boat are one set of parts each. With the tier `medium`: the muster area with everybody coming 169 draw calls and 317 k triangles on a desktop, 166 and 286 k on a phone's picture; the board close up 131 and 247 k.

![The muster area, the board and the boat on its way](modern-1h/1h7f2-muster.jpg)
![On a phone: the exercise, and the board and the winch by hand](modern-1h/1h7f2-phone.jpg)

**Checked.** By programs with software graphics, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 2252 passed in 69 files |
| `check_panels.cjs`, muster | phone English and Russian 21, desktop English all passed: the count with one missing and the empty boat worked with the hands only, free practice at three of the four places |
| `check_offshore.cjs` | muster 17 (phone, desktop), alarm and fire water 18, export pumps 18, lifting 21, places 13, platform on foot 11 (phone), separator 21 (desktop); all passed |
| Everything else in a browser | doors 89 and on the platform 30, crew 80, training on phone and desktop 65 each, geology 49, exploring 46, driller's desk 41, both environments 33 each on phone and desktop, languages 28, tanks 27, choke manifold 27, alarm panel by hand 24, hands on the pump 23, electric power 22, mud cleaning 22, start-up 20, control unit of the preventers 19, shaker 12, traffic 12, helper at sea 8 and on foot 9, carrying 6; all passed |
| Add-on (the game) | 173 tests passed, its third chapter played through in a browser (36 checks); it adds 1474.0 kB, nothing of it is in the normal build |
| Size | web build 49.37 → 50.34 MB, mostly the two models |

## 27. 1h.7f3 — safety at sea, part 3: helideck

**What was there.** A painted helideck on the roof of the quarters with nets and a windsock. Nothing ever landed there, and a card was all one could open.

**What it is now.** The learner runs the deck: looks for everything that stands in the way, tells the pilot, and takes care of the people while the rotor turns.

| Part | What it does | What answers |
|---|---|---|
| Helicopter | waits far out, comes in against the wind, turns away when it hears no, sees red lights or somebody on the deck; stands with its rotor turning, opens the door, leaves | rotor, body that leans in turns, red lamp, sound that beats with the blades, shadow |
| Crane beside the deck | turns until its operator is told to rest | the boom swings away |
| Things on the deck | a loose sheet that the air of the rotor takes along if nobody removed it | one of the crew folds it and carries it away |
| Deck crew | two people go to the foam monitors when they are sent; a visitor may walk out at the wrong moment | the same people as before, on the same floors |
| Panel (new) | windsock switch, red lights, "no", "clear", and buttons for crane, sheet, crew, wedges, passengers | lamps at the deck, pilot, people |
| Foam valve and monitors (new) | the valve opens the pipe between both | lever, comment |
| Passengers | come out one by one on the side of the door, then the next group goes in | their own way to the stair and down |
| Windsock | shows one of three winds | cloth, and the side from which the helicopter comes |

**Lessons.** A helicopter comes and goes (8 steps) · *Before the landing* · *Not now* · *While it stands* (guided) · free practice in which every helicopter finds something else, with eight things to find out · two self-checks: what is not ready (one of four causes), and a whole turn on the deck.

**By hand.** Eleven controls at two places, the panel and the foam valve, from two small platforms beside the deck with their own stairs.

**Found and corrected on the way**

- A button whose state says "done" was taken for one that does nothing, so the bar for the hands never offered it. Buttons can say now which of both they mean, and a new test plays every guided lesson of every machine with the hands and asks whether the help can be followed.
- The camera for the helicopter stands low and a little to the side, so that on a phone the machine far out is beside the drawing and not behind it.
- The card of the quarters showed mostly the roof; it now shows the building.

**What was reused.** State machine, lessons, comments and assessment of 1e; people of 1h.5; hands and places of 1h.4; crane, windsock and deck of 1g.4; drawings, sounds, loader with far shapes, board parts of the Blender generator.

| Model | Triangles | Size |
|---|---|---|
| `helicopter` (new) | 13,331 | 454 kB |
| `helideck_gear` (new: monitors, pipe, valve, lamps, sheet, wedges) | 6,484 | 224 kB |
| `deck_panel` (new) | 3,100 | 154 kB |
| `platform_main` (two small platforms with stairs) | | 3,958 → 4,001 kB |

**Sources**, for terms and principles only: statements O52 to O58 of `OFFSHORE-REFERENCE-AND-EVIDENCE-REGISTER.md`. They rest on extracts shown by a web search; the pages were not opened.

**Not done here**

- One made-up helicopter, three winds, no waves, fog or night landing. Everything goes much faster than in life. No procedure of a helideck and no words of real radio traffic. ILLUSTRATIVE (Class C).
- The sign for the people (the red lamp goes out) is a rule of this exercise; no source for it was found.
- A fire on the deck is not shown; the foam only waits.
- The crane above the ship rests during the exercise, so that nothing hangs in the way of the helicopter.
- The optional game shares this platform: in its third chapter one person on the roof now stands a metre from the old place, and two walk around the new stairs. Story, saves and modes are unchanged.

**Cost.** The helicopter is loaded with the platform but shown only while the lesson runs; two of the six people in the lesson were there before. Models: helicopter 13 k triangles, what stands around the deck 6 k, the panel 3 k. With the tier `medium`, on a desktop: 177 draw calls and 329 k triangles with the helicopter far off, 143 and 315 k later; the platform without a lesson 139 and 372 k. On a phone's picture (tier `low`) 169 and 297 k.

![The helicopter waits, the crane is told to rest, and the helicopter stands with its rotor turning](modern-1h/1h7f3-helideck.jpg)
![On a phone: the exercise, and the panel and the foam valve by hand](modern-1h/1h7f3-phone.jpg)

**Checked.** By programs with software graphics, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 2318 passed in 70 files |
| `check_panels.cjs`, helideck | phone English and Russian 22 each, desktop English (deck made ready, passengers, free practice) all passed: worked with the hands only |
| `check_offshore.cjs` | helideck 17 (phone, desktop), muster 17, alarm and fire water 18, export pumps 18, lifting 21, places 13, platform on foot 11, separator 21 (phone); all passed |
| Everything else in a browser | doors 89 and on the platform 30, crew 80, training on phone and desktop 65 each, geology 49, exploring 46, driller's desk 41, both environments 33 each on phone and desktop, languages 28, carrying 28, tanks 27, choke manifold 27, alarm panel by hand 24, hands on the pump 23, electric power 22, mud cleaning 22, muster by hand 21, start-up 20, control unit of the preventers 19, shaker 12, traffic 12, helper at sea 8 and on foot 9; all passed |
| Add-on (the game) | 173 tests passed, its third chapter played through in a browser (30 and 36 checks); it adds 1474.1 kB, nothing of it is in the normal build |
| Size | web build 50.34 → 51.30 MB, mostly the helicopter and what stands around the deck |

## 28. 1h.7g — mixing hopper

**What was there.** A card, a hopper as part of the tank fittings with a rim above the eyes, and an exercise on the tanks that had powder in its drawing but nothing to pour.

**What it is now.** The learner adds powder to the mud: starts the jet, opens the gate as far as the jet can carry, pours one sack after the other, waits, takes a sample, and shuts everything in the right order. Three things can go wrong, and all three can be seen: the throat is blocked, the powder hangs in the cone, mud comes up and runs over.

| Part | What it does | What answers |
|---|---|---|
| Pump and jet | the pull grows and fades with the jet; a wide open gate costs some of it | needle, lamp, shaft, sound |
| Gate (red lever, three places) | shut, half, wide | plate, plate with marks; the lever stands where the state says |
| Sacks of barite and bentonite | lie on the table, are carried over the opening and emptied | the powder grows in the cone and sinks into the throat; dust; the empty sack goes, a full one comes |
| Throat | takes only as much as the jet carries; else it is blocked until the gate is shut and the jet has washed it | gauge falls to nothing, mud rises |
| Vibrator | loosens powder that hangs | lamp, cone |
| Water, sample cup, mask | water thins the mud; the sample tells weight and thickness, but only when the tank is mixed; the mask belongs on before the first sack | jet of water, cup, comments |

**Lessons.** *How powder gets into the mud* (explained) · *Make the mud heavier*, *The powder hangs*, *The throat is blocked* (guided) · free practice with eight things to find out · two self-checks: why nothing goes down (one of four reasons, the inside of the drawing is hidden), and an order of the mud engineer without help.

**By hand.** Panel, gate and water valve in front of the hopper; sacks and mask one step to the right; the cup below its tap at the wall of the tank, one more step. The player takes the sack, walks with it along the table and empties it with both hands, seen from the own eyes or from behind. On the screen one of the crew does the same.

**Found and corrected on the way**

- Places of one exercise that are only some steps from each other were changed with a jump, and a control that is worked from beside its place led back again and again. Such places are walked to now (`walks` in `src/hands/points.js`).
- The hopper is lower than before: its rim was above the shoulders of the person who pours.
- The table with the sacks stood in front of the ladder of the tanks, and the sample tap inside it. The table is shorter, the tap is beside the ladder, and whoever looks at the ladder is offered to climb it although a place to work is next to it.
- At the end of a row of places the next two are offered, not only the neighbour.
- The mixing hopper no longer opens the exercise on the tanks; it has its own. The tanks keep theirs.

**What was reused.** State machine, lessons, comments and assessment of 1e; people of 1h.5 and the way the platform's crew is led in 1h.7f2; hands and places of 1h.4; drawings, sounds, loader with far shapes, board parts of the Blender generator.

| Model | Triangles | Size |
|---|---|---|
| `mixing_hopper` (new) | 8,556 | 354 kB |
| `hopper_panel` (new) | 1,612 | 78 kB |
| `tank_fittings` (without the old hopper) | 12,782 | 581 kB |

**Sources**, for terms and principles only; no value was taken from them. They rest on extracts shown by a web search; the pages were not opened.

- A pump drives mud through a nozzle, and the jet draws the dry powder in; add slowly so that nothing plugs; the hopper has to be free and the feed right before anything is added: [CETCO data sheet on a venturi mixing hopper](https://www.mineralstech.com/docs/default-source/performance-materials-documents/cetco/drilling-products/technical-data-sheets/tds---venturi-mixing-hopper.pdf).
- A partly open valve under the hopper draws the powder in, and the valve is shut when everything is in: [Toro FM 330 mud mixer, manual](https://manualslib.com/manual/2531307/Toro-Fm-330.html?page=13), a smaller machine for horizontal drilling.
- Hopper and valves are lined up before mixing: [IADC, From Rig Up to Spud](https://iadc.org/safety-meeting-topics/safety-from-rig-up-to-spud/). Hoppers take in air as well: US patents [7401973](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7401973) and [6357906](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6357906).
- Barite raises the weight of the mud: [OSHA on drilling fluid, archived](https://webarchive.library.unt.edu/web/20170124204400/https:/www.osha.gov/SLTC/etools/oilandgas/drilling/drillingfluid.html). Dust masks when a barite powder is discharged: [SLB MicroBar](https://www.slb.com/products-and-services/innovating-in-oil-and-gas/drilling/drilling-fluids-and-well-cementing/drilling-fluids/drilling-fluid-additives/weighting-agents/microbar).
- **No source was found** for what happens when the pump is stopped with the gate open (here mud comes up and runs over), and for shaking the cone. Both are plausible and part of the teaching model only.

**Not done here**

- Two powders, sacks of one size, and everything goes much faster than on a rig. Weight and thickness are "too little, right, too much". No recipe, no rates, no pressures, no chemistry, no working procedure. ILLUSTRATIVE (Class C).
- The mask is shown on its hook and disappears when it is worn; the figure does not wear it.
- Big bags, silos and automatic mixers are not there.

**Cost.** web build 51.30 → 51.62 MB. The land rig draws the same as before: the new models take the place of the simple ones when somebody comes near. The add-on still adds 1474.1 kB of its 1500.

![The hopper from above, a sack on its way, mud running over](modern-1h/1h7g-hopper.jpg)
![On a phone: the exercise, and by hand](modern-1h/1h7g-phone.jpg)

**Checked.** By programs with software graphics, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 2369 passed in 71 files |
| `check_panels.cjs`, hopper | phone Russian 31, desktop English 30 (heavier, thicker, blocked, free practice), worked with the hands only; all passed |
| `check_ladders.cjs` | found that the ladder of the tanks could not be climbed any more; corrected, then 16 passed on the phone, and 16 for each of the three ladders on the desktop |
| Everything else in a browser | doors 89 and on the platform 30, crew 80, training on phone and desktop 72 each, geology 49, exploring 46, driller's desk 41, both environments 33 each on phone and desktop, languages 28, carrying 28, tanks 27, choke manifold 27, export pumps by hand 29, alarm panel 24, hands on the pump 23, electric power 22, solids control 22, helideck 22, muster 21, start 20, preventers 19, separator 19, traffic 12, shaker 12, the parts at sea 8 to 21; all passed |
| Add-on (the game) | 173 tests passed, its third chapter played through in a browser (30 and 36 checks); nothing of it is in the normal build |
| Pictures | every step looked at on a phone screen (Russian) and a desktop (English), by hand from the own eyes and from behind |

Not checked: a real phone (speed, memory, heat), and whether somebody who works with drilling mud finds the behavior believable.

## 29. 1h.9a — light under decks and in rooms

**What was there.** One sun with shadows, and light from the sky that reached every surface alike: under a drill floor, in a hull and in a control room as strongly as in the open. Rooms looked grey and flat, their lamps lit nothing by day, and rust ran down the walls of an office as it does outside.

**What it is now.** For every 60 centimeters of air on and around an installation it is worked out beforehand how much of the sky can be seen from there, how much of the surroundings, how much light comes from lamps, and whether it is a room. The picture uses these numbers for everything that is drawn there.

| Part | What one sees |
|---|---|
| Under a deck, between tanks, under the drill floor | the light grows weaker with every meter away from the edge |
| Rooms (control room, switch rooms, hull with the pumps, cabins, workshop) | lit by their ceiling lamps by day as well, warmer than outside, dark when an exercise switches the power off |
| Walls of rooms | no rust and no streaks of rain |
| Eyes | they get used to the shade within a second or so: under a deck one sees well again, and the sea outside looks brighter |
| People, loads, machines that move | take the light of the place where they are, because the air is measured and not the surface |

**How it works**

- `tools/build_light.mjs` sends 64 rays from every point through the same models that the walking grids are made from, looks for ceiling lamps, softens hard edges inside the same air, and writes one small file for the land rig, the jack-up with the wellhead platform, and the production platform. It takes one to four minutes for each and has to be run again when a model changes; `test/daylight.test.js` says so.
- `src/scene/daylight.js` reads the file, `src/scene/worldFx.js` looks into it once per pixel. No light, no shadow and no picture more is drawn.
- Qualities *high* and *medium* use it. *Low* and *minimal* stay as they were and do not load the files. While the jack-up moves in its exercise, and below the ground, it is switched off.
- The add-on does not ask for it and looks as before.

**Limits**

- It is a picture and no lighting calculation: strength of lamps and the way eyes open are chosen by eye. ILLUSTRATIVE (Class C).
- Things that move throw no shade into these numbers. Their sun shadow is as before.
- A door that opens does not let more light into a room.

**Cost.** web build 51.62 → 52.09 MB: three light files of 71 kB (land), 246 kB (jack-up with wellhead platform) and 134 kB (production platform); only those of the chosen environment are loaded. Draw calls and triangles are the same as before. The graphics card reads one more small picture for every pixel and holds up to about 3.7 MB more. What that means for the speed on a phone is not measured.

![Before and after at sea: switch room of the platform, pump room in the hull, control room](modern-1h/1h9a-sea.jpg)
![Before and after on land: under the drill floor, switch house](modern-1h/1h9a-land.jpg)

**Checked.** By programs with software graphics, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 2380 passed in 72 files, 11 of them new: every light file belongs to the models as they are now, open air is bright, places under decks are darker, rooms are rooms and have lamps |
| Qualities | the offshore world opened on *medium* and *high*: loaded, no errors; the browser checks below run on *minimal*, which does not use the new light |
| Everything in a browser | doors 89 and on the platform 30, crew 80, training on phone and desktop 72 each, geology 49, exploring 46, driller's desk 41, both environments 33 each on phone and desktop, hopper 31 and 30, languages 28, tanks 27, choke manifold 27, export pumps by hand 29, alarm panel 24, hands on the pump 23, electric power 22, solids control 22, helideck 22, muster 21, start 20, preventers 19, separator 19, shaker 12; ladders, traffic, carrying and the parts at sea too; 44 runs, all passed |
| Add-on (the game) | 173 tests passed, its third chapter played through in a browser (30 and 36 checks); nothing of it is in the normal build |
| Pictures | rooms, hull, decks, drill floor and overview by day and by night, before and after, looked at one by one |

Not checked: a real phone (speed, memory, heat, and how the light looks on its screen).

## 30. 1h.9b — water, sky and air at sea

**What was there.** Close to the camera the sea looked good. Farther out a few long waves drew the same stripes to the horizon, the water carried no foam but on steel, only the vessel was mirrored in it, and the air was as dusty as in the desert. At night the installation that is not visited stood in the dark, although its lamps were lit.

**What it is now**

| Part | What one sees |
|---|---|
| Far sea | crests bend and come in groups, with calm and windy fields between them; no stripes and no tiles |
| White caps | here and there a crest breaks, more of them where the wind is stronger; none at the horizon |
| Mirrored in the water | hull and quarters of the jack-up, wellhead platform, production platform and the vessel, broken up by the ripples and with soft edges |
| Air | by day and in the evening clearer and a little bluer than on land; the night as before |
| Open decks and roofs | wet places with the sky in them, only where nothing is above; dry under decks and in rooms; gratings hold no water |
| Night | the neighbouring installation is lit by its own lamps |

**How it works**

- `src/scene/offshore/sea.js`: the same two pictures of ripples are read in two more sizes; what is mirrored is ten plain boxes (`STANDS` in `layout.js`, and the vessel). While the jack-up is on its way in its exercise, the boxes are left out.
- `src/scene/weathering.js` puts the wet places where the light file of 1h.9a says that the sky is open.
- `src/scene/worldFx.js`, `setOther()`: a simple pattern of lamplight for the installation that is not visited. The one that is visited keeps its real lamps.
- Qualities *high* and *medium*. On *low* and *minimal* only the air and the lamps of the neighbour changed.
- The add-on uses the same sea without any of this and keeps its look.

**Limits**

- The waves are the ones from before, about a meter high at most, and do not follow a weather. No rain, no storm.
- The mirrored boxes have no windows and no colours of their equipment. Legs and jackets are not mirrored.
- ILLUSTRATIVE (Class C); no sea state is claimed.

**Cost.** Web build 52.09 → 52.10 MB, no new file. Draw calls and triangles unchanged. The water is more work for the graphics card: with software graphics one picture of the open sea took 128 instead of 107 milliseconds, overviews and decks 7 to 13 percent more. These numbers only compare the two versions; they are not the speed of a phone.

![Before and after: production platform, jack-up, night, wet deck](modern-1h/1h9b-sea.jpg)

**Checked.** By programs with software graphics, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 2383 passed in 72 files; new: mirrored boxes stand above the crests and where the installations are, the new water and the lamps of the neighbour only where they are asked for |
| Everything at sea in a browser | opened on *low*, *medium* and *high* without errors; under water 11, walking 9, vessel 8, bridge 8, lifting 21, placing the jack-up 25, muster 17, alarms 18; both environments 33, exploring 46, start 20; all passed |
| Add-on (the game) | 173 tests passed, its third chapter played through in a browser (30 and 36 checks); nothing of it is in the normal build |
| Pictures | day, sunset and night, near and far, before and after |

Not checked: a real phone (speed, memory, heat). If the sea is slow there, the new part can be kept for *high* alone by changing one number.

## 31. 1h.9c — surfaces near the eye

**What was there.** Pictures from the height of the eyes were taken on land and at sea. Ground, drill floor, mud tanks, pumps and containers were good. The big smooth walls were not: quarters, the house of the vessel, the driller's cabin, the control room and the switch room looked like stained concrete and not like painted steel. On columns the stains stood opposite each other like in a mirror.

**What it is now**

| Part | What one sees |
|---|---|
| Hulls, quarters, decks, fire walls at sea | shell plates with weld seams, each plate a slightly different shade, drawn in a little between the frames behind it; glossier paint with fewer stains; rust begins at the seams |
| Rooms | clean walls with panel joints, ceiling tiles; on land the driller's cabin, at sea the control room, the switch room and others |
| Columns and pipes | the pattern no longer meets itself in a mirror line |
| Rust and dirt | keep their own colour on dark paint; before they were nearly black on a dark hull |

**How it works**

- `src/scene/weathering.js`: joints and plates are drawn by the shader (`WX_PLATE`), without a new picture and without new triangles.
- `markFaces()` stores with each corner how big the flat face around it is, one byte. So seams appear on walls and never on handrails or small parts.
- Whoever loads a model names the parts that get plates (`upgradeMaterials(…, { plates })`): 1 for steel structures, 2 for rooms only.
- Whether a point is in a room comes from the light files of 1h.9a.
- Qualities *high* and *medium*. *Low*, *minimal* and the add-on look as before.

**Limits**

- Size and place of plates, seams and panels are chosen for the eye. They follow no drawing and no rule of a classification society. ILLUSTRATIVE (Class C).
- Containers, cabins of the camp and small houses keep their old walls, which are corrugated.

**Cost.** Web build 52.10 MB as before, no new file, no new picture. Triangles unchanged, no new draw calls in the pictures measured. One byte for each corner of the plated parts. The shader has more to do: with software graphics one picture at sea took 4 to 16 percent longer, on land 4 to 9 percent. A first version took 20 to 37 percent longer and was rewritten. These numbers only compare the versions; they are not the speed of a phone.

![Before and after: driller's cabin, control room, quarters, vessel](modern-1h/1h9c-surfaces.jpg)

**Checked.** By programs with software graphics, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 2387 passed in 72 files; new: seams only on big faces, plates only where a part asks for them, parts that are joined later stay alike |
| In a browser | sea on *low*, *medium* and *high*; both environments, exploring, start, doors, bridge, vessel, under water, placing the jack-up; mud tanks by hand and the whole geology on *medium*: all passed |
| Add-on (the game) | 173 tests passed, its third chapter played through in a browser; nothing of it is in the normal build |
| Pictures | land and sea, near and far, before and after |

Found on the way and mended: on land the white parts of the simple machines could not be joined any more, because only some of them had the new mark. Nothing looked wrong, but there were more draw calls and an error in the log. A test now watches this.

Not checked: a real phone (speed, memory, heat).

## 32. 1h.9d — below the ground, speed and size

**What was there.** The views of the rocks, the structures and the well were good and stay. The bit and the drill string looked like grey plastic, the core box like a flat orange tray. A count of all WebGL calls showed where the graphics memory goes: 272 MB on land, half of it for the surface pictures, some of which were there twice.

**What it is now**

| Part | Change |
|---|---|
| Bit, drill collar | worn steel: scored around the axis, dull and bright patches, streaks of dried mud |
| Core box | sawn boards with grain, knots and darker ends |
| Surface pictures, pictures of barrels, crates and bottles | stay compressed on the graphics card; one picture that is used in two sizes is there once |
| Shadow maps | half of the memory for depth; the shadows themselves are unchanged |
| Reflections of the sky | work pictures are given back after use |
| Models in the app package | triangle lists are stored so that the package compresses them to a quarter |

**Measured** on quality *medium*, screen 960 × 430 at double density. Memory is counted at the WebGL calls of the browser, not on a phone.

| | Before (1h.9c) | Now |
|---|---|---|
| Graphics memory on land, highest value | 272 MB | 112 MB |
| Graphics memory at sea, highest value | 189 MB | 102 MB |
| Web build | 52.10 MB | 51.27 MB |
| Web build as a zip archive | 23.3 MB | 19.4 MB |
| Archive with the test APK from GitHub | 27.2 MB | 23.5 MB |
| Draw calls and triangles | | unchanged |

Loading to the finished picture took the same time here as before (142 and 143 seconds on land, 281 and 273 at sea, with software graphics and other checks running beside it). The memory of the program itself grew by 5 to 16 MB, because the compressed copies are kept there.

**How it works**

- `src/core/ktx2.js` reads KTX2 files (Basis Universal, ETC1S) with the transcoder that comes with three.js and hands each graphics card the format it knows: ETC2 on phones, BC7 or BC1/BC3 on desktops, plain pixels where there is nothing. The transcoder (0.56 MB) is loaded with the first picture, after the installation is usable.
- The transcoder writes two of its functions at run time, which pages with a strict security policy forbid. The build replaces them by ordinary functions (`tools/basis_plain.mjs`). Without this, the surfaces would have stayed plain on such a page; the Android app has no such policy.
- `tools/pack_textures.py` makes the files. The originals moved to `prototype/assets/textures` and `prototype/assets/props` and are no longer in the app.
- `src/core/glbPack.js` rewrites the triangle lists while building (`vite.config.js`) and puts them back exactly when a model is loaded. The files in `public/` stay ordinary GLB files.
- `src/scene/geology/surfaces.js` draws wood and steel in the shader, without a picture. Qualities *high* and *medium*.

**Looked at and left alone**

- Rounding the positions in the models would save 0.6 MB more, at the price of new model files: not done.
- Packing the corners of the models (positions, normals, picture coordinates) with meshoptimizer made the archive larger than plain zip does: not done.
- The pictures of the people (three, 16 MB of graphics memory) stay as they are: faces are looked at closely, and the files would become larger.

**Limits**

- Compressed pictures lose a little. At five times magnification small steps show at the edges of the floor pattern; in the scene no difference was found.
- A copy of the compressed pictures stays in the memory of the program (about 19 MB on land; before, the unpacked pictures were kept, which is more), so that they are back at once when Android takes the graphics card away for a moment.
- The look of worn steel and wood is chosen for the eye. ILLUSTRATIVE (Class C).

![Before and after: bit and core box](modern-1h/1h9d-below.jpg)

**Checked.** By programs with software graphics, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 2403 passed in 74 files; new: every model comes back from the package byte for byte, every surface picture can be read with all its sizes, the props are the same models as before |
| In a browser | sea on *low*, *medium* and *high*; both environments, exploring, start, doors, bridge, vessel, under water, placing the jack-up; mud tanks by hand and the whole geology on *medium*: all passed |
| Strict security policy of a page | the start check now runs under one; the variant for a web page starts with all pictures on land and at sea |
| Add-on (the game) | 173 tests passed, its third chapter played through in a browser; nothing of it is in the normal build |

Not checked: a real phone (speed, memory, heat). ETC2, the format of phones, was read in the tests and by software graphics, not by the graphics chip of a phone.

## 33. 1h.7h — gas compressor

**What was there.** Two machines, a cooler and a flare on the platform as simple shapes with cards. The gas had no way at all: the exercise on the separator ended at its gas outlet, and the flame was only a picture.

**What it is now.** The way of the gas: drops are caught, the gas is pressed together, cooled and sent on; what the machine leaves goes to the flare. The learner gives the shaft oil, opens the line back, starts, opens the outlet and closes the line back step by step, takes the machine out of work, and finds out from the lamp that came first why it has stopped.

| Part | What it does | What answers |
|---|---|---|
| Oil pump | pushes oil between shaft and bearings; without it the machine does not start | needle, lamp, sight glass, sound |
| Inlet, outlet, check valve | the way of the gas | wheels, needles, flap in the drawing |
| Line back, four steps | gas of its own for a machine that gets too little | valve, flow needle, flame |
| Motor and shaft | shakes more on its way up and down | shaft turns, needle of the shaking, sound |
| Too little flow | the gas falls back through the wheels, with bangs | flow needle swings below nothing, everything shakes, bangs |
| Scrubber | gathers drops; empties itself, or by hand when that valve sticks | level glass, drops into the funnel |
| Coolers | six large fans on top, one more set that is switched on by hand | fans turn, needle of the warmth |
| Alarm panel | six lamps; the first one keeps a mark; seen, then released | flashing, steady, dark |
| Protection | stops the machine on five signals and opens the line back | lamp, comment |
| Flame of the flare | burns what the compressor leaves | grows and shrinks |

**Lessons.** *How the compressor works* (7 steps) · *Put it to work*, *Take it out of work*, *It has stopped: why?* (guided) · free practice with eight things to find out · self-check: a reading drifts for one of four reasons; name it, put things right or take the machine out before the protection does.

**By hand.** All nine controls at two places: the panel in front of the machine and the drain at the foot of the scrubber. The control room shows the compressor on its overview and its alarms in the list.

**Found and corrected on the way**

- The note "Loading details: 98 %" never went away at sea on *low* and better, since the helicopter came in 1h.7f3: its model is fetched only when its exercise begins, but was counted as something still to come. A test holds this now, and the browser check on every quality waits for the end of the loading.
- The coolers had their fans below the tubes, where nobody could see them. They are on top now, with rings and guards.
- The view on the compressors from their card went through a beam. Both views were worked out anew.

**What was reused.** State machine, lessons, comments and assessment of 1e; hands and places of 1h.4 and 1h.7b; loader, close-ups and far shapes; frame of the drawings; flare of 1h.7f; screens of the control room; pipes, valves, gauges and materials of the Blender generator. No new material and no new picture.

| Model | Triangles | Size |
|---|---|---|
| `compressor` (new, stands there twice) | 25,530 | 1,031 kB |
| `compressor_panel` (new) | 8,144 | 402 kB |
| `cooler_fans` (new) | 3,692 | 124 kB |
| platform with its small parts (simple shapes replaced by simple shapes) | | 4.49 MB of 4.5 |

**Sources**, for terms and principles only: statements O59 to O66 of `OFFSHORE-REFERENCE-AND-EVIDENCE-REGISTER.md`. They rest on extracts shown by a web search; the pages were not opened.

**Not done here**

- All readings are shares of what is usual, and everything goes many times faster. No pressure, speed, limit or operating procedure. ILLUSTRATIVE (Class C).
- On a real machine a controller works the line back by itself and far quicker than a hand. Here the learner does it, to see what it is for; the exercise says so.
- One stage of compression. The second machine stands beside it and takes no part. Seals, their gas and everything that comes before gas is let in are left out.

![The compressor with its panel, the panel from near, the screens of the control room](modern-1h/1h7h-compressor.jpg)
![On a phone: the exercise, and by hand](modern-1h/1h7h-phone.jpg)

**Checked.** By programs with software graphics, not on a phone.

| Check | Result |
|---|---|
| `npm test` | 2463 passed in 75 files |
| `check_panels.cjs`, compressor | desktop Russian 27 (starting, stopping, after a stop, free practice), phone English 16 (free practice), worked with the hands only; all passed |
| `check_offshore.cjs` | compressor, platform on foot, places, search and tours 57 (desktop); walking, vessel, bridge, tours, games, export pumps 57 (phone); separator, muster, helideck, lifting 76 (phone); alarm and fire water 18 (phone); qualities *low* and *medium*; all passed |
| The rest of the simulator | training on land 72, exploring 46, both environments 33, start-up 21, ladders 47, doors 89, people 80, vehicles 12, helper 37; all passed |
| Add-on (the game) | 173 tests passed; in the browser on the changed deck, parts h, k, l, m, n: 134, all passed |
| Size | web build 51.27 → 53.04 MB, mostly the three models |

Not checked: a real phone (speed, memory, heat).

## 34. 1h.7i — wells, Christmas trees, manifold and the panel of the wells

**What was there.** Six trees in two rows, pipes to two headers and a cabinet, all as simple shapes with cards. The oil of every exercise at sea came from nowhere: the separator had a switch "well open", and that was all one could see of a well.

**What it is now.** The beginning of the way of the oil. The first well can be opened, set, measured and shut in. Oil from the panel holds its valves open against springs; whatever takes that oil away shuts the well. The learner opens a cold well from below, keeps ice out of the choke, brings the well to its usual flow, sends it to the test header without a break, shuts it in, and brings it back after the protection has acted.

| Part | What it does | What answers |
|---|---|---|
| Oil pump of the panel | pushes oil into thin lines; without it nothing opens and everything shuts | needle, lamp, sound |
| Valve in the well, master valve, wing valve | three on the way up, each with a spring; the last two show their position at the tree | rods with a mark, lamps, drawing |
| Choke | five positions, turned at the tree | wheel, mark on a scale, both needles, rings in the pipe, sound |
| Two gauges before and behind the choke | tell what narrows, wears or leaks | needles at the tree and on the panel |
| Cold | gas cools down behind the choke; hydrate narrows it until the tree is warm or the inhibitor runs | lamp, needle, lump in the drawing |
| Manifold | two valves for each well: to production and to the test header | yellow actuators turn, rings take the other way |
| Protection | switches for high and low pressure, loss of oil, red button; the wing valve shuts first; the valve in the well comes last, and only for the button or without oil | lamps, comment, valves one after the other |
| Control room | the box of the wells on the overview, two lines in the list of alarms | screens |

**Lessons.** *How a well is opened and held* (7 steps) · *Open a cold well*, *Send the well to the test separator*, *Shut the well in*, *After a stop by the protection* (guided) · free practice with eight things to find out · self-check: the gauges have changed for one of four reasons; name it and do what belongs to it.

**By hand.** Nine controls on the panel, the wheel of the choke at the tree. The operator who works at the panel has moved one step aside.

**Found and corrected on the way**

- Brown pipes looked like wood from near, on every deck. Two causes: dust was mixed separately for each long face of a pipe, and the picture of the paint was drawn out along it. In the generator, dust now changes along a pipe and not from side to side, and the picture runs along the pipe and round it. The production platform and the wellhead platform below the derrick are built anew with it, at the same size. Rig, vessel and land have no pipes with this paint.
- The helper did not know the "main header valve" and took the "test header valve" for a wish to be tested. Between parts whose names fit equally, the small words decide now ("before", "behind", "main"), and the full name of a part comes before the self-check.
- The line of each well ran straight through the main header to the one for tests, with both valves in a row. Now each well has two branches with a valve of its own: below to the main header, above over it to the test header.

**What was reused.** State machine, lessons, comments and assessment of 1e; hands and places of 1h.4 and 1h.7b; loader, close-ups and far shapes; frame of the drawings; rings in pipes; screens of the control room; valves, wheels, gauges and materials of the Blender generator. No new material and no new picture. One tree is stored once and stands there six times.

| Model | Triangles | Size |
|---|---|---|
| `well_tree` (new, stands there six times) | 16,664 | 670 kB |
| `well_manifold` (new) | 12,812 | 481 kB |
| `well_panel` (new) | 9,488 | 458 kB |
| platform with its small parts (simple shapes replaced by simple shapes) | | 4.47 MB of 4.5 |

**Sources**, for terms and principles only: statements O67 to O73 of `OFFSHORE-REFERENCE-AND-EVIDENCE-REGISTER.md`. They rest on extracts shown by a web search; the pages were not opened.

**Not done here**

- All readings are shares of the pressure of the closed well, and everything goes many times faster. No pressure, size, limit or operating procedure. ILLUSTRATIVE (Class C).
- One well works, five stand there open and give their share. Gas lift, pressure outside the tubing, sand detectors and testing the valves for leaks are left out.
- That the way to the test header opens before the main one shuts is general practice; no source was found for it.
- The exercises on well, separator, pumps and compressor stand beside each other: each has its own state, and the control room shows all of them.

![The first well with the manifold behind it, its choke, the panel](modern-1h/1h7i-wells.jpg)
![By hand on a phone: choke, panel, after the red button](modern-1h/1h7i-phone.jpg)

**Checked.** By programs with software graphics, not on a phone.

| What | Result |
|---|---|
| Unit tests | 2525 passed in 76 files |
| The exercise on the screen | desktop: all lessons, both languages, the protection, the self-check, the way out; no failure |
| By hand | phone in Russian: four lessons and free practice, 33 passed; desktop in English: free practice, 16 passed |
| Sea | desktop 61 (with the exercise), phone 57 + 91 + 32, qualities low and medium 4; all passed |
| Land and the whole | start 21, environments 33, exploring 46, exercises 72, ladders 47, doors 89, people 80, vehicles 12, helper 37; all passed |
| Add-on (the game) | 173 tests passed; in the browser on the changed deck, parts h, k, l, m, n: 134, all passed |
| Size | web build 53.04 → 54.72 MB, mostly the three models |

Not checked: a real phone (speed, memory, heat).
