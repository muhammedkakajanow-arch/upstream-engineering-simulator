// End-to-end check of the explorable site in a real browser (ROADMAP 1b.5, 1c.2, 1c.3, 1d).
// Not part of the app or CI. Needs Playwright with Chromium available to Node. Usage:
//     npm run build && npx vite preview --port 4173 &
//     node tools/check_explore.cjs http://localhost:4173/ [phone|desktop]
// It drives the real buttons, reads the state through ?debug and exits with 1 on a failure.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4173/';
const phone = process.argv[3] === 'phone';

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: phone ? { width: 412, height: 915 } : { width: 1100, height: 700 }, reducedMotion: 'reduce', hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  let failed = 0;
  const ok = (name, cond, info = '') => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };
  const ev = (f, a) => p.evaluate(f, a);
  const click = (s) => ev((q) => { const e = document.querySelector(q); if (!e) throw new Error('no element ' + q); e.click(); }, s);
  const button = (text) => ev((t) => { const b = [...document.querySelectorAll('button')].find((x) => x.getClientRects().length && x.textContent.trim().startsWith(t)); if (!b) throw new Error('no button ' + t); if (b.disabled) throw new Error('disabled ' + t); b.click(); }, text);
  const until = async (f, ms = 15000, arg = null) => { try { await p.waitForFunction(f, arg, { timeout: ms }); return true; } catch (e) { return false; } };
  const st = () => ev(() => { const { explore: x, scene: s, hotspots: h } = window.__USE_APP; return { view: x.state.view, open: h.open, tour: x.state.tour && x.state.tour.index, under: s.underground, walk: s.director.mode === 'walk', time: s.time, step: document.body.dataset.step, title: (document.querySelector('#sheet:not([hidden]) h2') || {}).textContent, hud: document.querySelector('#taskHud').hidden ? null : document.querySelector('#taskHud').textContent }; });

  await p.goto(base + '?debug&quality=low');
  ok('assets load', await until(() => window.__USE_DIAG && window.__USE_DIAG.assets === 'ready' && window.__USE_DIAG.sky === 'ready', 240000), await ev(() => window.__USE_DIAG.assets));
  await click('#exploreModeBtn');
  let s = await st();
  ok('enter the site', s.step === 'explore', s);

  await click('#hs-mud-pump-1');
  s = await st();
  ok('marker opens a card', s.view === 'item' && s.open === 'hs-mud-pump-1', s);
  ok('pumps are running and the card shows it', await until(() => Number(document.querySelector('.live b').textContent) > 40), await ev(() => document.querySelector('.live').textContent));
  await button('Остановить насосы');
  ok('the pump button stops the model', await until(() => Number(document.querySelector('.live b').textContent) === 0, 30000), await ev(() => document.querySelector('.live').textContent));
  await button('Запустить насосы');
  await click('.links .link');
  s = await st();
  ok('a connection leads to the next equipment', s.view === 'item' && s.open !== 'hs-mud-pump-1', s);
  await click('#sheetClose');
  ok('the card closes', (await st()).view === null);

  // the pump cut open
  await click('#hs-mud-pump-1');
  await button('В разрезе');
  ok('the pump section opens', await until(() => window.__USE_APP.scene.stage === 'pump' && window.__USE_APP.scene.pumpRun.pose !== null, 6000));
  await button('Износ клапана');
  ok('the worn valve is shown and explained', await ev(() => window.__USE_APP.scene.pumpRun.worn && /подаёт меньше/.test(document.querySelector('#sheetBody .note').textContent)));
  await click('[data-part=piston]');
  ok('a part can be marked', (await ev(() => document.querySelector('.link[aria-pressed=true]').dataset.part)) === 'piston');
  await button('К буровой');
  ok('back from the section to the site', await until(() => window.__USE_APP.scene.stage === 'surface', 4000) && (await st()).view === null);

  // tap on the 3D model itself, in the middle of the framed pump
  await ev(() => window.__USE_APP.explore.openItem('hs-fuel-tank'));
  await click('#sheetClose');
  await p.waitForTimeout(700);
  const at = await ev(() => { const { scene } = window.__USE_APP; const q = scene.project([[-29, 1.6, 17.5]])[0]; return [((q.x + 1) / 2) * innerWidth, ((1 - q.y) / 2) * innerHeight]; });
  await p.mouse.click(at[0], at[1]);
  s = await st();
  ok('a tap on the 3D model selects it', s.open === 'hs-fuel-tank', { s, at });
  await click('#sheetClose');

  for (const [q, want] of [['покажи вибросито', 'hs-shaker'], ['зачем нужен превентор', 'hs-bop'], ['где живут рабочие', 'hs-camp']]) {
    const r = await ev((t) => window.__USE_APP.explore.run(t), q);
    s = await st();
    ok('helper: ' + q, s.open === want, { r, s });
  }
  await ev(() => window.__USE_APP.explore.run('включи ночь'));
  ok('helper switches to night', (await st()).time === 'night');
  await click('#sheetClose');
  await click('#xTime');
  ok('time button', (await st()).time === 'day');
  await click('#xSearch');
  await ev(() => { const i = document.querySelector('#askInput'); i.value = 'лебедка'; i.dispatchEvent(new Event('input')); });
  ok('search finds «лебедка»', /лебёдк/i.test(await ev(() => document.querySelector('#sheet .link').textContent)));
  await click('#sheetClose');

  // full mud-path tour with the ordering exercise
  await ev(() => window.__USE_APP.explore.startTour('mud-path'));
  let under = 0;
  for (let i = 0; i < 12; i++) { await p.waitForTimeout(150); if ((await st()).under) under += 1; await click('#xNext'); }
  await p.waitForTimeout(200);
  s = await st();
  ok('tour reaches the last stop and goes underground on the way', s.tour === 12 && under >= 2 && !s.under, { s, under });
  await button('Завершить');
  await button('Расставить по порядку');
  const solve = (ids) => ev((order) => { for (const id of order) { const t = window.__USE_APP.hotspots.byId.get(id).title; const b = [...document.querySelectorAll('.pick')].find((x) => x.lastChild.textContent === t && !x.classList.contains('on')); if (!b) throw new Error('no card ' + t); b.click(); } }, ids);
  const solution = await ev(() => window.__USE_APP.explore.state.order.solution);
  await solve([...solution].reverse());
  await button('Проверить');
  ok('a wrong order gets a hint', await ev(() => document.querySelector('.feedback').classList.contains('bad') && document.querySelector('.feedback').textContent.length > 10));
  await ev(() => { for (const b of [...document.querySelectorAll('.pick.on')].reverse()) b.click(); });
  await solve(solution);
  await button('Проверить');
  ok('the right order is accepted', await ev(() => document.querySelector('.feedback').classList.contains('ok')));
  await button('Готово');

  // find game: one miss, then all right answers
  await ev(() => window.__USE_APP.explore.startGame('easy'));
  await ev(() => { const g = window.__USE_APP.explore.state.game; window.__USE_APP.explore.markerTap(g.tasks[g.index].accept.includes('hs-warehouse') ? 'hs-camp' : 'hs-warehouse'); });
  ok('a miss gives a hint', /bad/.test(await ev(() => (document.querySelector('.hud-f') || {}).className || '')), (await st()).hud);
  for (let i = 0; i < 12 && (await ev(() => Boolean(window.__USE_APP.explore.state.game))); i++) await ev(() => { const g = window.__USE_APP.explore.state.game; window.__USE_APP.explore.markerTap(g.tasks[g.index].item); });
  ok('the game ends with stars', (await ev(() => document.querySelectorAll('.stars .on').length)) >= 2, await st());
  await button('Закрыть');

  // quiz: answer everything with the key
  await ev(() => window.__USE_APP.explore.startQuiz());
  const kinds = new Set();
  for (let i = 0; i < 10; i++) {
    const q = await ev(() => { const z = window.__USE_APP.explore.state.quiz; const x = z.questions[z.index]; const k = x.q; return { kind: k.kind, answer: k.options ? k.options[k.key] : k.items || k.accept[0], prompt: k.prompt }; });
    kinds.add(q.kind);
    if (q.kind === 'locate') await ev((id) => window.__USE_APP.explore.markerTap(id), q.answer);
    else if (q.kind === 'order') { await solve(q.answer); await button('Ответить'); } else await ev((q2) => { [...document.querySelectorAll('.opt')].find((b) => b.textContent === q2.answer).click(); }, q);
    if (!(await ev(() => Boolean(document.querySelector('#sheet .feedback.ok'))))) ok('question ' + (i + 1), false, q);
    if (q.kind === 'choice' || q.kind === 'reason') { if ((await ev(() => (document.querySelector('.opt.right') || {}).textContent)) !== q.answer) ok('the right option is marked', false, q); }
    await button(i === 9 ? 'Итог' : 'Дальше');
  }
  s = await st();
  ok('the quiz ends with a full score', s.view === 'summary' && /10/.test(s.title), s);
  ok('the quiz mixes question kinds', kinds.size >= 3, [...kinds]);
  await button('Закрыть');

  // on foot
  await click('#xWalk');
  await until(() => window.__USE_APP.scene.director.mode === 'walk', 5000);
  const w0 = await ev(() => ({ x: window.__USE_APP.scene.director.walker.x, z: window.__USE_APP.scene.director.walker.z }));
  await ev(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' })));
  await p.waitForFunction((o) => Math.hypot(window.__USE_APP.scene.director.walker.x - o.x, window.__USE_APP.scene.director.walker.z - o.z) > 1.6, w0, { timeout: 12000 }).catch(() => {}); // software rendering is slow
  await ev(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' })));
  const w1 = await ev(() => ({ x: window.__USE_APP.scene.director.walker.x, z: window.__USE_APP.scene.director.walker.z }));
  ok('walking moves the player', Math.hypot(w1.x - w0.x, w1.z - w0.z) > 1.5, { w0, w1 });
  await click('#xThird');
  ok('third-person view', await ev(() => window.__USE_APP.scene.director.third));
  await ev(() => { const m = document.querySelector('#miniMap'); const r = m.getBoundingClientRect(); m.dispatchEvent(new MouseEvent('click', { clientX: r.left + r.width * 0.17, clientY: r.top + r.height * 0.86, bubbles: true })); });
  await p.waitForTimeout(600);
  ok('the map moves the player to the workshop area', await ev(() => window.__USE_APP.scene.director.walker.x < -30));
  await ev(() => window.__USE_APP.explore.openItem('hs-mud-pump-2'));
  await button('Подойти');
  await p.waitForTimeout(900);
  ok('«Подойти» puts the player next to the pump', await until(() => !document.querySelector('#xInspect').hidden && /Насос/.test(document.querySelector('#xInspect').textContent), 6000), await ev(() => document.querySelector('#xInspect').textContent));
  await click('#xHome');
  s = await st();
  ok('back to the menu', s.step === 'home' && !s.walk && !s.under && s.view === null, s);

  // the driller's console: from the menu into the cabin, the whole exercise on the live model
  await click('[data-start="console"]');
  ok('the console opens in the cabin', await until(() => { const w = window.__USE_APP.scene.director.walker; return window.__USE_APP.scene.director.mode === 'walk' && w && w.y > 7 && w.x < -4 && w.z > 4 && w.z < 5.2; }, 8000), await st());
  await button('Упражнение');
  // the model needs about a minute; software rendering runs it several times slower
  const step = (n, ms) => until((k) => { const t = window.__USE_APP.explore.state.task; return Boolean(t) && (k === 5 ? t.done : t.index === k); }, ms, n);
  ok('exercise: flows settle', await step(1, 240000));
  await click('[aria-label="Прибавить ход"]');
  await click('[aria-label="Прибавить ход"]');
  ok('exercise: rate raised, return catches up', await step(3, 240000));
  await button('Остановить насосы');
  ok('exercise: return dies away, exercise done', await step(5, 240000) && (await ev(() => /Упражнение выполнено/.test(document.querySelector('#sheetBody').textContent))));
  await click('#sheetClose');
  ok('leaving the console keeps the player in the cabin', await ev(() => window.__USE_APP.scene.director.mode === 'walk' && !document.body.classList.contains('at-console')));
  await click('#xHome');

  await click('#guidedModeBtn');
  ok('Guided Lab still opens', (await st()).step === 'briefing');
  await click('#overlayHomeBtn');
  await click('#freeModeBtn');
  await click('#startPumpBtn');
  ok('Free Play still runs the pump', await until(() => Number(document.querySelector('#spm').textContent) > 0));
  ok('no browser errors', errors.length === 0, errors);
  ok('no scene or layer error', await ev(() => !window.__USE_DIAG.sceneError && !window.__USE_DIAG.hotspotError));
  await browser.close();
  console.log(failed ? failed + ' check(s) failed' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
