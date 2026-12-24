# 1f.1 — Reference video and pictures: what makes them convincing

**Кратко (RU):** разобран ролик (20 секунд, реклама чужого симулятора нефтепереработки) и два снимка буровой ночью. Они убеждают не
«красивыми эффектами», а человеком в кадре, грязным мокрым металлом, светом от прожекторов, плотностью труб и подписями на оборудовании.
Из этого составлен список измеримых требований. Чужие модели, картинки и тексты не используются.

The material was supplied by the Project Owner on 24 Dec 2026 as a **visual benchmark only**. No model, texture, text, sound or logo of it is
used, and the files are not stored in this repository.

## What was inspected
| Item | Data | Inspected |
|---|---|---|
| Video | 720 × 1282 (portrait), 30 frames/s, 20.4 s, a public advertisement of another developer's refinery simulator for Windows PCs | every half second as contact sheets, six frames at full size. **The sound track was not analysed** |
| Picture 1 | drill floor at night, close view | completely |
| Picture 2 | land rig at night from the air | completely |

The video shows a **refinery**, not a rig: it is a benchmark for look, density and interaction, not for equipment. It says nothing about frame
rate, settings or the computer used; some of it may be edited. It contains **no geology**; that part of the assignment rests on published sources.

## Scene by scene
| Time, s | Picture | What makes it work |
|---|---|---|
| 0–2.4 | low camera behind a worker (helmet, dark coverall, reflective harness), looking up a column in a steel frame with platforms | a person gives the scale; the camera is low, the plant towers above it |
| 2.4–4.9 | the worker runs past barriers, gas warning signs, lamps, a windsock, fences, pipe racks | small things every few metres; slabs with joints, sand and stains instead of one ground colour |
| 5.0–6.9 | stack, heater, tagged column, rusty overhead pipes, caged ladder | rust sits at joints and edges, not everywhere |
| 7.0–7.8 | process screen with pipes and values | the plant and its scheme are two views of one thing |
| 8.0–8.9 | control room, then a walk through a process unit | change between inside and outside |
| 9.0–9.9 | centrifugal pump: painted casing, dark motor, orange coupling guard, floor marking; floating name, tag plate, "inspect" prompt, compass with distance | an object is found, named and opened without leaving the 3D view |
| 9.9–10.4 | tagged block valve, ring marker on the ground | the target is marked where it stands |
| 10.4–12.4 | control room with an operator and large screens | a second person makes the room inhabited |
| 12.4–16.4 | wide view of the plant in rain | grey, low-contrast light; distance fades; many layers of pipework |
| 16.4–20.4 | darkened picture with the product name | – |

Cuts at about 2.4, 6.9, 7.8, 8.5, 9.2, 9.9, 10.4, 11.1, 12.4 and 16.4 s. The camera follows about 2–3 m behind the person (estimated from the picture).

**Pictures.** 1: red iron roughneck with a gauge panel, yellow anti-slip mat with scuffs, wet and dirty tread plate, manifold on the cabin wall, rusty mast
foot with bolts, pipe stands, yellow winch; light comes from a few lamps and leaves the rest dark. 2: light towers with visible cones, bright pools on
the ground, warm windows, almost black surroundings.

## Comparison with the simulator before this stage (commit `299da76`)
| Property | Reference | Simulator before | Judgement |
|---|---|---|---|
| Night light | a few strong lamps, cones, dark gaps | even, flat light; metal does not react to the lamps | clearly weaker |
| Steel deck | fine tread pattern, wet and dirty, bare on edges | pattern about three times too large, dry, one tone | clearly weaker |
| Rust and dirt | hard-edged, at joints, under leaks | soft clouds | clearly weaker |
| Drill floor | full of tools | rotary, drawworks and pipe only | clearly weaker |
| People | shaped body, folds, harness, gloves | smooth mannequin with stiff limbs | clearly weaker |
| Machines close up | detailed | eleven detailed machines (1e.4) | comparable |
| Pipe density in the distance | very high | medium | weaker, accepted for phones |
| Name plates, inspection, distance | yes | yes (search, cards, markers, 1c–1e) | comparable |
| Weather | rain | dry desert, day, sunset, night | different by choice |
| Indoor scenes | detailed control room | driller's cabin only | weaker, not in this stage |

## Measurable requirements taken from it
| # | Requirement | Check |
|---|---|---|
| V1 | the nearest lamps light and glint on metal individually at night: High 6, Medium 4, Low 2 | tier table, `test/realism.test.js`, night pictures |
| V2 | light cones at the floodlights, High and Medium | pictures |
| V3 | tread-plate pattern three times finer, wet patches near the well | pictures from the same camera |
| V4 | rust with hard edges and a halo, chips, dirt rising from the ground, dust on upward faces, in the grain of all painted steel | pictures, `test/weathering.test.js` |
| V5 | at least eight kinds of tools on the drill floor, all standing where nobody walks through them | model test, navigation grid |
| V6 | the people beside the camera have shaped bodies with bending elbows and knees; at most 16 000 triangles each | `test/realism.test.js` |
| V7 | overview: no more than 5 % more draw calls or triangles than before | measurement |
| V8 | download on Medium grows by less than 10 % | measurement |
| V9 | software WebGL (Minimal) gets no new load | tier table |

Results: `VISUAL-FIDELITY-UPGRADE.md`.
