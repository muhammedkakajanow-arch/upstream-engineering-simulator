# Reference analysis and feature gap (Stage 1d)

**Кратко (RU):** разобрано присланное видео (41 с). Это карта промысла с четырьмя площадками, экскурсией «По порядку»,
карточками, днём и ночью и живым окружением. Из него взяты идеи подачи, но не графика, тексты или названия. APK
DrillScope3D разобрать нельзя: он лежит в другом репозитории, к которому у этой сессии нет доступа.

Status: done for the video; **blocked** for DrillScope3D. Purpose: product and UX reference only. Nothing was copied from
the video: no assets, texts, layout, names or code.

## 1. Material and method

| Source | State | Method |
|---|---|---|
| Owner's screen recording of an Instagram reel (`1000523361.mp4`, 41.1 s, 1080 × 1920, 30 fps, sound) | analysed | one frame per second, six frames at full size, read by eye. The sound track was not analysed. The file is not stored in the repository |
| DrillScope3D (`DrillScope3D-test.apk`, 63 MB) | **not accessed** | it is a release asset of `android-app-reference-analysis`; this session may use only this repository and has no tool to attach another one. No statement about it is made anywhere in this work |

The reel films a laptop, so small text, exact colours and frame rate cannot be judged from it.

## 2. What the video shows

| Time | Visible |
|---|---|
| 0:00–0:01 | close view of a rig: drill floor with cabin, stairs, red BOP under the floor, solids-control building with its roof cut open, workers in orange, cuttings bins. Dots with dark labels. Bottom bar: −, +, «Вся карта», yellow «По порядку →» |
| 0:01–0:04 | zooming out and panning: pipe racks, power plant with smoke, tanks, pumps, camp wagons, trucks, perimeter bank, road, snow and forest |
| 0:05–0:07 | whole map: four sites joined by a road, one label per site (drilling, fracturing, workover, production) |
| 0:07–0:10 | change to night: dark blue surroundings, warm-lit sites, red obstruction lights |
| 0:11–0:15 | following a pickup with headlights along the road; a drone-like object hovers above the snow |
| 0:16–0:20 | back to the rig at night; labels appear with zoom |
| 0:21–0:25 | card of the bit: title, a line that it is deep underground, what it is, why, who works with it, an embedded vertical video, «Глубже», progress «6 из 14». Top buttons: sound, day, search |
| 0:25–0:30 | the video plays inside the card; the view stays movable |
| 0:31–0:36 | free panning to the fracturing site and along the road |
| 0:37–0:41 | end card of the reel over the map |

### Established and not established

| Topic | Established from the video | Not established |
|---|---|---|
| Camera | pan and zoom at one constant oblique angle | rotation, first or third person (never shown) |
| Rendering | very detailed, soft shadows, two lighting states | whether it is live 3D or pre-rendered images: a constant angle and identical shading fit both |
| Interaction | dots and labels, card, guided order, search button, day/night, sound button | what search and sound do, any exercises, scoring or simulation |
| Life | smoke, driving vehicles, blinking lights, workers as static-looking figures | animated work of the crew |
| Engineering | a rotation read-out inside the embedded video | any model behind the scene |

### Why it feels alive
Density of believable objects in a sensible layout, people for scale, smoke, vehicles, light at night, labels that appear with
zoom, and one obvious next step («По порядку»).

## 3. Gap before this work and result

| Quality | Before (develop `244ed87`) | Reference | Now |
|---|---|---|---|
| Setting | one rig on an empty plain | sites in a landscape | full site: camp, workshop, stores, crane, vehicles, water pit, choke manifold, gas separator, flare line; desert, hills, roads, power line |
| Camera | orbit only | pan and zoom | orbit, pan, zoom, flights to each item, **walking in first and third person with stairs and collisions**, mini-map |
| Selection | 17 dots | dots | 38 items by dot **or by tapping the 3D model**, highlight on the real shape, people |
| Card | what / what for | what / why / who / deeper / video | what / what for / who / parts / connections, live read-outs and pump switch of the illustrative model; no video |
| Guided order | none | yes | two tours (13 and 14 stops), one goes underground along the mud path, ordering exercise |
| Practice, self-check | driller panel | not shown | find-the-equipment game, 28-question bank |
| Day / night | day | day, night | day, sunset, night |
| Life | none | smoke, traffic, lights | smoke, dust, two driving vehicles, 15 people with work poses, rotary table, shaker, lamps, beacons, windsock |
| Search, voice, sound | none | search and sound buttons | search with an offline helper, reading aloud, spoken questions, synthesised site sound |
| Simulation | illustrative circulation model | none shown | the same model, now visible in the scene and the cards |

Where the reference is still ahead: finer detail of single objects, several sites on one map, video inside cards.

## 4. Consequences for the product
1. One coherent rig site first; more sites (completion, workover, production) are later stages and need the owner's decision.
2. Real-time 3D stays: walking, rotation and simulation-driven parts are not possible with pre-rendered images.
3. Everything here is presentation. The simulation kernel, engineering models and the fault scenario stay behind Gate A.
