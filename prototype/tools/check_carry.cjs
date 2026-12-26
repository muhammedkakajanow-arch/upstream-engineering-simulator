// Working the crane of the platform with what one takes along (ROADMAP 1h.4): the control unit on its strap and the radio.
//   npm run build && npx vite preview --port 4173 &   node tools/check_carry.cjs [url] [phone|desktop] [en|ru] [shots-dir]
// PART=lesson|free does one half, Q=minimal|low|medium the tier. The guided lesson is done from beginning to end on foot,
// always with the button the panel points at; the crane needs its real time, about two minutes and a half.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4173/', phone = (process.argv[3] || 'phone') === 'phone', lang = process.argv[4] || 'en', shots = process.argv[5], part = (n) => !process.env.PART || process.env.PART === n, tier = process.env.Q || 'low';
let failed = 0;
const ok = (name, cond, info) => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const c = await browser.newContext({ viewport: phone ? { width: 390, height: 800 } : { width: 900, height: 600 }, reducedMotion: 'reduce', deviceScaleFactor: shots ? 2 : 1, isMobile: phone, hasTouch: phone });
  await c.addInitScript((l) => { localStorage.setItem('use.lang', l); localStorage.setItem('use.environment', 'offshore'); }, lang);
  const p = await c.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  const ev = (f, a) => p.evaluate(f, a), wait = (f, ms = 20000, a = null) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
  await p.goto(base.replace(/\/?$/, '/') + '?debug&quality=' + tier);
  await p.waitForFunction(() => window.__USE_APP && window.__USE_DIAG.assets === 'ready', null, { timeout: 200000 });
  await ev(() => document.querySelector('[data-start=explore]').click());
  // the tier `minimal` loads no close-ups ahead of time: there the cabinet comes when one walks up to it (below)
  if (tier !== 'minimal') ok('the cabinet stands on the platform', await wait(() => window.__USE_APP.scene.hands && window.__USE_APP.scene.hands.ready, 240000));
  const shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}/carry-${phone ? 'phone' : 'desktop'}-${lang}-${n}.jpg`, type: 'jpeg', quality: 85 }); };
  const state = () => ev(() => {
    const T = window.__USE_APP.explore.training, w = window.__USE_APP.scene.director.walker, m = T.view && T.view.machine, text = (id) => { const e = document.getElementById(id); return e.hidden ? '' : e.innerText; };
    return { foot: T.onFoot, lesson: T.training && T.training.lesson, step: T.view && T.view.step && T.view.step.index, phase: T.view && T.view.phase, mistakes: T.view && T.view.feedback && !T.view.feedback.ok && T.view.feedback.text, kit: T.hands.state && T.hands.state.kit, goal: T.hands.state && T.hands.state.goal,
      busy: T.hands.busy, toast: text('toast'), bar: [...document.querySelectorAll('#handBar button')].filter((b) => b.offsetParent).map((b) => Object.entries(b.dataset).map((x) => x.join('=')).join('&')), at: w && [w.x, w.y, w.z, w.yaw],
      m: m && { load: m.load, at: m.at, slew: m.slewLever, boom: m.boomLever, hoist: m.hoistLever, still: m.still, fast: m.fast, height: m.height }, body: document.body.className };
  });
  const free = () => wait(() => !window.__USE_APP.explore.training.hands.busy, 20000);
  const press = async (sel) => { await ev((x) => { const b = document.querySelector('#handBar ' + x); if (!b) throw new Error('no button ' + x); b.click(); }, sel); await p.waitForTimeout(80); };
  /** Buttons: large enough for a finger, inside the picture, and nothing written over them. */
  const layout = () => ev(() => {
    const box = (e) => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1, seen = (e) => e && !e.hidden && e.offsetParent !== null || e && getComputedStyle(e).position === 'fixed' && !e.hidden && getComputedStyle(e).display !== 'none';
    const bs = [...document.querySelectorAll('#handBar button')], others = ['toast', 'taskHud', 'stick'].map((id) => document.getElementById(id)).filter(seen), bar = document.getElementById('handBar');
    return { small: bs.filter((b) => box(b).height < 43.5 || box(b).width < 43.5).length, out: bs.filter((b) => box(b).left < 0 || box(b).right > innerWidth || box(b).top < 0 || box(b).bottom > innerHeight).length,
      cut: bs.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.innerText), over: others.filter((o) => hit(box(o), box(bar))).map((o) => o.id) };
  });
  const tidy = (l) => l.small + l.out + l.cut.length + l.over.length === 0;

  // ---- on foot near the cabinet
  await ev(() => document.querySelector('#stationBar [data-station="platform"]').click());
  ok('the platform is chosen', await wait(() => window.__USE_APP.scene.station === 'platform'));
  await p.waitForTimeout(600);
  await ev(() => { window.__USE_APP.scene.director.enterWalk({ x: -75.2, y: 14, z: 21.6, yaw: Math.PI, faceItem: true }); document.body.classList.add('walking'); });
  if (tier === 'minimal') ok('the cabinet is there for whoever comes near', await wait(() => window.__USE_APP.scene.hands.ready, 30000));
  ok('at the cabinet the work by hand is offered', await wait(() => !document.getElementById('xHands').hidden));
  await ev(() => { window.__USE_APP.scene.director.enterWalk({ x: -80, y: 14, z: 21.6, yaw: Math.PI, faceItem: true }); });
  ok('and not elsewhere on the deck', await wait(() => document.getElementById('xHands').hidden));

  let s = null;
  if (part('lesson')) {
  await ev(() => window.__USE_APP.explore.training.openMenu('crane', 'hs-pedestal-crane'));
  await ev(() => document.querySelector('[data-how="byHand"]').click());
  await ev(() => document.querySelector('[data-lesson="sling"]').click());
  ok('the lesson begins on foot in front of the cabinet', await wait(() => window.__USE_APP.explore.training.onFoot && window.__USE_APP.explore.training.view) && Math.abs((await state()).at[0] + 75.2) < 0.2, await state());
  await p.waitForTimeout(600);
  s = await state();
  ok('it asks for the radio first: the load is ordered by radio', s.goal === 'radio' && s.bar[0] === 'hand=radio', s);
  await shot('cabinet');
  const done = [], bad = [];
  let own = false, hung = 0, mouth = false;
  for (const t0 = Date.now(); Date.now() - t0 < 420000;) {
    s = await state();
    if (s.phase === 'done' || !s.foot) break;
    if (s.busy) { await p.waitForTimeout(150); continue; }
    const sel = await ev(() => { const g = window.__USE_APP.explore.training.hands.state.goal, b = document.querySelector(g ? '#handBar button[data-hand]' : '#handBar button.hint'); if (!b) return null; const [k, v] = Object.entries(b.dataset)[0]; return `[data-${k}="${v}"]` + (b.dataset.arg === undefined ? '' : `[data-arg="${b.dataset.arg}"]`); });
    if (!sel) { hung += 1; await p.waitForTimeout(300); continue; }
    const l = await layout();
    if (!tidy(l)) bad.push([sel, l]);
    await press(sel);
    done.push(sel);
    if (sel.includes('data-call')) { await p.waitForTimeout(700); mouth = true; if (done.filter((d) => d.includes('data-call')).length === 2) await shot('radio'); }
    if (sel.includes('data-lever') && !own) { await p.waitForTimeout(500); own = await ev(() => window.__USE_APP.scene.stations.platform !== undefined); await shot('levers'); }
    if (sel.includes('data-open')) await p.waitForTimeout(150); else await p.waitForTimeout(500);
  }
  s = await state();
  const names = done.join(' '), slung = await ev(() => window.__USE_APP.explore.training.view.machine.slung);
  ok('everything was done with the two things: ordering, turning, lowering, the calls to the people', ['data-hand="radio"', 'data-hand="unit"', 'data-call="choose"', 'data-lever="slew"', 'data-lever="boom"', 'data-lever="hoist"', 'data-call="callIn"', 'data-call="attach"', 'data-call="sendAway"'].every((x) => names.includes(x)) && mouth, done);
  ok('the load hangs in the slings and nobody stands beside it', s.phase === 'done' && s.m.load === 'tank' && slung === true, { s, slung });
  ok('all buttons were large enough, whole and free', bad.length === 0, bad.slice(0, 3));
  ok('at the end the result opens', await wait(() => !document.getElementById('sheet').hidden, 20000), s);
  await shot('done');
  await ev(() => window.__USE_APP.explore.training.leave());
  s = await state();
  ok('after the lesson one stands there on foot with empty hands, and the things hang in the cabinet', !s.foot && !s.body.includes('carrying') && s.body.includes('walking') && s.bar.length === 0 && await ev(() => { const h = window.__USE_APP.scene.hands; return Boolean(h.grips('unit') && h.grips('radio')); }), s);
  }
  if (part('free')) {
  // ---- free practice from the offer beside the cabinet
  await ev(() => window.__USE_APP.scene.director.enterWalk({ x: -75.2, y: 14, z: 21.6, yaw: Math.PI, faceItem: true }));
  await wait(() => !document.getElementById('xHands').hidden);
  await ev(() => document.getElementById('xHands').click());
  ok('the offer begins free practice', await wait(() => window.__USE_APP.explore.training.onFoot && window.__USE_APP.explore.training.training.lesson === 'practice'), await state());
  await p.waitForTimeout(500);
  if (phone) await press('[data-hand="unit"]'); else await p.keyboard.press('KeyE');
  await p.waitForTimeout(300);
  await free();
  s = await state();
  ok('the unit is taken out of the cabinet', s.kit.unit && s.bar.some((b) => b.includes('lever=slew')), s);
  await p.waitForTimeout(1600);
  await free();
  s = await state();
  ok('then one stands beside the cabinet at the rail', Math.hypot(s.at[0] + 73.75, s.at[2] - 23.1) < 0.3, s.at);
  if (phone) await press('[data-lever="hoist"][data-arg="1"]'); else await p.keyboard.press('Digit6');
  s = await state();
  ok('a lever stays where it is put', s.m.hoist === 1, s.m);
  const h0 = s.m.height;
  ok('and the hook goes on moving while one walks', await wait((h) => window.__USE_APP.explore.training.view.machine.height > h + 0.02, 20000, h0), [h0, s.m]);
  await press('[data-lever="hoist"][data-arg="1"]');
  ok('the same button brings it back', (await state()).m.hoist === 0);
  await press('[data-press="goFast"]');
  ok('a finger turns the switch to the fast speed', await wait(() => window.__USE_APP.explore.training.view.machine.fast, 8000), (await state()).m);
  await free();
  await press('[data-lever="slew"][data-arg="1"]');
  await p.waitForTimeout(6000);
  const seen = await ev(() => { const s = window.__USE_APP.scene, c = s.director.controls.object, q = s.ops.anchor('crane', 'hook'), v = c.position.clone().set(...q).project(c), b = document.getElementById('handBar').getBoundingClientRect(); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, z: v.z, left: b.left, top: b.top }; });
  ok('the view goes along, the hook stays beside or above the panel', seen.z < 1 && seen.x > 0 && seen.y > 0 && (seen.x < seen.left || seen.y < seen.top), seen);
  if (phone) await press('[data-press="halt"]'); else await p.keyboard.press('Space');
  ok('the red button brings the crane to a standstill', await wait(() => window.__USE_APP.explore.training.view.machine.still && window.__USE_APP.explore.training.view.machine.slewLever === 0, 15000), (await state()).m);
  await free();
  await ev(() => window.__USE_APP.explore.training.hands.use('radio'));
  await p.waitForTimeout(300);
  await free();
  s = await state();
  ok('the radio goes to the strap', s.kit.radio === 'strap' && s.bar.includes('open=radio'), s);
  await p.waitForTimeout(500);
  await free();
  await press('[data-open="radio"]');
  await p.waitForTimeout(300);
  await press('[data-call="callIn"]');
  await wait(() => !document.getElementById('toast').hidden && /[«“"]/.test(document.getElementById('toast').textContent), 8000);
  s = await state();
  ok('what is said into the radio is also written', s.toast.length > 10, s.toast);
  await free();
  // a load above the head stops the crane
  await press('[data-lever="slew"][data-arg="-1"]');
  await ev(() => { const b = window.__USE_APP.scene.traffic.bodies; b.aboveWas = b.above; b.above = () => true; });
  ok('below a load the unit stops the crane and says why', await wait(() => window.__USE_APP.explore.training.view.machine.slewLever === 0, 8000) && (await state()).toast.length > 10, await state());
  await press('[data-lever="slew"][data-arg="-1"]');
  ok('and no lever answers there', (await state()).m.slew === 0);
  await ev(() => { const b = window.__USE_APP.scene.traffic.bodies; b.above = b.aboveWas; delete b.aboveWas; });
  await free();
  ok('beside the cabinet one can put them back', await wait(() => document.querySelector('#handBar [data-hand="back"]'), 10000), await state());
  await press('[data-hand="back"]');
  await p.waitForTimeout(300);
  await free();
  s = await state();
  ok('both things go back to their places', !s.kit.unit && s.kit.radio === 'home', s);
  await ev(() => document.getElementById('xWalk').click());
  s = await state();
  ok('the view from above ends the work', !s.foot && !s.body.includes('carrying') && !s.body.includes('walking'), s);
  }
  ok('no errors', errors.length === 0, errors);
  await browser.close();
  console.log(failed ? failed + ' failed' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.message.slice(0, 400)); process.exit(1); });
