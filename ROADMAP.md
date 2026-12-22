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
- [ ] 1b.3 Lighting and atmosphere: golden-hour HDRI variant, baked or screen-space ambient occlusion on the high tier, contact shadows, subtle bloom, haze, dust, steam and flare effects.
- [ ] 1b.4 Living scene: rotary table, travelling block, shaker, lamp flicker and crew figures (simple low-poly workers with PPE) with idle animations; all purely visual.
- [ ] 1b.5 Camera and UX: preset viewpoints (overview, drill floor, pumps, tanks), smooth transitions, touch-friendly controls.
- [ ] 1b.6 Owner device test: APK from CI, frame-time report from the owner's phone; accept or adjust the budget.

## Stage 1c — Interactive learning layer (presentation only; Gate A not required)

Owner authorization: 22 Dec 2026, «Одобряю добавить этап 1c (пункты 1c.1–1c.3) в ROADMAP» (Project Owner in
Claude chat). Order: **1b.2 first, then 1c.1–1c.3, then 1b.3 onwards.** Game-like, simulation-style learning;
ideas only from the owner's reference video, no copied graphics, names or text. On-screen texts in Russian,
marked illustrative (Class C) unless a cited source supports more; full RU/EN localization stays in Stage 6.
No operational competence assessment here (that is Stage 5).

- [x] 1c.1 Equipment hotspots: tap a marker on the rig to open a short card (what it is, what it is for). 17 markers, Class C texts; report in `prototype/docs/LEARN-1c.md` §1.
- [ ] 1c.2 «Путь раствора»: guided camera tour of the mud circulation (tank, pump, standpipe, drill string, bit, annulus, shaker, tank).
- [ ] 1c.3 Mini-game «Найди оборудование»: find-the-equipment tasks with points and stars.

## Stage 2 — Kernel foundation (needs Gate A: ADR-03, 06, 09, 13, 14, 15)

- [ ] Kernel state store, command gateway, fixed-step scheduler, event log, units dictionary.
- [ ] Port the circulation model onto the kernel; keep all existing tests green.

## Stage 3 — Land rig v1

- [ ] Full rig layout (substructure, drawworks, top drive, pipe rack, catwalk, mud system, power).
- [ ] Navigation: orbit + walk mode; LOD; phone performance budget.

## Stage 4 — Engineering models Class B (with cited sources)

- [ ] Pump displacement / efficiency model, pressure-loss model, pit volume balance.
- [ ] EDR-style driller display.

## Stage 5 — Driller workflow and first scenario

- [ ] Virtual crew (deterministic), SCN-DRL-MUD-001 reduced pump performance, Learn / Practice / Assess, scoring.

## Later (not yet authorized)

Stage 6 persistence, replay, RU/EN localization · Stage 7 release candidate and Google Play internal testing · Stage 8 offshore, well control, intervention.
