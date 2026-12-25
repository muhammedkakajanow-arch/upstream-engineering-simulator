# OUTBREAK: Offshore Incident

An optional survival game inside the Upstream Engineering Simulator. Fiction: no training, no medical information, no safety
instruction. ROADMAP, section OUTBREAK. Off by default; the normal web build and the normal APK contain nothing of this folder.

| Command (in `prototype/`) | What it does |
|---|---|
| `npm run build:outbreak` | the edition «Simulator + OUTBREAK» in `dist-outbreak/` |
| `npm run test:outbreak` | tests of the game; `npm test` never runs them |
| `node tools/check_editions.mjs` | builds both editions and compares them |
| `node dlc/outbreak/tools/words/pack.mjs` | packs the texts in `locales/`; needed after every change there (a test says so) |
| `USE_DIST=dist-outbreak node tools/check_addons.cjs` | way in and out, failures on purpose, memory (browser; `PART=faults` / `PART=game`) |
| `NODE_PATH=$(npm root -g) node dlc/outbreak/tools/sound/measure.cjs [folder]` | loudness of every sound, voice and place; with a folder also as `.wav` files to listen to |
| `USE_DIST=dist-outbreak node dlc/outbreak/check_game.cjs [phone\|desktop]` | the game from the start page to the end (browser; `PART=a` to `n`, `L=en`) |

| Folder | Content |
|---|---|
| `index.js` | connects the parts; the simulator calls `open(host)` |
| `content/levels.js` | the ways to play: chapters of the campaign and Survival; which place each one needs, where its save is, what it hands on |
| `engine/` | the rules: state, conditions, doors, noise, the one in the corridor (`threat.js`), the others and what they do (`people.js`). Fixed steps, no chance: the same actions give the same course |
| `content/incident/` | one place with all that belongs to it (`index.js`); in it episode 1 as data: people, rooms, doors, things, talks, events, goals; `survival.js`: the same place as «Survival», with rules, people and a save of its own |
| `content/below/` | the second place and chapter 2, «Below the deck»: rooms, walkways, people, talks, events, sound; loaded only when it is played |
| `content/signal/` | chapter 3, «The last signal», in the place of chapter 1: mast, place of muster, people, talks, list, ends |
| `place/` | parts, surfaces and light of rooms as plain data: a level lists what stands where (`content/*/place.js`, `deck.js`), `tools/place/` computes its light |
| `world/` | the stage: the simulator's platform at night, the quarters, the rooms and things on deck (`deck.js`, `screens.js`), ladders and hatches, who stands where (`people.js`) |
| `sound/` | what is heard: what reaches the ear (`hear.js`), the sound of a moment (`scene.js`), voices without words (`voice.js`), single sounds (`recipes.js`); only `index.js` knows Web Audio. What a place sounds like is data of the episode (`content/*/sound.js`) |
| `people/`, `assets/` | the people: mesh, movement, poses, what they do in a moment; made by `tools/people/` (needs Python and the CC0 data of MakeHuman) |
| `ui/`, `locales/` | screens and input; every word in English and Russian |
| `test/` | a player without a screen that walks on the real walking grids and plays the episode to both ends |

A new chapter is a new folder in `content/` with its texts in `locales/*/` and a line in `content/levels.js`; the rules know nothing about one story, one illness or
one enemy. Notes and measurements: `docs/D2.md` (episode 1), `docs/D3.md` (its upgrade), `docs/D5.md` (campaign, chapter 2),
`docs/D6.md` (chapter 3 and a summary of the whole expansion).

Borders (kept by `test/boundaries.test.js`): only `host.js` imports the simulator; `engine/` knows neither the picture nor the page;
`place/` can be used without a screen, `sound/` (except `index.js`) without a loudspeaker; saves go through the store given by the simulator. Synchronization with a newer simulator: `docs/SYNC.md`, only on the owner's command.
