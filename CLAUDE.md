# Upstream Engineering Simulator

Android-first, realistic 3D simulator for learning upstream oil and gas work. Original product, zero budget.
**Current scope:** modern land drilling rig · Driller role · drilling and mud circulation · first fault scenario `SCN-DRL-MUD-001` · Learn / Practice / Assess.
The Project Owner is not a programmer: decide routine matters yourself, keep reports short and plain, and ask only for real owner decisions.

## Where things are
| Path | Content |
|---|---|
| `ROADMAP.md` (on `develop`) | development queue, authorizations, merge rules |
| `00_GOVERNANCE/` … `06_CLAUDE_REPORTS/`, `99_ARCHIVE/` | governance registers and project documents |
| `prototype/src/` | `sim/` simulation · `scene/` Three.js · `learn/` learning data and logic · `ui/` DOM |
| `prototype/tools/blender/` → `prototype/public/assets3d/` | asset generator → generated GLB/JSON |
| `prototype/test/`, `prototype/docs/`, `prototype/android/` | Vitest tests, reports, Capacitor project |

**Which document wins:** owner's direct instruction → ADR and Document registers on `main` (architecture, document status) → `ROADMAP.md` (work order) → this file → reports. A file in the repository is not approved because it exists; check its status in the register.

**Stack** (prototype, not an approved final architecture): Vite, Three.js, Capacitor 6, Android Gradle, Blender Python, Vitest, GitHub Actions. Do not upgrade or replace it without a technical reason and owner approval.

## Git
- Start: `git fetch origin && git switch -c <branch> origin/develop`. PRs go to `develop`.
- Never commit to, push to or merge into `main`. Never force-push. Never modify, approve or merge PR #8.
- One ROADMAP item per run and per PR. Infrastructure and product changes go in separate PRs.
- Merge into `develop` only for work inside an authorized stage, with every check green. Otherwise leave the PR open.
- An open Issue labelled `pause-automation` stops all automated work.

## Commands (in `prototype/`)
`npm ci` · `npm test` · `npm run build` · one test file: `npx vitest run test/<file>`
Targeted tests while working, the full set once before a PR. Never weaken a test to get green.

## Engineering rules
- Everything is **ILLUSTRATIVE (Class C)** unless a cited source supports more. Label it.
- Never invent specifications, ratings, limits, dimensions, standards, thresholds or safety instructions.
- Simulation is deterministic and fixed-step. Rendering and UI only read its state.
- Stage 1b/1c are presentation layers: no validated training, no competence certification.
- Do not report frame rates from software WebGL or the emulator as device performance.
- Third-party assets: CC0 1.0 or equivalent, recorded in `prototype/assets/LICENSES.md`.

## Needs the owner's approval
Merging into `main` · ADRs and governance statuses · Stage 2 before Gate A (ADR-03, 06, 09, 13, 14, 15 Approved on `main`) · Stages 6–8 · any spending, paid service or subscription · deleting branches or approved files · repository settings, account permissions, scheduled tasks.

## Agents and Skills
Agents (`.claude/agents/`): `rig-3d-engineer`, `upstream-domain-reviewer`, `simulation-systems-engineer`, `learning-and-voice-designer`, `android-visual-qa`.
Skills (`.claude/skills/`): `ues-roadmap-execution` (start here for product work), `ues-3d-asset-pipeline`, `ues-learning-and-voice`, `ues-engineering-source-verification`, `ues-android-visual-qa`, `playwright-cli`.

- The main session leads. Do small edits and ordinary work yourself.
- Use one specialist when its knowledge matters, two at once only for independent work. No agents for extra reports, repeat reviews or trivial edits.
- Load a Skill when the task needs it. Keep logs and large files out of the main conversation.
- Agents and Skills load only if they exist on the branch where the session starts. If a Skill is reported as unknown, read `.claude/skills/<name>/SKILL.md` as a file and follow it.
- Browser checks use `playwright-cli`, not Playwright MCP.
- Before adding any plugin or tool: official source, licence, install scripts, maintenance, permissions, network and data use, token cost, no duplicate. Then ask the owner if it touches the account.

## Hooks
`.claude/hooks/session-resume.mjs` prints the project state at start. `branch-safety.mjs` blocks commits, pushes and merges to `main` and force-pushes, and asks before losing work or approved files. They need Node.js. If hooks do not run, follow the Git rules above by hand.
Test: `node --test .claude/hooks/tests/hooks.test.mjs`
