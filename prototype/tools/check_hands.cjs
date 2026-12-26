// Working at the mud pump with one's own hands in a real browser (ROADMAP 1h.4): with the buttons and labels of the page.
//   npm run build && npx vite preview --port 4173 &   node tools/check_hands.cjs [url] [phone|desktop] [en|ru] [shots-dir]
// PART=lesson|free does one half (free: at the second pump), Q=minimal|low|medium the tier. A lesson is done from beginning to end on foot; the hands need real time, about a minute and a half with software graphics.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4173/', phone = (process.argv[3] || 'phone') === 'phone', lang = process.argv[4] || 'en', shots = process.argv[5], part = (n) => !process.env.PART || process.env.PART === n, tier = process.env.Q || 'low';
let failed = 0;
const ok = (name, cond, info) => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const c = await browser.newContext({ viewport: phone ? { width: 390, height: 800 } : { width: 900, height: 600 }, reducedMotion: 'reduce', deviceScaleFactor: shots ? 2 : 1, isMobile: phone, hasTouch: phone });
  await c.addInitScript((l) => { localStorage.setItem('use.lang', l); localStorage.setItem('use.environment', 'onshore'); }, lang);
  const p = await c.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await p.goto(base.replace(/\/?$/, '/') + '?debug&quality=' + tier);
  await p.waitForFunction(() => window.__USE_APP && window.__USE_DIAG.assets === 'ready', null, { timeout: 200000 });
  const ev = (f, a) => p.evaluate(f, a), wait = (f, ms = 20000, a = null) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
  const shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}/hands-${phone ? 'phone' : 'desktop'}-${lang}-${n}.jpg`, type: 'jpeg', quality: 85 }); };
  const state = () => ev(() => {
    const T = window.__USE_APP.explore.training, w = window.__USE_APP.scene.director.walker, m = T.view && T.view.machine, text = (id) => { const e = document.getElementById(id); return e.hidden ? '' : e.innerText; };
    return { foot: T.onFoot, lesson: T.training && T.training.lesson, step: T.view && T.view.step && T.view.step.index, phase: T.view && T.view.phase, hands: T.hands.state, busy: T.hands.busy, toast: text('toast'), hud: text('taskHud'), bar: [...document.querySelectorAll('#handBar button')].map((b) => b.dataset.hand), barText: text('handBar'),
      at: w && [w.x, w.y, w.z, w.yaw], m: m && { suction: m.suction, discharge: m.discharge, bleed: m.bleed, cover: m.cover, running: m.running, spm: m.spm, psi: m.psi }, body: document.body.className };
  });
  const free = () => wait(() => !window.__USE_APP.explore.training.hands.busy, 20000);
  const press = async (id) => { await ev((x) => document.querySelector(`#handBar [data-hand="${x}"]`).click(), id); await p.waitForTimeout(80); };

  // ---- on foot beside the pump
  await ev(() => document.querySelector('[data-start=explore]').click());
  await ev(() => { window.__USE_APP.scene.director.enterWalk({ x: -8.6, y: 0.62, z: 22.6, yaw: 1.57, faceItem: true }); document.body.classList.add('walking'); });
  ok('beside the pump the work by hand is offered', await wait(() => !document.getElementById('xHands').hidden));
  await ev(() => { const w = window.__USE_APP.scene.director.walker; w.x = 14; w.z = 30; w.y = 0; });
  ok('and not elsewhere', await wait(() => document.getElementById('xHands').hidden));

  let s = null;
  if (part('lesson')) {
  // ---- a guided lesson, chosen on the card of the machine
  await ev(() => window.__USE_APP.explore.training.openMenu('mudPump', 'hs-mud-pump-1'));
  await ev(() => document.querySelector('[data-how="byHand"]').click());
  ok('the way of working can be chosen', await ev(() => document.querySelector('[data-how="byHand"]').getAttribute('aria-pressed') === 'true'));
  await ev(() => document.querySelector('[data-lesson="bringOnLine"]').click());
  ok('the lesson begins on foot in front of the machine', await wait(() => window.__USE_APP.explore.training.onFoot && window.__USE_APP.explore.training.view), await state());
  await p.waitForTimeout(600);
  s = await state();
  ok('a few lines say what to do; the card stays closed', s.hud.length > 20 && await ev(() => document.getElementById('sheet').hidden) && s.body.includes('walking') && s.at[1] > 0.5, s);
  ok('the way to the first valve is offered', s.bar[0] === 'suction_valve', s.bar);
  if (phone) ok('nothing lies on the stick, and all buttons are large enough', await ev(() => { const st = document.getElementById('stick').getBoundingClientRect(); return [...document.querySelectorAll('#handBar button')].every((b) => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.right <= innerWidth && (r.left > st.right || r.top > st.bottom || r.bottom < st.top); }) && st.width > 60; }));
  await shot('begin');

  // a button behind the closed flap
  const spm0 = s.m.spm;
  await ev(() => window.__USE_APP.explore.training.hands.use('start'));
  s = await state();
  ok('a covered button is not reached: it says so and nothing starts', s.toast.length > 10 && !s.busy && !s.m.running && s.m.spm === spm0, s);

  // follows the lesson: the first button of the bar leads there and does it
  const done = [];
  let held = 0, bodySeen = false, walked = 0;
  for (let i = 0; i < 60; i++) {
    s = await state();
    if (s.phase === 'done' || !s.foot) break;
    const id = s.bar[0], before = s;
    if (!id) { await p.waitForTimeout(250); continue; }
    if (s.hands.goal !== id) { await p.waitForTimeout(200); continue; } // the machine still moves: nothing to do
    const isWay = !s.hands.offer.includes(id);
    if (isWay) walked += 1;
    if (!phone && !isWay) await p.keyboard.press('KeyE'); else await press(id);
    // seen in the page itself: pressing a button is over before a second question gets there
    await ev(() => { window.__held = false; });
    await wait(() => { const h = window.__USE_APP.explore.training.hands; window.__held = window.__held || ['follow', 'press'].includes(h.state.phase); return window.__held || !h.busy; }, 15000);
    if (await ev(() => window.__held)) {
      held += 1;
      bodySeen = bodySeen || await ev(() => window.__USE_APP.scene.bodies.some((b) => b.id === 'player'));
      if (held === 1) await shot('valve');
      if (id === 'cover') await shot('cover');
    }
    await free();
    await p.waitForTimeout(150);
    s = await state();
    done.push(id + (isWay ? ' (way)' : ''));
    if (isWay) ok(`${id}: the way leads within reach`, s.hands.offer.includes(id) || JSON.stringify(s.m) !== JSON.stringify(before.m), s.hands);
  }
  s = await state();
  ok('the hands did what the lesson asked, one control after the other', ['suction_valve', 'discharge_valve', 'bleed_valve', 'cover', 'start', 'faster'].every((x) => done.includes(x)), done);
  ok('the pump runs on the line', s.m && s.m.running && s.m.spm > 40 && s.m.psi > 100 && s.m.suction === 1 && s.m.discharge === 1 && s.m.bleed === 0, s.m);
  ok(tier === 'minimal' ? 'it works without a visible body' : 'one sees the own arms at work', held > 4 && bodySeen === (tier !== 'minimal'), { held, bodySeen });
  ok('at the end the result opens', await wait(() => !document.getElementById('sheet').hidden && window.__USE_APP.explore.training.view && window.__USE_APP.explore.training.view.phase === 'done', 30000), s);
  await shot('done');

  await ev(() => window.__USE_APP.explore.training.leave());
  s = await state();
  ok('after the lesson one still stands there on foot, with free hands', !s.foot && !s.body.includes('by-hand') && s.body.includes('walking') && s.bar.length === 0, s);
  }
  if (part('free')) {
  // ---- free practice from the offer beside the machine
  await ev(() => { const d = window.__USE_APP.scene.director; d.enterWalk({ x: -0.2, y: 0.62, z: 22.6, yaw: 1.57, faceItem: true }); });
  ok('the offer is there at the second pump too', await wait(() => !document.getElementById('xHands').hidden));
  await ev(() => document.getElementById('xHands').click());
  ok('it begins free practice at that pump', await wait(() => window.__USE_APP.explore.training.onFoot && window.__USE_APP.explore.training.training.lesson === 'practice' && window.__USE_APP.explore.training.hands.state.on.n === 1 && Math.abs(window.__USE_APP.scene.director.walker.x) < 1.5));
  await p.waitForTimeout(500);
  const from = (await state()).at;
  await ev(() => window.__USE_APP.explore.training.hands.use('stop'));
  await wait(() => window.__USE_APP.explore.training.hands.state.phase === 'press', 12000);
  await free();
  s = await state();
  ok('a button that changes nothing now can be tried and answers', !s.m.running && s.hud.length > 20, s);
  ok('the feet went to the control, not further than a step or two', Math.hypot(s.at[0] - from[0], s.at[2] - from[2]) < 2.5 && Math.abs(s.at[1] - from[1]) < 0.1, [from, s.at]);
  await ev(() => document.querySelectorAll('#taskHud button')[0].click());
  ok('the details open and close', await wait(() => !document.getElementById('sheet').hidden) && await ev(() => { document.getElementById('sheetClose').click(); return document.getElementById('sheet').hidden && window.__USE_APP.explore.training.onFoot; }));
  await ev(() => document.getElementById('xWalk').click());
  s = await state();
  ok('the view from above ends the work', !s.foot && !s.body.includes('by-hand') && !s.body.includes('walking'), s);
  }
  ok('no errors', errors.length === 0, errors);
  await browser.close();
  console.log(failed ? failed + ' failed' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.message.slice(0, 400)); process.exit(1); });
