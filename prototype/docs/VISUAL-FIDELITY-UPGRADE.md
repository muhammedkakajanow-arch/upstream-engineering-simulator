# 1f.2 — Visual fidelity upgrade: materials, light, drill floor, people

**Кратко (RU):** буровая площадка стала похожа на рабочую: гидравлический ключ, машинные ключи, клинья, лебёдка, жёлтые коврики. Ночью светят
сами прожекторы: видны лучи, блики на металле и тёмные места между ними. Ржавчина и грязь теперь с чёткими краями и у стыков. Люди рядом с
камерой имеют складки, привязь, перчатки и сгибают локти и колени. Нагрузка на обзоре площадки не выросла. На настоящем телефоне не измерено.

Everything is **ILLUSTRATIVE (Class C)**: generic tools, no manufacturer's design, no claimed dimensions. The requirements V1–V9 come from
`REFERENCE-VIDEO-VISUAL-ANALYSIS.md`.

## Audit before the work (commit `299da76`)
| Finding | Cause | What was done |
|---|---|---|
| The site looks flat at night | one soft light for the whole pad; metal had no reflection of the lamps | the lamps nearest to the viewer are computed one by one, with glint; the rest stays dark |
| The deck looks like a toy | tread pattern about three times too large and dry | finer pattern, ground-in dirt, wet patches that mirror the lamps |
| Rust looks like brown clouds | one soft noise | four scales of noise with a hard edge, rust halo, chipped paint, dirt from below, streaks, dust on top |
| The drill floor is empty | only rotary, drawworks and pipe | new model `drill_floor` with ten kinds of tools |
| People look like mannequins | simple tubes, stiff limbs | second, detailed figure for people near the camera |
| Hills are lighter than the sky at night | haze colour too bright | darker night haze |

## What was built
| Part | Content | Files |
|---|---|---|
| Drill floor | iron roughneck, two manual tongs on lines, slips, air winch, anti-slip mats, bucket with brush, rack with subs and safety valve, elevator, wash-down hose, shoes of the mast legs. 32 240 triangles, 8 materials, 1.1 MB. Tools have collision boxes and are part of the walking grid | `tools/blender/build_equipment_c.py`, `src/scene/props.js`, `tools/build_nav.mjs` |
| People | body from a signed-distance field: folds, harness, belt, helmet with muffs, glasses, gloves with fingers, boots. 14 680 triangles, 0.3 MB, drawn as one instanced mesh; elbows and knees bend in the shader, also in the shadow. Replaced in 1h.5a by people with a skeleton (`MODERNIZATION-1h.md`, section 6) | `src/scene/crew.js` |
| Weathering | see the audit | `src/scene/weathering.js` |
| Lamps | nearest floodlights as real light with a physically based highlight; light cones in dusty air | `src/scene/worldFx.js`, `src/scene/effects.js` |
| Light of the day | lower sun, clearer distance, darker night | `src/scene/timeOfDay.js` |
| Ground | crust, sand, oil stains, wheel-worn areas | `src/scene/terrain.js` |

The iron roughneck, tongs and slips do not move and are not explained in lessons yet: they are scenery with the right working parts.

## Quality levels
| | High | Medium (phones) | Low | Minimal (no graphics card) |
|---|---|---|---|---|
| Lamps computed one by one | 6 | 4 | 2 | 0 |
| Light cones | yes | yes | no | no |
| Detailed people at once | 4 | 2 | 1 | 0 (file not loaded) |
| New weathering | yes | yes | ground only | no |

## Requirements and results
| # | Requirement | Result |
|---|---|---|
| V1 | individual lamps 6 / 4 / 2 | done |
| V2 | light cones on High and Medium | done |
| V3 | finer tread plate, wet patches | done |
| V4 | hard-edged rust, chips, dirt, dust | done |
| V5 | at least eight kinds of tools on the floor | ten |
| V6 | shaped people, at most 16 000 triangles | 14 680 |
| V7 | overview at most 5 % heavier | same number of draw calls and triangles |
| V8 | download on Medium less than 10 % larger | +6.6 % |
| V9 | nothing new on Minimal | no lamps, cones or people; the drill-floor model is fetched only when a lesson needs it |

## Measured (24 Dec 2026, software WebGL on a cloud machine)
Draw calls / triangles, shadow pass after the plus sign. Same camera, same page size.

| View | Before | After |
|---|---|---|
| Overview, High | 209 / 365 408 + 166 / 279 606 | 209 / 365 408 + 166 / 279 606 |
| Overview, phone size, Medium | 189 / 301 671 + 166 / 279 606 | 190 / 301 683 + 166 / 279 606 |
| Drill floor, phone size, Medium | 113 / 281 260 + 141 / 260 208 | 126 / 342 870 + 158 / 333 048 |
| Mud pumps, phone size, Medium | 93 / 253 510 + 137 / 269 759 | 100 / 284 856 + 151 / 331 373 |
| All model, picture and sound files | 22.3 MB | 23.8 MB |
| Program code (main file, unpacked) | 954 kB | 964 kB |

On the drill floor a phone now draws about a fifth more triangles; Auto lowers the load when that is too much. **Frame rate, heat and memory on a
real phone are not measured** (1b.6). The frame rates of the cloud machine say nothing about phones and are not given here.

## Still weaker than the reference
- Distant pipework is less dense; trucks, camp and crane are still simple models.
- No screen-space reflections: only the lamps and the sky are mirrored in the wet patches.
- Faces are hidden by glasses and muffs, hands do not grip tools.
- The reference runs on Windows computers. This application has to run on a phone in a browser engine and will not reach the same density.

## Pictures (level High, same camera; before = commit `299da76`)
![night, before and after](visual-1f/night.jpg)
![day, before and after](visual-1f/day.jpg)
![pumps, yard, tanks, before and after](visual-1f/site.jpg)
![drill floor close up](visual-1f/drill-floor.jpg)
Phone size, level Medium, before and after:
![phone](visual-1f/phone.jpg)
