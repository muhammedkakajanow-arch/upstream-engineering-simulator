// The desk of the driller worked with one's own hands in a real browser (ROADMAP 1h.4c): with the buttons and labels of the page.
//   npm run build && npx vite preview --port 4173 &   node tools/check_desk.cjs [url] [phone|desktop] [en|ru] [shots-dir]
// PART=lesson|pipe|free|sea does one part (pipe: the connection of a stand, 1h.7a, with the panel at the left), Q=minimal|low|medium the tier. The hands need real time, some minutes with software graphics.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4173/', phone = (process.argv[3] || 'phone') === 'phone', lang = process.argv[4] || 'en', shots = process.argv[5], part = (n) => (process.env.PART ? process.env.PART === n : n !== 'sea'), tier = process.env.Q || 'low';
let failed = 0;
const ok = (name, cond, info) => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const c = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1100, height: 700 }, reducedMotion: 'reduce', deviceScaleFactor: shots ? 2 : 1, isMobile: phone, hasTouch: phone });
  await c.addInitScript(([l, e]) => { localStorage.setItem('use.lang', l); localStorage.setItem('use.environment', e); }, [lang, part('sea') ? 'offshore' : 'onshore']);
  const p = await c.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await p.goto(base.replace(/\/?$/, '/') + '?debug&quality=' + tier);
  await p.waitForFunction(() => window.__USE_APP && window.__USE_DIAG.assets === 'ready', null, { timeout: 280000 });
  const ev = (f, a) => p.evaluate(f, a), wait = (f, ms = 20000, a = null) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
  const shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}/desk-${phone ? 'phone' : 'desktop'}-${lang}-${n}.jpg`, type: 'jpeg', quality: 85 }); };
  const state = () => ev(() => {
    const T = window.__USE_APP.explore.training, w = window.__USE_APP.scene.director.walker, m = T.view && T.view.machine, text = (id) => { const e = document.getElementById(id); return e.hidden ? '' : e.innerText; };
    return { foot: T.onFoot, module: T.view && T.view.module, lesson: T.training && T.training.lesson, step: T.view && T.view.step && T.view.step.index, phase: T.view && T.view.phase, hands: T.hands.state, toast: text('toast'), hud: text('taskHud'),
      bar: [...document.querySelectorAll('#handBar button')].map((b) => [b.dataset.hand, b.dataset.way || '', b.classList.contains('main')]), at: w && [w.x, w.y, w.z], look: w && [w.yaw, w.pitch],
      m: m && { lever: m.lever, brake: m.brake, height: m.height, spm: m.spm, pumpOn: m.pumpOn, rpm: m.rpm, slips: m.slips, connected: m.connected } };
  });
  /** The hands are done, and what they can do next is on the screen again. */
  const free = async () => { await wait(() => !window.__USE_APP.explore.training.hands.busy, 25000); return wait(() => !document.getElementById('handBar').hidden && document.querySelector('#handBar button'), 3000); };
  /** Presses a button of the bar: the control, and for a lever or a knob the way it shall go. */
  const press = (id, way = '') => ev(([x, y]) => { const b = document.querySelector(`#handBar [data-hand="${x}"]${y ? `[data-way="${y}"]` : ''}`); if (b) b.click(); return Boolean(b); }, [id, way]);
  /** Taps on the control itself; its buttons are then in the bar. */
  const tap = async (id) => { await ev((x) => window.__USE_APP.explore.training.hands.use(x), id); await free(); await p.waitForTimeout(250); };
  /** Where a moving part of the panel stands, as a share of its way. */
  const stands = (name) => ev((n) => { const S = window.__USE_APP.scene, at = S.equipment.place('driller_desk#0'); return at ? at.moves[n].at : null; }, name);
  const begin = async (module, item, lesson) => {
    await ev(([m, i]) => window.__USE_APP.explore.training.openMenu(m, i), [module, item]);
    await ev(() => document.querySelector('[data-how="byHand"]').click());
    await ev((l) => document.querySelector(`[data-lesson="${l}"]`).click(), lesson);
    const here = await wait(() => window.__USE_APP.explore.training.onFoot && window.__USE_APP.explore.training.view, 60000);
    await p.waitForTimeout(700);
    return here;
  };

  await ev(() => document.querySelector('[data-start=explore]').click());
  await p.waitForTimeout(400);
  let s = null;
  const PIPE = [['connection', 'hs-iron-roughneck', 'stand', ['brake', 'lever', 'links', 'elevator']], ['connection', 'hs-iron-roughneck', 'join', ['wrench', 'spin', 'tighten', 'connection', 'slips', 'elevator', 'pumps_start', 'drive_start']]];
  const GUIDED = [...(part('lesson') ? [['hoist', 'hs-drawworks', 'raiseLower', ['brake', 'lever']], ['cabin', 'hs-driller-cabin', 'combine', ['pumps_start', 'drive_start', 'lever']]] : []), ...(part('pipe') ? PIPE : [])];
  if (GUIDED.length) {
    // ---- the guided lessons with the button that the step asks for
    for (const [module, item, lesson, must] of GUIDED) {
      ok(`${module} ${lesson}: begins on foot at the desk`, await begin(module, item, lesson), await state());
      s = await state();
      ok('one stands in front of the panel and looks at it', Math.hypot(s.at[0] + 4.46, s.at[2] - 4.57) < 0.25 && s.look[1] < -0.8, s);
      await shot(lesson);
      const did = new Set();
      let kept = false, notch = 0;
      for (const end = Date.now() + (module === 'connection' ? 480000 : 200000); Date.now() < end;) { // the block needs its time to come down
        s = await state();
        if (s.phase === 'done' || !s.foot) break;
        const main = s.bar.find((b) => b[2] && b[0] === s.hands.goal);
        if (!main) { await p.waitForTimeout(300); continue; }
        const digit = !phone && main[1] ? await ev(() => { const k = document.querySelector('#handBar .way-row .main kbd'); return k ? k.textContent : ''; }) : '';
        if (digit) await p.keyboard.press('Digit' + digit); else await press(main[0], main[1]);
        did.add(main[0]);
        if (main[1]) notch += 1;
        await free();
        await p.waitForTimeout(200);
        const h = (await state()).hands;
        kept = kept || h.held === 'lever';
        if (did.size === 2 || module === 'connection') await shot(lesson + (module === 'connection' ? '-' + main[0] : '-work'));
      }
      ok('it was done with the controls on the desk', must.every((x) => did.has(x)) && notch > 0, [...did]);
      ok('the hand stayed on the lever', kept || lesson === 'join', s.hands);
      ok('at the end the result opens', await wait(() => !document.getElementById('sheet').hidden && window.__USE_APP.explore.training.view && window.__USE_APP.explore.training.view.phase === 'done', 40000), s);
      await ev(() => window.__USE_APP.explore.training.leave());
      s = await state();
      ok('and one still stands in the cabin, with free hands', !s.foot && s.bar.length === 0 && Math.hypot(s.at[0] + 4.46, s.at[2] - 4.57) < (module === 'connection' ? 0.6 : 0.3), s);
    }
  }
  if (part('free')) {
    ok('free practice begins at the desk', await begin('cabin', 'hs-driller-cabin', 'practice'), await state());
    s = await state();
    if (phone) ok('nothing lies on the stick, and all buttons are large enough', await ev(() => { const st = document.getElementById('stick').getBoundingClientRect(); return [...document.querySelectorAll('#handBar button')].every((b) => { const r = b.getBoundingClientRect(); return r.height >= 43.5 && r.width >= 43.5 && r.right <= innerWidth && (r.left >= st.right || r.right <= st.left || r.bottom <= st.top || r.top >= st.bottom); }); }), s.bar);
    ok('lever and brake are offered first', s.bar[0][0] === 'lever' && s.bar.some((b) => b[0] === 'brake'), s.bar);
    await shot('free');
    await tap('pumps_start');
    ok('the button starts the pumps', await wait(() => window.__USE_APP.explore.training.view.machine.pumpOn && window.__USE_APP.explore.training.view.machine.spm > 30, 30000), await state());
    ok('its lamp is lit', (await stands('pumps_lamp')) > 0.9);
    await tap('pumps_rate');
    s = await state();
    ok('a knob that is tapped offers less and more', s.bar.filter((b) => b[0] === 'pumps_rate').map((b) => b[1]).join() === '−,+', s.bar);
    const knob = await stands('pumps_rate'), spm = s.m.spm;
    await press('pumps_rate', '+');
    await free();
    await p.waitForTimeout(400);
    s = await state();
    ok('more turns the knob, and the pumps follow', (await stands('pumps_rate')) > knob + 0.1 && await wait((x) => window.__USE_APP.explore.training.view.machine.spm > x + 5, 15000, spm), [knob, await stands('pumps_rate'), s.m]);
    ok('its buttons stay where they were', s.bar[0][0] === 'pumps_rate' && s.bar[1][1] === '+', s.bar);
    await shot('knob');
    await tap('drive_start');
    s = await state();
    ok('the top drive turns when its button is pressed', await wait(() => window.__USE_APP.explore.training.view.machine.rpm > 5, 15000), s);
    await tap('drive_stop');
    await tap('brake');
    ok('the brake is released', (await state()).m.brake === false, await state());
    await tap('lever');
    s = await state();
    await press('lever', '▲');
    await free();
    ok('the lever is one notch up and the hand stays on it', await wait(() => window.__USE_APP.explore.training.view.machine.lever === 1 && window.__USE_APP.explore.training.hands.state.held === 'lever', 8000), await state());
    ok('the block goes up', await wait((x) => window.__USE_APP.explore.training.view.machine.height > x + 0.03, 15000, s.m.height), await state());
    await shot('lever');
    await tap('lever');
    ok('a tap on the lever stops it at once', (await state()).m.lever === 0 && (await state()).hands.held === 'lever', await state());
    await tap('brake');
    s = await state();
    ok('the other hand sets the brake meanwhile', s.m.brake === true && s.hands.held === 'lever', s);
    // from behind, inside the cabin
    await ev(() => window.__USE_APP.scene.director.setThird(true));
    await p.waitForTimeout(1500);
    const cam = await ev(() => window.__USE_APP.scene.director.controls.object.position.toArray());
    ok('from behind the camera stays in the cabin', cam[0] > -5.97 && cam[0] < -3.53 && cam[2] > 3.03 && cam[2] < 6.17 && cam[1] < 9.69, cam);
    await shot('behind');
    await ev(() => window.__USE_APP.scene.director.setThird(false));
    await p.keyboard.down('KeyS');
    ok('who walks away lets go', await wait(() => window.__USE_APP.explore.training.hands.state.held === null, 8000), await state());
    await p.keyboard.up('KeyS');
    await ev(() => window.__USE_APP.explore.training.leave());
  }
  if (part('sea')) {
    await ev(() => { const b = document.querySelector('#stationBar [data-station="rig"]'); if (b) b.click(); });
    await p.waitForTimeout(3000);
    await ev(() => { window.__USE_APP.scene.director.enterWalk({ x: -4.46, y: 7.07, z: 4.57, yaw: -1.57, faceItem: true }); window.__USE_APP.scene.director.walker.pitch = -0.9; document.body.classList.add('walking'); });
    const there = await wait(() => { const at = window.__USE_APP.scene.equipment.place('driller_desk#0'); return at && window.__USE_APP.scene.equipment.shown.some((x) => x.id === 'driller_desk'); }, 60000);
    ok('at sea the same desk stands in the cabin of the rig', there);
    ok('its brake is set while nobody works the hoist', there && (await stands('brake')) > 0.3, await stands('brake'));
    await p.waitForTimeout(2500);
    await shot('sea');
  }
  ok('no errors', errors.length === 0, errors);
  await browser.close();
  console.log(failed ? failed + ' failed' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.message.slice(0, 400)); process.exit(1); });
