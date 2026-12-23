# 1e.3 and 1e.4 — Picture quality and close-up equipment

**Кратко (RU):** одиннадцать машин и узлов смоделированы заново с настоящими деталями: болты, фланцы, маховики, крышки, рукава, манометры. Они
появляются, когда подходишь ближе, и их части двигаются. На сильных компьютерах добавлено затенение в стыках. В настройках можно выбрать
качество: авто, низкое, среднее, высокое. Обзор площадки рисуется с той же нагрузкой, что и раньше. На настоящем телефоне не измерено.

Everything is **ILLUSTRATIVE (Class C)**: generic machines, right working principle, no claimed dimensions, no manufacturer design.

## What was built
| Part | Content | Files |
|---|---|---|
| Close-up models | mud pump, shale shaker, drawworks, top drive, crown block, BOP stack, cutaway BOP, BOP control unit, choke manifold, standpipe manifold, tank fittings. Own geometry, no third-party assets. Contact shading baked into vertex colours. Moving parts are separate, with pivot, axis and range in a JSON file | `tools/blender/build_equipment_a.py`, `build_equipment_b.py`, `equip_*.py`, `hero_mesh.py` → `public/assets3d/equipment/` |
| Levels of detail | the simple machine is replaced near the camera; how many at once and from which distance depends on the quality level | `src/scene/equipment.js` |
| Joined simple parts | all fixed parts of one material are one mesh; hiding a machine only rebuilds an index list. 77 meshes became 40 | `src/scene/farParts.js` |
| Contact shading on the screen | ground-truth ambient occlusion, level High with a graphics card only, loaded on demand | `src/scene/post.js` |
| Shadows | the shadow map follows the view: the closer the camera, the sharper the shadow | `src/scene/rig.js` |
| Ground | no visible repetition of the ground picture any more | `src/scene/terrain.js` |
| Quality setting | Auto, Low, Medium, High in Settings. Auto lowers resolution, close-ups and shadow rate step by step when the picture is not smooth, and starts one level lower next time if that was not enough | `src/core/quality.js` |

The blue markers in the mud lines are shown only where a lesson is about the way of the mud.

## Quality levels
| | High | Medium (phones) | Low | Minimal (no graphics card) |
|---|---|---|---|---|
| Resolution limit (device pixels per CSS pixel) | 2 | 1.5 | 1 | 1 |
| Shadow map | 4096 | 2048, every 3rd frame | 1024, every 4th | none |
| Close-ups at once / from | 6 / 36 m | 2 / 22 m | 1 / 13 m | only in a lesson |
| Weathering, second ground picture | yes | yes | ground only | no |
| Contact shading on the screen | yes | no | no | no |
| Surface pictures | 1024 px | 1024 px | 512 px (a quarter of the memory) | 1024 px |

## Measured (23 Dec 2026, software WebGL on a cloud machine)
| | Before (PR #39) | After |
|---|---|---|
| Overview, desktop, `medium`: calls / triangles | 194 / 338 712 | 195 / 338 808 |
| Shadow pass, each time it is drawn | 152 / 278 398 | 153 / 278 494 |
| In front of the mud pump, `medium`, two close-ups | – | 94 / 257 482, shadow 121 / 258 509 |
| Rig usable, phone size, `minimal` / `medium` | 1.4 s / 1.7 s | 1.2 s / 1.8 s |
| Everything loaded, `minimal` / `medium` | 10.8 s / 42.8 s | 11.2 s / 68.2 s (in the background, the site is in use meanwhile) |
| Download, `minimal` / `medium` | 16.0 MB | 16.3 MB / 23.5 MB |

Counts are valid for any device, times are not. **Frame rate, heat and memory on a real phone are not measured** (1b.6).

## Not done
- Compressed textures (KTX2): they need an encoder and a decoder of about 0.5 MB. Low uses smaller pictures instead. Worth it if a phone runs out
  of memory.
- Occlusion culling. Frustum culling is done by three.js per mesh.
- Known weak spots: the rope on the drum is thicker than the fast line; valve 1 at tank 1 ends in a blind flange; the sheave on the motor side of the
  pump does not turn; crew figures are still simple.

## Pictures
![before and after](realism-1e/before-after-1.jpg)
![before and after](realism-1e/before-after-2.jpg)
![level High](realism-1e/high-mid.jpg)
![level High, overview](realism-1e/high-over.jpg)
