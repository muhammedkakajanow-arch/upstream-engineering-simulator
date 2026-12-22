---
name: ues-roadmap-execution
description: How to run one development item of the Upstream Engineering Simulator from ROADMAP.md to a merged PR. Use when starting or resuming product work, choosing the next item, preparing a PR or deciding whether a PR may be merged.
---
# Execute one ROADMAP item

`ROADMAP.md` on `develop` controls the sequence. If this Skill and the ROADMAP differ, follow the ROADMAP.

## 1. Recover the state
```bash
git fetch origin --prune
git show origin/develop:ROADMAP.md
git log --oneline -8 origin/develop
gh api "repos/muhammedkakajanow-arch/upstream-engineering-simulator/pulls?state=open&per_page=50" --jq '.[]|[.number,.draft,.base.ref,.head.ref,.title]|@tsv'
gh api "repos/muhammedkakajanow-arch/upstream-engineering-simulator/issues?state=open&labels=pause-automation" --jq length
```
- An open Issue labelled `pause-automation` means: report that automation is paused and stop.
- An open PR into `develop` for the current item comes first. Finish it instead of starting new work.
- In cloud sessions only `gh api` (REST) works. `gh pr` and `gh issue` are refused.

## 2. Choose the item
- Take the first unchecked item **in the order the ROADMAP states**. A stage can set an order that differs from the file order, such as "1c.1–1c.3, then 1b.3 onwards".
- `[x]` items are finished. Do not redo them. Check `git log` and `prototype/docs/` if unsure.
- Skip items that wait only for the owner, such as a device test.
- Stage 2 needs Gate A: ADR-03, 06, 09, 13, 14 and 15 recorded as Approved in the ADR register **on `main`**. Drafts, comments and PR #8 are not approval.
- Stages 6–8 are not authorized.
- Too large for one run? Split it into sub-items in the ROADMAP and do the first.

## 3. Build it
```bash
git switch -c feat/<stage-item>-<topic> origin/develop
```
One item per branch. Keep infrastructure changes and product changes in separate PRs. Use at most one specialist agent for ordinary work, and none for small edits.

## 4. Verify
Run targeted tests while you work (`npx vitest run test/<file>`). Before the PR, run once in `prototype/`:
```bash
npm ci && npm test && npm run build
```
For visible changes add a browser check (`ues-android-visual-qa`). For scene changes add measured numbers (`ues-3d-asset-pipeline`).

## 5. Open the PR
- In the same PR: tick the item in `ROADMAP.md` and update its report in `prototype/docs/`.
- `git push -u origin <branch>`, then:
```bash
gh api repos/muhammedkakajanow-arch/upstream-engineering-simulator/pulls -f base=develop -f head=<branch> -f title="…" -F body=@<file>
```
- Body: purpose, ROADMAP item, files, checks actually run with results, limitations, open owner decisions. Start with a short Russian summary.

## 6. CI and merge
The product workflow runs only when `prototype/**` or its workflow file changes. No run is not the same as a green run.
```bash
gh api "repos/muhammedkakajanow-arch/upstream-engineering-simulator/commits/<sha>/check-runs" --jq '.check_runs[]|[.name,.status,.conclusion]|@tsv'
```
Merge into `develop` only when all of these are true:
- the item belongs to an authorized stage (ROADMAP R2);
- every check on the PR head finished green;
- the PR base is `develop`.

Otherwise leave the PR open and name the decision needed. If CI is red, find the cause and fix it on the same branch. Never weaken a test. Never merge into `main`, and never touch PR #8.

## 7. Owner decisions and report
- A decision only the owner can make: open an Issue `OWNER DECISION — <topic>` with options, recommendation and what continues meanwhile. Check first that it does not exist.
- Finish with a short PR comment: what changed, test and build results, CI link, APK artifact link, screenshots, limitations.
