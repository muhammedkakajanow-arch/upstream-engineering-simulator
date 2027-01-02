# Well service base of the onshore field — Stage 1l

Owner authorization: 2 Jan 2027, «MASTER STAGE 1L — COMPLETE ONSHORE WELL INTERVENTION SITE MODERNIZATION» (Project Owner in Claude chat).

**Base:** the Draft PR targets the branch of PR #110 (`claude/field-operations-1j-fp`, head `6c97057`). PR #108, #109 and #110 were open and unmerged, and the CI of PR #110 had passed. Nothing is merged. PR #8, #105 to #110 and `main` were not changed.
Everything below is **ILLUSTRATIVE (Class C)**: a believable layout and believable equipment. It is not a site plan, design rule, safety distance, tank capacity, pump rate, pressure rating or other data of any real site or product. No manufacturer document was available, and no brand or model number is used. Signs give no speed limit or rule figure.

## 1. What was added

**One fenced base.** The 1j service pad and the 1k crane yard were two separate gravel patches beside the production road. They now stand inside one fenced service base (x −178…−117.8, z 45…116), between the production pad and the field road. Nothing that worked before was moved.

| Area | What is there |
|---|---|
| Entrance (east fence) | Wide gate for heavy trucks (the coiled tubing spread), main gate with a sliding leaf, a gatehouse and a boom barrier, people's gate with a fenced walkway, site board, emergency access sign |
| Roads | Concrete inner road from the main gate to a west road along the fluids, workshop and car park. Kerbs, a drainage channel with grates, a covered cable trench, a zebra crossing, lane markings and road lighting |
| Fluid area | Bunded concrete slab: storage tanks with caged ladders, a mixing tank with a hopper, transfer pumps, filters, a manifold with valves and sampling points, a transfer line towards the jobs, drains. Spill kit, fire point, no-smoking sign |
| Support and personnel | Site office, first aid and PPE container, covered shelter, generator with a distribution board and cable tray, air compressor, eyewash and safety shower, fire points, windsock, assembly point |
| Tubing racks | Pipe racks with tubing joints and tool baskets beside the west road |
| Workshop | Open steel shed on base plates with a workbench, racks and cable drums |
| Car park | Two parked field pickups (clones of the 1k pickup) |
| Waste area | Segregated skips, drum store under a roof, oil tank, labelled bins |
| Lifting zone | The 1k crane yard, marked out in red and white, with the crane, its loads and timber mats |
| At the wells | Steel rig mats under the workover rig at the ESP well and under the coiled tubing trailer at the jet pump well |

**The three jobs keep their own pressure control.** The slickline lubricator, stuffing box and BOP, the coiled tubing stripper and BOP stack, and the workover well-control stack are those of 1j and 1k. Each is different, and only one job stands on a well at a time.

**Signs** are in English and Russian and are redrawn when the language changes. There are 13 of them: base, emergency access, slow for pedestrians, PPE, assembly point, first aid, fluid area, no smoking, lifting zone, tubing storage, waste, workshop and generator. Each stands where it does its job.

**Walking and the pickup now meet the scenery off the rig pad.** This fixes the 1k limit. A new collision map (`src/nav/fieldGround.js`) is drawn from the real triangles of the models between 0.3 m and 1.95 m above the ground, in 0.2 m cells, over the production pad, the pads at the wells and the base.
- Fences, walls, tanks, containers, cabins, machines and their trucks block.
- Kerbs, slabs, mats, paint and roofs do not.
- The closed inside of an outline counts as solid.
- The job units are drawn again when a job moves to another well.
- A walker or a pickup set down inside something can walk or drive out.
- The pickup uses the same map, so it enters the base by the gates.

**Models:** a new generator, `tools/blender/build_service_site.py` (ss_civil, ss_fluids, ss_support, ss_yard), reuses the kits of 1j and 1k. It writes three tiers:

| Tier | Where | Triangles |
|---|---|---|
| MASTER | `assets/master/servicesite`, not shipped | about 202 000 |
| HIGH | the app | about 118 000 |
| MOBILE | the app | about 72 000 |

The layout numbers are in one file, `src/scene/serviceSiteLayout.js`, and a test checks that the models match them.

Not built, as asked: no plant, no offshore, no new engine, and no second set of machines.

## 2. What was checked

Automated:
- Full test suite: 2658 tests in 81 files, all passed. The web build succeeds.
- New tests in `test/serviceSite.test.js`:
  - the models carry the same plan as the world, and MASTER is kept out of the app;
  - the areas do not overlap;
  - every sign has its words in both languages and carries no number;
  - the collision map from the real fence model: the fence closes the base, the gates and the inner road are open, a walker is stopped by the fence and walks in at the gate, and one set down on the fence line walks out;
  - a wall blocks while a slab and a roof don't, and a moved unit moves its block;
  - a pickup of the 1k size, wheelbase and steering drives from outside the main gate along the inner road, round the corner onto the west road and into the car park without touching anything of the real models, the parked pickups included. This test found a road light standing on the west road; it now stands beside it.

In the browser (Chromium with software graphics in this container, about 4 frames a second; not a phone):

| Check | Result |
|---|---|
| The base loads with the rest of the field | loaded, no page errors |
| Walk west into the fence between the gates | stopped at the fence |
| Walk in at the people's gate | walked through onto the walkway |
| Walk into the fluid area wall | stopped at the wall |
| Walk into the production pad fence from the north | stopped at the fence |
| Drive the pickup into the fence | stopped at the fence |
| Drive the pickup from outside the main gate to the car park (recorded) | drove in at the gate, along the inner road, round onto the west road and into the car park; got out there |
| The five machines (pickup, crane, slickline, coiled tubing, workover rig) | their controls are unchanged; their tests pass |

**Nothing was tried on a real phone.**

## 3. Screenshots

In `docs/service-site-1l/` (19 pictures, numbered): the whole base, the entrance, the wellhead with slickline and with coiled tubing pressure control, slickline at the ESP well, the rig mats under the coiled tubing trailer and the workover rig, the lifting zone, the fluid area, support and safety, the car park and waste area, walking in at the people's gate, walking stopped by the fence and by the fluid area wall, the pickup at the main gate, in the car park, getting out, and stopped by the fence.

`demo.webm` (2 min 22 s, sped up): the base from above, the entrance, walking in at the people's gate, then driving the pickup from the main gate to the car park and getting out.

## 4. Limits

- The collision map is built when the field loads: 0.11 to 0.16 s in this container (about 117 000 triangles into 45 000 cells). On a phone it is not measured.
- Stairs and platforms on the fluid area and the tanks are scenery: one cannot climb them.
- The parked pickups cannot be driven. Only the 1k pickup drives.
- At 4 frames a second my test driver steers late, so the recorded drive runs wide on the corners. It still kept to the roads and touched nothing. A careful driver is checked by the automated test above.
- The preview link (a claude.ai page) and the browser checks use this container's software graphics. Speed on a phone is not known.
