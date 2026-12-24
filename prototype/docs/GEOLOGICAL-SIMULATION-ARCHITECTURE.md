# 1f.3–1f.6 — Geological block, bit in the rock, samples: how it is built

**Кратко (RU):** под буровой теперь есть объёмный участок недр: двенадцать разных пород, складки, сброс, древняя размытая поверхность, ловушка
нефти и газа и изогнутая скважина. Можно коснуться породы, снять верхние пласты, сдвинуть разрез, бурить двумя видами долот, видеть смену
породы, керн, шлам и упрощённый каротаж. Место вымышленное. Прочность породы и настоящая скорость бурения не рассчитываются. Это
отдельный учебный прототип: ядро симулятора (этап 2) не начато и ждёт ваших решений Gate A.

Everything is **ILLUSTRATIVE (Class C)**. Sources and what they support: `GEOLOGY-REFERENCE-AND-EVIDENCE-REGISTER.md`.

## Limits set by governance
- Stage 2 (kernel) needs ADR-03, 06, 09, 13, 14 and 15 approved on `main`. They are not. Nothing here decides or prepares one of them.
- The geology does not feed the circulation model and takes nothing from it. The two meet only on the screen.
- It can be removed by deleting `src/geo/`, `src/scene/geology/`, `src/app/geology.js` and their calls.

## Four kinds of content, kept apart
| Kind | Where | What it is |
|---|---|---|
| Geological geometry | `src/geo/model.js` | formulas that say which rock is at any point; beds, folds, fault and erosion surface follow the rules of structural geology |
| Educational calculation | `src/geo/drill.js` | order of events while drilling: depth, touched rock, arrival of cuttings; relative numbers from 0 to 1 |
| Visual animation | `src/scene/geology/` | turning bit, chips, moving cones, light. Reads the two models and changes nothing in them |
| Validated engineering model | none | no rock strength, weight on bit, torque, wear, rate of penetration, pressure or reservoir simulation |

## The model of the block (`src/geo/model.js`)
A block of 3200 × 900 m and 2300 m depth, an invented place. One function, `unitIndexAt(x, y, d)`, answers which rock is at a point. Everything
else (block, bit view, samples, logs, texts with depths) asks this function or values made from it, so the views cannot contradict each other.

1. **Beds.** Eight old units with constant thickness on crystalline basement; three young, nearly flat units on top.
2. **Folds.** Beds are lifted by an arch (anticline) and lowered by a trough (syncline) that both fade towards the back of the block. Thickness
   stays the same in vertical direction (similar folding, a simplification).
3. **Normal fault.** A plane dipping 60° to the east; the block above it has slid down along the plane. A point there is moved back before the
   question "which bed" is asked, so every bed is offset by the same amount.
4. **Angular unconformity.** An erosion surface cuts folds and fault; the young beds lie on it.
5. **Trap.** Gas over oil over water in the reservoir sandstone, below anhydrite, with level contacts inside the closed arch.
6. **Well.** Vertical, then a bend of constant radius, then straight to the crest of the arch. `INTERVALS` lists the rocks along the hole.

## Drilling (`src/geo/drill.js`)
- Fixed step of 1/60 s; the same input gives the same result at any frame rate (tested).
- The bit has a height: at a boundary its lowest point is already in the new rock while its shoulder is still in the old one. The harder rock slows
  it as soon as it is touched.
- **The hole is not a prepared tunnel.** The rock surface is built around the shape of the chosen bit and moves with it. Its rock, dip and
  boundaries are computed from the block at the present depth. Without drilling the depth does not change.
- Each chip keeps the rock it was cut from. Cuttings reach the shaker later, so the panel still shows the old rock for a while (lag).
- A lifted bit uncovers the bottom: rings from fixed cutters, dents from teeth.

## Picture (`src/scene/geology/`)
| Part | Technique | Reason |
|---|---|---|
| Rocks | twelve pictures made by `tools/build_rocks.py`, each from its own process (cross-bedding, pebbles, laminae, stylolites, mud cracks, crystals …) with a relief map | rocks differ by structure, not only by colour |
| Block | one box; the fragment shader contains the formulas of the model | sharp boundaries at any zoom, no mesh per bed, cut and removed beds without new geometry |
| What stands on the block | a *place*: land with a small rig (`mini.js`) or sea with water and installations (`sea.js`), chosen by the environment (1g.7) | the rock below is the same in both |
| Bit | two models from `tools/blender/build_bits.py`; the cones turn | 29 and 40 thousand triangles, 5 materials |
| Chips, samples | instanced meshes | one draw call each |

The shader repeats the formulas of the JS model. `tools/check_geology.cjs` reads the drawn picture back and compares the rock at about 9000 points
with the model, for the untouched block, a moved cut and removed beds.

## Quality levels
| | High | Medium (phones) | Low | Minimal |
|---|---|---|---|---|
| Rock pictures | 512 px | 512 px | 256 px | 256 px |
| Relief of the rock | yes | yes | no | no |
| Moving chips / pieces in the dish | 170 / 320 | 120 / 240 | 80 / 160 | 40 / 100 |
| Grid of the uncovered surface | 160 × 40 | 112 × 28 | 80 × 20 | 64 × 16 |

The surface scene is not drawn while the geology is open.

## Loading
Code (41 kB) and four files (3.5 MB) are fetched when the geology is opened for the first time, not at the start (`ON_DEMAND` in
`src/core/loadPlan.js`). If that fails, a message with a button for another try appears. In the Android application the files are part of the APK.

## Simplified on purpose
- Rig, well, bit and grain are drawn far too large for the block, otherwise they could not be seen.
- One fold style, one fault, vertical thickness constant, no folds broken by many small faults.
- No casing, no caving of the wall, no mud pressure, no kick. Those belong to later stages.
- The two bits are generic; number and place of cutters and teeth are not taken from a product.

## Later, only after approval
A kernel (Stage 2) could take over depth, time and events. `drill.js` has no state outside its own object, so this is a change of the caller.
Whether geology becomes part of the kernel is a decision of the Project Owner and is not prepared here.

## Checks
| Check | What it shows |
|---|---|
| `test/geoModel.test.js`, `test/geoDrill.test.js`, `test/geology.test.js` | geometry of folds, fault, unconformity, trap and well; order of rocks; same result at any frame rate; lag; texts in both languages; quality levels |
| `tools/check_geology.cjs` | in a browser: the picture and the model name the same rock at about 9000 points; every panel, slider, button and exercise; return to the surface |
| `tools/check_languages.cjs` | every geology panel in English and Russian, phone and desktop size: no missing text, nothing cut off |

## Measured (24 Dec 2026, software WebGL on a cloud machine)
Counts are valid for every device. **Times are from a computer without graphics card and say nothing about a phone. No real phone was tested.**

| View, phone size, Medium | Draw calls | Triangles |
|---|---|---|
| Site at the surface, for comparison | 186 + 166 shadow | 299 683 + 279 606 |
| Block | 10 | 28 158 |
| Oil and gas trap | 16 | 32 286 |
| Bit in the rock, PDC | 14 | 42 424 |
| Samples | 8 | 8 810 |

| | Before (`7b8bef1`) | With geology |
|---|---|---|
| All model, picture and sound files | 23.8 MB | 27.3 MB |
| Web build, unpacked | 25.3 MB | 28.9 MB |
| Main program file | 964 kB | 995 kB, and 41 kB loaded on demand |
| Files fetched at the start | – | none added |
| Memory of the program (JavaScript), Medium | 51 MB | 92 MB after opening the geology |

First opening of the geology on the cloud machine: 2.6 s on Minimal, 10.7 s on Medium; changing from the block to the bit: 0.3 and 0.8 s.

## Pictures
Block, beds taken off, cut moved, rock selected (Medium):
![block](geology-1f/block.jpg)
Anticline, syncline (High), normal fault, unconformity, trap, well with logs (Medium):
![structures](geology-1f/structures.jpg)
PDC bit in shale, change to red mudstone, its marks, roller-cone bit, its marks, samples (High):
![bit](geology-1f/bit.jpg)
Conglomerate, limestone and granite as core and cuttings:
![samples](geology-1f/samples.jpg)
Phone size, Medium, Russian:
![phone](geology-1f/phone.jpg)
