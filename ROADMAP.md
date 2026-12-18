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
- [ ] Screenshots desktop + phone, APK from CI, owner device test request. (Screenshots + APK done in the 0.4 PR; waiting for the owner's phone result: ≥ 30 FPS overview.)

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
