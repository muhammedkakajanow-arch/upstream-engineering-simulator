# Synchronization of OUTBREAK with the simulator

Starts **only** when the Project Owner gives this exact command:

```
SYNC OUTBREAK DLC WITH THE LATEST UPSTREAM PROJECT
```

No schedule, no background run, no scheduled task. Approved by the owner on 25 Dec 2026 as part of the OUTBREAK architecture.

## What is prepared
- `UPSTREAM.json`: the commit of the last check, the parts of the simulator the game uses, the version of the save format.
- `host.js`: the only file that imports the simulator. Normally the only place that has to change.
- `test/`: borders, contract with the simulator, rules, saves, texts. `npm run test:outbreak`.
- `tools/check_editions.mjs`, `tools/check_addons.cjs`: the normal build has nothing of the game, a failure of the game stays in the game. `vite.config.js` (`noAddons`) keeps the files of the game out of the normal build; it must survive every change of the build tool.

## Steps
1. Fetch the latest `develop` and note its commit.
2. Read `CLAUDE.md`, `ROADMAP.md` and the governance rules.
3. Compare the commit in `UPSTREAM.json` with the new one: scene, environments, renderer, walking, people, animation, sound, loading, models, languages, Android build.
4. Pick out what touches the list `uses` in `UPSTREAM.json`.
5. Sort it: compatible, renamed, changed format, new, removed.
6. Make a branch from the new `develop`. **Never overwrite files of the game with files of the simulator.**
7. Adapt `host.js` and the references to models.
8. Replace makeshift parts of the game by shared ones that have appeared in the simulator, where they fit.
9. Check that story, missions and saves are the same: checksums of `content/` and `locales/`, old saves still open. The game reads packed texts (`assets/words_*.bin`), made from `locales/` by `tools/words/pack.mjs`: compare `locales/`, never edit the packed files. **Never drop or change approved content silently.**
10. Run the tests of the game, all tests of the simulator and both builds.
11. Check that the simulator without the game works as before.
12. Update `UPSTREAM.json`, open a PR into `develop`, report.

## Stop and ask the owner when
- a place or shared system is gone without which the episode cannot be finished;
- approved story, characters or endings would have to change;
- old saves cannot be carried over without a loss;
- the simulator would have to change beyond the agreed connection points (list of add-ons, a world handed in, way in and out, and since D3.1 the `ride` of the walker in `src/nav/cameraDirector.js` for climbing, since D3.2 the entry `noAddons` in `vite.config.js`);
- the decision touches an ADR, Gate A or Stage 2.

Describe the options then and choose none of them.

## Report
From which commit to which, what changed, what was adapted, test results, size of both builds, measurements, remaining gaps, questions.
