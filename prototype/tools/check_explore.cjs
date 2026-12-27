// End-to-end check of the explorable site in a real browser (ROADMAP 1b.5, 1c.2, 1c.3, 1d).
// Not part of the app or CI. Needs Playwright with Chromium available to Node. Usage:
//     npm run build && npx vite preview --port 4173 &
//     node tools/check_explore.cjs http://localhost:4173/ [phone|desktop] [en|ru]
// It drives the real buttons, reads the state through ?debug and exits with 1 on a failure.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4173/';
const phone = process.argv[3] === 'phone';
const lang = process.argv[4] || 'en';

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
  // buttons are named by their text key, so the same flow runs in both languages
  const button = (key) => ev((k) => { const t = window.__USE_APP.i18n.t(k); const b = [...document.querySelectorAll('button')].find((x) => x.getClientRects().length && x.textContent.trim().startsWith(t)); if (!b) throw new Error('no button ' + t); if (b.disabled) throw new Error('disabled ' + t); b.click(); }, key);
  const until = async (f, ms = 15000, arg = null) => { try { await p.waitForFunction(f, arg, { timeout: ms }); return true; } catch (e) { return false; } };
  const st = () => ev(() => { const { explore: x, scene: s, hotspots: h } = window.__USE_APP; return { view: x.state.view, open: h.open, tour: x.state.tour && x.state.tour.index, under: s.underground, walk: s.director.mode === 'walk', time: s.time, step: document.body.dataset.step, title: (document.querySelector('#sheet:not([hidden]) h2') || {}).textContent, hud: document.querySelector('#taskHud').hidden ? null : document.querySelector('#taskHud').textContent }; });

  await p.addInitScript((l) => { if (!sessionStorage.getItem('set')) { sessionStorage.setItem('set', '1'); localStorage.setItem('use.lang', l); } }, lang);
  await p.goto(base + '?debug&quality=low');
  ok('assets load', await until(() => window.__USE_DIAG && window.__USE_DIAG.assets === 'ready' && window.__USE_DIAG.sky === 'ready', 240000), await ev(() => window.__USE_DIAG.assets));
  await click('#exploreModeBtn');
  let s = await st();
  ok('enter the site', s.step === 'explore', s);

  await click('#hs-mud-pump-1');
  s = await st();
  ok('marker opens a card', s.view === 'item' && s.open === 'hs-mud-pump-1', s);
  ok('pumps are running and the card shows it', await until(() => Number(document.querySelector('.live b').textContent) > 40, 60000), await ev(() => document.querySelector('.live').textContent));
  await button('console.button.stop');
  ok('the pump button stops the model', await until(() => Number(document.querySelector('.live b').textContent) === 0, 90000), await ev(() => document.querySelector('.live').textContent));
  await button('console.button.start');
  await click('.links .link');
  s = await st();
  ok('a connection leads to the next equipment', s.view === 'item' && s.open !== 'hs-mud-pump-1', s);
  await click('#sheetClose');
  ok('the card closes', (await st()).view === null);

  // the pump cut open
  await click('#hs-mud-pump-1');
  await button('ui.card.inside');
  ok('the pump section opens', await until(() => window.__USE_APP.scene.stage === 'pump' && window.__USE_APP.scene.pumpRun.pose !== null, 6000));
  await button('ui.pump.wear');
  ok('the worn valve is shown and explained', await ev(() => window.__USE_APP.scene.pumpRun.worn && document.querySelector('#sheetBody .note').textContent.includes(window.__USE_APP.i18n.t('pump.worn.text'))));
  await click('[data-part=piston]');
  ok('a part can be marked', (await ev(() => document.querySelector('.link[aria-pressed=true]').dataset.part)) === 'piston');
  await button('ui.pump.back');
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

  for (const [q, want] of lang === 'ru' ? [['покажи вибросито', 'hs-shaker'], ['зачем нужен превентор', 'hs-bop'], ['где живут рабочие', 'hs-camp']] : [['show me the shaker', 'hs-shaker'], ['what is the blowout preventer for', 'hs-bop'], ['where do the crew live', 'hs-camp']]) {
    const r = await ev((t) => window.__USE_APP.explore.run(t), q);
    s = await st();
    ok('helper: ' + q, s.open === want, { r, s });
  }
  await ev((l) => window.__USE_APP.explore.run(l === 'ru' ? 'потренироваться на насосе' : 'I want to operate the mud pump'), lang);
  ok('helper: a wish to operate leads to the lessons', await ev(() => document.querySelectorAll('[data-lesson]').length > 2), await st());
  await ev((l) => window.__USE_APP.explore.run(l === 'ru' ? 'включи ночь' : 'make it night'), lang);
  ok('helper switches to night', (await st()).time === 'night');
  await click('#sheetClose');
  await click('#xTime');
  ok('time button', (await st()).time === 'day');
  await click('#xSearch');
  await ev((l) => { const i = document.querySelector('#askInput'); i.value = l === 'ru' ? 'лебедка' : 'drawwork'; i.dispatchEvent(new Event('input')); }, lang);
  ok('search finds the drawworks', /лебёдк|drawworks/i.test(await ev(() => document.querySelector('#sheet .link').textContent)));
  await click('#sheetClose');

  // full mud-path tour with the ordering exercise
  await ev(() => window.__USE_APP.explore.startTour('mud-path'));
  let under = 0;
  const last = await ev(() => document.querySelectorAll('.bar-steps i').length - 1);
  for (let i = 0; i < last; i++) { await p.waitForTimeout(150); if ((await st()).under) under += 1; await click('#xNext'); }
  await p.waitForTimeout(200);
  s = await st();
  ok('tour reaches the last stop and goes underground on the way', last > 9 && s.tour === last && under >= 2 && !s.under, { s, under });
  await button('ui.tour.finish');
  await button('ui.tour.order');
  const solve = (ids) => ev((order) => { for (const id of order) { const t = window.__USE_APP.hotspots.byId.get(id).title; const b = [...document.querySelectorAll('.pick')].find((x) => x.lastChild.textContent === t && !x.classList.contains('on')); if (!b) throw new Error('no card ' + t); b.click(); } }, ids);
  const solution = await ev(() => window.__USE_APP.explore.state.order.solution);
  await solve([...solution].reverse());
  await button('ui.order.check');
  ok('a wrong order gets a hint', await ev(() => document.querySelector('.feedback').classList.contains('bad') && document.querySelector('.feedback').textContent.length > 10));
  await ev(() => { for (const b of [...document.querySelectorAll('.pick.on')].reverse()) b.click(); });
  await solve(solution);
  await button('ui.order.check');
  ok('the right order is accepted', await ev(() => document.querySelector('.feedback').classList.contains('ok')));
  await button('ui.order.done');

  // find game: one miss, then all right answers
  await ev(() => window.__USE_APP.explore.startGame('easy'));
  await ev(() => { const g = window.__USE_APP.explore.state.game; window.__USE_APP.explore.markerTap(g.tasks[g.index].accept.includes('hs-warehouse') ? 'hs-camp' : 'hs-warehouse'); });
  ok('a miss gives a hint', /bad/.test(await ev(() => (document.querySelector('.hud-f') || {}).className || '')), (await st()).hud);
  for (let i = 0; i < 12 && (await ev(() => Boolean(window.__USE_APP.explore.state.game))); i++) await ev(() => { const g = window.__USE_APP.explore.state.game; window.__USE_APP.explore.markerTap(g.tasks[g.index].item); });
  ok('the game ends with stars', (await ev(() => document.querySelectorAll('.stars .on').length)) >= 2, await st());
  await button('ui.close');

  // a card starts the tours that come past the place
  await ev(() => window.__USE_APP.explore.openItem('hs-bop'));
  await p.waitForTimeout(400);
  const past = await ev(() => [...document.querySelectorAll('#sheet [data-tour]')].map((b) => b.dataset.tour));
  await ev(() => document.querySelector('#sheet [data-tour="mud-path"]').click());
  await p.waitForTimeout(400);
  ok('a card starts a tour at its own stop', past.join() === 'site-tour,mud-path' && (await ev(() => { const t = window.__USE_APP.explore.state.tour; return t && t.tourId + t.index; })) === 'mud-path8', past);
  await ev(() => document.getElementById('sheetClose').click());
  await p.waitForTimeout(300);

  // quiz: answer everything with the key
  await ev(() => window.__USE_APP.explore.startQuiz());
  const kinds = new Set();
  for (let i = 0; i < 10; i++) {
    const q = await ev(() => { const z = window.__USE_APP.explore.state.quiz; const x = z.questions[z.index]; const k = x.q; return { kind: k.kind, answer: k.options ? k.options[k.key] : k.items || k.accept[0], prompt: k.prompt }; });
    kinds.add(q.kind);
    if (q.kind === 'locate') await ev((id) => window.__USE_APP.explore.markerTap(id), q.answer);
    else if (q.kind === 'order') { await solve(q.answer); await button('ui.quiz.answer'); } else await ev((q2) => { [...document.querySelectorAll('.opt')].find((b) => b.textContent === q2.answer).click(); }, q);
    if (!(await ev(() => Boolean(document.querySelector('#sheet .feedback.ok'))))) ok('question ' + (i + 1), false, q);
    if (q.kind === 'choice' || q.kind === 'reason') { if ((await ev(() => (document.querySelector('.opt.right') || {}).textContent)) !== q.answer) ok('the right option is marked', false, q); }
    await button(i === 9 ? 'ui.quiz.result' : 'ui.tour.next');
  }
  s = await st();
  ok('the quiz ends with a full score', s.view === 'summary' && /10/.test(s.title), s);
  ok('the quiz mixes question kinds', kinds.size >= 3, [...kinds]);

  // the training report (1h.10): the result just reached is on it, under the name of the company
  await button('ui.report.title');
  const rep = await ev(() => { const T = window.__USE_APP.i18n.t, seen = (q) => { const e = document.querySelector(q); return Boolean(e && e.getClientRects().length); }, rows = [...document.querySelectorAll('.rep-row')], head = document.querySelector('.sheet header'), box = head.getBoundingClientRect();
    return { view: window.__USE_APP.explore.state.view, brand: head.querySelector('.yaz').textContent, fits: [...head.children].filter((c) => c.getClientRects().length).every((c) => { const r = c.getBoundingClientRect(); return r.left >= box.left && r.right <= box.right; }), seen: seen('.sheet header .yaz'), rows: rows.length, lines: rows.every((r) => r.lastChild.getBoundingClientRect().width > 100),
      quiz: rows.filter((r) => r.textContent.includes(T('ui.report.quiz'))).map((r) => r.querySelector('b').textContent), full: T('ui.report.of', { n: 10, total: 10 }), not: T('ui.report.notYet'), note: document.querySelector('#sheetBody .note').textContent === T('ui.report.note') }; });
  ok('the report shows the knowledge check just done, and the other environment as not yet done', rep.view === 'report' && rep.rows > 8 && rep.lines && rep.quiz.join() === [rep.full, rep.not].join(), rep);
  ok('YAZ Energy stands on it, and that it is only a self-check', rep.seen && rep.fits && rep.brand === 'YAZ Energy' && rep.note, rep);
  await ev(() => document.querySelector('.rep button.rep-row').click());
  ok('a line of the report opens its exercises', (await st()).view === 'ops-menu', await st());
  await click('#sheetClose');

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
  await button('ui.card.walk');
  await p.waitForTimeout(900);
  ok('«Walk there» puts the player next to the pump', await until(() => !document.querySelector('#xInspect').hidden && /Насос|Pump/i.test(document.querySelector('#xInspect').textContent), 6000), await ev(() => document.querySelector('#xInspect').textContent));
  await click('#xHome');
  s = await st();
  ok('back to the menu', s.step === 'home' && !s.walk && !s.under && s.view === null, s);

  // the driller's console: from the menu into the cabin, the whole exercise on the live model
  await click('[data-start="console"]');
  ok('the console opens in the cabin', await until(() => { const e = window.__USE_APP.explore, w = window.__USE_APP.scene.director.walker; return e.training.running && e.training.training.lesson === 'console' && window.__USE_APP.scene.director.mode === 'walk' && w && w.y > 7 && w.x < -4 && w.z > 4 && w.z < 5.2; }, 60000), await st());
  // the whole exercise with the buttons of the page; model time is advanced in steps
  const act = (label) => ev((k) => { const t = window.__USE_APP.i18n.t(k); const b = [...document.querySelectorAll('.ctl .act')].find((x) => x.textContent.trim() === t || x.getAttribute('aria-label') === t); if (!b) throw new Error('no control ' + t); b.click(); }, label);
  const run = async (n) => { // ends at step n or with the lesson; the page draws the state a moment later
    await ev((k) => { const e = window.__USE_APP.explore, T = e.training.training; for (let i = 0; i < 2400 && T.phase === 'run' && T.index < k; i++) e.tick(0.1); }, n);
    await p.waitForTimeout(700);
    return ev(() => { const v = window.__USE_APP.explore.training.view; return v.phase === 'run' ? v.step.index : 'done'; });
  };
  await act('console.button.start');
  let step = await run(1);
  ok('exercise: flows settle', step === 1, step);
  await ev(() => { for (let i = 0; i < 3; i++) document.querySelectorAll('[data-control="rate"] .act')[1].click(); });
  step = await run(3);
  ok('exercise: rate raised, return catches up', step === 3, step);
  await act('console.button.stop');
  step = await run(5);
  ok('exercise: return dies away, exercise done', step === 'done' && await ev(() => window.__USE_APP.explore.training.view.result.passed), step);
  await click('#sheetClose');
  ok('leaving the console keeps the player in the cabin', await ev(() => window.__USE_APP.scene.director.mode === 'walk' && !document.body.classList.contains('at-console')));
  await click('#xHome');

  await click('#guidedModeBtn');
  ok('Guided Lab still opens', (await st()).step === 'briefing');
  await click('#overlayHomeBtn');
  await click('#freeModeBtn');
  await click('#startPumpBtn');
  ok('Free Play still runs the pump', await until(() => Number(document.querySelector('#spm').textContent) > 0));
  // picture quality: the choice is kept and used after the reload that Settings announce
  await click('#homeBtn');
  await click('[data-start="explore"]');
  await click('#xSettings');
  await click('#sheet [data-value="low"]');
  await Promise.all([p.waitForNavigation({ timeout: 30000 }), ev(() => [...document.querySelectorAll('#sheetBody .act.main')].pop().click())]);
  ok('the chosen picture quality is used after the reload', await until(() => window.__USE_APP && window.__USE_APP.scene && window.__USE_APP.scene.quality.tier === 'low' && window.__USE_APP.scene.quality.choice === 'low', 60000), await ev(() => window.__USE_APP && window.__USE_APP.scene && window.__USE_APP.scene.quality));
  ok('the rig stands again', await until(() => window.__USE_DIAG.interactiveMs, 60000));
  ok('no browser errors', errors.length === 0, errors);
  ok('no scene or layer error', await ev(() => !window.__USE_DIAG.sceneError && !window.__USE_DIAG.hotspotError));
  await browser.close();
  console.log(failed ? failed + ' check(s) failed' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
