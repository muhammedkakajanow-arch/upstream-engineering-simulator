# 1e.1 — Start-up: cause of the hanging start, new loading, measurements

**Кратко (RU):** приложение ждало все 40 файлов сразу. Если застревал хотя бы один, даже огнетушитель или небо, буровая не появлялась
никогда, и об этом не было ни слова. Теперь сначала загружается сама буровая, ею сразу можно пользоваться, остальное приходит в фоне.
Застрявшая загрузка прерывается и повторяется, ошибки видны, есть кнопки «Повторить» и «Продолжить без 3D».

## 1. What was wrong

Reproduced with a server that breaks single downloads on purpose, on commit `602442a`.

| Situation | Before | Now |
|---|---|---|
| One decoration (fire extinguisher) never answers | rig hidden **for ever**, state «loading», no message | rig usable at the normal time; the file is given up after three tries and reported |
| The sky picture never answers | the same endless wait | the same as above; plain sky and reflections are used |
| One model file never answers | the same endless wait | three tries of 12 s, then a message with the file name, «Try again» and «Continue without 3D» |
| A required file is missing or cut off | the start page looks normal, the 3D site is empty, no message | repaired by the automatic retry, or the message above |
| A program file is missing | blank page | message and «Reload», drawn without any script of the application |
| Slow line | start buttons lead into an empty world for more than a minute, no progress | loading screen with real progress, the rig after about a quarter of the download |
| The phone takes the graphics memory away while loading | state «ready», black or empty picture, endless | announced, restored automatically, after 9 s an offer to reload |
| No WebGL at all | empty background | explained; the driller panel works |

Causes in the code: one `Promise.all` over every file; `fetch` without a time limit; `compileAsync()` of three.js, which waits for
ever when a shader program never reports back; textures uploaded one per drawn frame; no handler for a lost WebGL context.

## 2. How it works now

- `index.html` draws the first screen without any script and says so if the application does not arrive.
- `src/boot.js` (17 kB) runs the loading screen and then fetches the application with three.js (884 kB).
- Order: rig → usable → site and equipment → surfaces and sky → small decorations (`src/core/loadPlan.js`). Before the rig can be used
  only 21 % of the bytes are needed.
- `src/core/fetchAsset.js`: at most four downloads at a time, each with a watchdog (12 s without data) and three tries.
- `src/core/loadTracker.js`: the percentage counts bytes that arrived and steps that ended. Nothing is estimated from time. File sizes
  come from `node tools/asset_sizes.mjs`; a test fails when they are out of date.
- Materials start with one-pixel stand-ins in the right tone, and the picture replaces them later, so shader programs are built once.
- Shader programs are built in the background where the driver can do that, with a limit of 15 s; elsewhere one material at a time.
- Everything is in the APK. No external address is contacted at start (tested).

## 3. Measurements

Headless Chromium with **software** graphics on a 2-core cloud machine. The numbers compare before and after on the same machine. They
are not device performance.

| | Usable before | Usable now | All details before | All details now |
|---|---|---|---|---|
| Phone size, tier minimal | 9.4 s | 1.4–1.7 s | 9.4 s | 11.7–12.9 s |
| Phone size, tier medium | 20.6 s | 2.2 s | 20.6 s | 34.7 s |
| Desktop size, tier high | 64.5 s | 7.2 s | 64.5 s | 78.6 s |
| Phone size, 1.5 Mbit/s and a 4× slower processor | 84.1 s | 24.3 s | 84.1 s | 96.8 s |

The last details now take longer on software graphics, because the scene is already being drawn while they arrive. Longest freeze at
start: 1.4–2.8 s before, 0.8–3.4 s now, but no longer before the first use. JavaScript itself needs less than 2 s; the rest is graphics
work, which a real graphics chip does far faster.

## 4. Checks

- `test/startup.test.js`: 11 tests (stalls, retries, limits, honest progress, plan complete, no external address).
- `tools/check_startup.cjs`: 20 browser checks with broken downloads, lost context, missing WebGL, missing program files.
- The Android smoke test now also requires: loading screen closed, no file missing, start buttons open.
- **Not verified:** a real phone. Please report the time until the start buttons open and whether the start ever stops again.

![loading screen, a missing file, a missing program part](startup-1e/screens.jpg)
