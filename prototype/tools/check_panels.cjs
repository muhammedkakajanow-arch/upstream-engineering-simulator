// Lessons at the panels of the machines, worked with one's own hands in a real browser (ROADMAP 1h.7b and later): always the button that the step asks for.
//   npm run build && npx vite preview --port 4173 &   node tools/check_panels.cjs [url] [phone|desktop] [en|ru] [shots-dir]
// PART=<module> does the lessons of one module, Q=minimal|low|medium the tier, ONLY=<lesson>|free one lesson or the free practice, so that they can run side by side. The hands need real time, some minutes with software graphics.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4173/', phone = (process.argv[3] || 'phone') === 'phone', lang = process.argv[4] || 'en', shots = process.argv[5], tier = process.env.Q || 'low';
// module, machine one begins at, guided lesson, controls that must have been used, how often a button leads to a place farther than five meters; free: buttons in the free practice and what they must do
const LESSONS = [
  ['solids', 'hs-hydrocyclones', 'chain', ['start1', 'start2', 'start', 'feed_valve'], 1],
  ['solids', 'hs-centrifuge', 'stop', ['feed_valve', 'stop', 'stop2', 'stop1'], 1],
  ['tanks', 'hs-mud-tanks', 'drawThree', ['start3', 'suction3', 'suction1', 'equalizer12', 'equalizer23'], 3],
  ['shaker', 'hs-shaker', 'setUp', ['screen_fine', 'start', 'feed', 'angle'], 0],
  ['hopper', 'hs-mixing-hopper', 'heavier', ['mask', 'start', 'gate', 'sack_barite', 'cup', 'stop'], 0],
  ['hopper', 'hs-mixing-hopper', 'thicker', ['shake', 'sack_clay', 'cup', 'gate', 'stop'], 0],
  ['hopper', 'hs-mixing-hopper', 'blocked', ['gate', 'stop'], 0],
  ['closing', 'hs-bop-accumulator', 'ready', ['bank', 'electric', 'air', 'lever_pipe', 'cover'], 0],
  ['closing', 'hs-bop-accumulator', 'dark', ['electric', 'air', 'lever_annular', 'lever_pipe'], 0],
  ['manifold', 'hs-choke-manifold', 'lineUp', ['valve6', 'valve4', 'valve5', 'valve8', 'valve7', 'narrower'], 1],
  ['manifold', 'hs-choke-manifold', 'swap', ['wider', 'choke_hand', 'valve3', 'valve1', 'valve2', 'valve5', 'valve4', 'valve6'], 2],
  ['power', 'hs-vfd-house', 'join', ['startB', 'trimB', 'switchB'], 0],
  ['power', 'hs-vfd-house', 'dark', ['lights', 'pumps', 'top'], 0],
  // the wheel of the choke stands at the tree, everything else at the panel
  ['wells', 'hs-pf-well-panel', 'start', ['pump', 'main', 'deep', 'master', 'inject', 'choke', 'wing'], 4],
  ['wells', 'hs-pf-well-panel', 'test', ['test', 'main'], 0],
  ['wells', 'hs-pf-well-panel', 'stop', ['wing', 'master', 'choke', 'main'], 2],
  ['wells', 'hs-pf-well-panel', 'after', ['main', 'reset', 'choke', 'master', 'wing'], 4],
  ['separator', 'hs-pf-test-separator', 'start', ['gas', 'inlet_open', 'well_open', 'oil', 'water'], 0],
  ['separator', 'hs-pf-test-separator', 'stop', ['stop', 'release', 'reset', 'inlet_open', 'well_open'], 0],
  ['export', 'hs-pf-export-pumps', 'start', ['suctionB', 'ventB', 'startB', 'outletB'], 0],
  ['export', 'hs-pf-export-pumps', 'change', ['startB', 'outletB', 'outletA', 'stopA'], 0],
  ['export', 'hs-pf-export-pumps', 'trust', ['meter'], 1],
  ['compressor', 'hs-pf-compressors', 'start', ['pump', 'back', 'start', 'outlet'], 0],
  ['compressor', 'hs-pf-compressors', 'stop', ['back', 'outlet', 'stop', 'pump'], 0],
  ['compressor', 'hs-pf-compressors', 'after', ['ack', 'drain', 'reset', 'start', 'back'], 0],
  ['safety', 'hs-pf-control', 'leak', ['quiet', 'siren', 'stop', 'vent', 'reset'], 0],
  ['safety', 'hs-pf-control', 'fire', ['quiet', 'start', 'vent', 'water', 'end', 'siren', 'reset'], 4], // up and down: the fire pump stands one deck lower
  ['muster', 'hs-pf-lifeboats', 'count', ['count', 'report'], 0],
  ['helideck', 'hs-pf-helideck', 'ready', ['crane', 'sweep', 'posts', 'foam', 'wind', 'red', 'clear'], 0],
  ['helideck', 'hs-pf-helideck', 'people', ['chocks', 'out', 'in', 'clear'], 0],
  ['muster', 'hs-pf-lifeboats', 'drill', ['gripe1', 'gripe2', 'brake', 'hoist'], 2], // twice from the strap at the bow to the one at the stern
].filter((x) => (!process.env.PART || process.env.PART === x[0]) && (!process.env.ONLY || process.env.ONLY === x[2]));
const AT_SEA = ['wells', 'separator', 'export', 'compressor', 'safety', 'muster', 'helideck'];
const FREE = {
  solids: { item: 'hs-hydrocyclones', steps: [['start1', '', 'pump1', true], ['lever1', '+', 'apexStep1', 2], ['start1', '', 'pump1', true], ['stop1', '', 'pump1', false], ['place1'], ['start', '', 'motor', true], ['feed_valve', '', 'feed', false], ['place0'], ['start2', '', 'pump2', true]] },
  tanks: { item: 'hs-mud-tanks', steps: [['stop2', '', 'agitator2', false], ['start2', '', 'agitator2', true], ['pump_start', '', 'pump', true], ['suction2', '', 'suctionOpen2', true], ['place3'], ['equalizer12', '', 'eqOpen12', true], ['place2'], ['suction1', '', 'suctionOpen1', false], ['place3'], ['place0'], ['place4'], ['equalizer23', '', 'eqOpen23', true], ['place1'], ['suction3', '', 'suctionOpen3', true]] },
  power: { item: 'hs-vfd-house', steps: [['startB', '', 'runB', true], ['trimB', '+', 'trimB', 1], ['stopB', '', 'runB', false], ['place1'], ['lights', '', 'lights', false], ['lights', '', 'lights', true], ['pumps', '−', 'pumps', 1], ['top', '', 'top', false], ['place0']] },
  // a switch goes straight to the place that is chosen; the button that stops everything stays in until somebody pulls it out
  separator: { item: 'hs-pf-test-separator', steps: [['oil', 'half', 'oilMode', 'half'], ['oil', 'auto', 'oilMode', 'auto'], ['narrower', '', 'chokeStep', 1], ['wider', '', 'chokeStep', 2], ['test', '', 'test', true], ['stop', '', 'button', true], ['release', '', 'button', false], ['well_shut', '', 'wellOpen', false]] },
  // the second way open first; the button shuts all three valves, and its cause must go before the panel lets go
  wells: { item: 'hs-pf-wells', steps: [['test', '', 'testOpen', true], ['main', '', 'mainOpen', false], ['inject', '', 'inject', true], ['place1'], ['choke', '−', 'choke', 2], ['place0'], ['wing', '', 'wingOpen', false], ['stop', '', 'button', true], ['release', '', 'button', false], ['reset', '', 'holds', false], ['deep', '', 'deepOpen', true], ['pump', '', 'pump', false]] },
  // the same controls stand at both pumps: each works its own
  export: { item: 'hs-pf-export-pumps', steps: [['outletA', '−', 'outA', 2], ['place1'], ['suctionB', '', 'suctionOpenB', true], ['ventB', '', 'ventOpenB', true], ['ventB', '', 'ventOpenB', false], ['startB', '', 'runB', true], ['stopB', '', 'runB', false], ['place0'], ['outletA', '+', 'outA', 3], ['place2'], ['meter', 'compare', 'meter', 'compare']] },
  // the line back first: with a shut outlet the protection would open it by itself
  compressor: { item: 'hs-pf-compressors', steps: [['back', '+', 'back', 1], ['back', '+', 'back', 2], ['back', '+', 'back', 3], ['fan', '', 'fan', true], ['outlet', '', 'outletOpen', false], ['stop', '', 'run', false], ['place1'], ['drain', '', 'drainOpen', true], ['drain', '', 'drainOpen', false], ['place0'], ['pump', '', 'pump', false]] },
  safety: { item: 'hs-pf-control', steps: [['siren', '', 'siren', true], ['siren', '', 'siren', false], ['stop', '', 'plantOn', false], ['vent', '', 'ventOpen', true], ['place1'], ['start', '', 'pumpOn', true], ['place0'], ['place2'], ['lever', '', 'waterOpen', true], ['place0']] },
  muster: { item: 'hs-pf-lifeboats', steps: [['sound', '', 'gather', true], ['count', '', 'fresh', true], ['call', '', 'calls', 1], ['count', '', 'counts', 2], ['report', 'all', 'said', 'all'], ['place1'], ['place2'], ['gripe1', '', 'gripe1', false]] },
  helideck: { item: 'hs-pf-helideck', steps: [['red', '', 'red', true], ['red', '', 'red', false], ['wind', 'left', 'told', 'left'], ['posts', '', 'toPosts', true], ['crane', '', 'asked', true], ['place1'], ['foam', '', 'foam', true], ['place0'], ['no', '', 'said', 'no']] },
  // the sack goes along with both hands to the opening
  hopper: { item: 'hs-mixing-hopper', steps: [['mask', '', 'worn', true], ['start', '', 'pump', true], ['gate', '+', 'gateStep', 1], ['sack_clay', '', 'clays', 1], ['shake', '', 'shakes', 1], ['water', '', 'water', true], ['water', '', 'water', false], ['place1'], ['place2'], ['cup', '', 'samples', 1], ['place0'], ['gate', '−', 'gateStep', 0], ['stop', '', 'pump', false]] },
  shaker: { item: 'hs-shaker', steps: [['screen_fine', '', 'screen', 'fine'], ['start', '', 'motor', true], ['feed', '+', 'feedStep', 1], ['angle', '−', 'tiltStep', 0], ['stop', '', 'motor', false]] },
  // the lever under the cover gives way only when the cover is up; the empty hole of the free practice takes the blind rams
  closing: { item: 'hs-bop-accumulator', steps: [['cover', '', 'cover', false], ['lever_blind', '▶', 'blindRamsLever', 1], ['lever_annular', '▶', 'annularLever', 1], ['electric', '', 'electric', false], ['bank', '', 'bank', false], ['bank', '', 'bank', true], ['lever_blind', '◀', 'blindRamsLever', -1], ['cover', '', 'cover', true]] },
  manifold: { item: 'hs-choke-manifold', steps: [['valve3', '', 'open3', true], ['choke_hand', '+', 'handStep', 3], ['valve8', '', 'open8', true], ['place1'], ['valve6', '', 'open6', false], ['place2'], ['valve9', '', 'open9', true], ['place1'], ['place0'], ['place3'], ['narrower', '', 'farStep', 1]] },
};
let failed = 0;
const ok = (name, cond, info) => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };

(async () => {
  for (const place of ['onshore', 'offshore']) { const here = (m) => AT_SEA.includes(m) === (place === 'offshore'); await at(place, LESSONS.filter((x) => here(x[0])), Object.entries(FREE).filter(([m]) => here(m) && (!process.env.PART || process.env.PART === m) && (!process.env.ONLY || process.env.ONLY === 'free'))); }
  console.log(failed ? failed + ' failed' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.message.slice(0, 400)); process.exit(1); });

async function at(place, lessons, practice) {
  if (!practice.length && !lessons.length) return;
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const c = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1100, height: 700 }, reducedMotion: 'reduce', deviceScaleFactor: shots ? Number(process.env.DPR || 2) : 1, isMobile: phone, hasTouch: phone });
  await c.addInitScript(([l, e]) => { localStorage.setItem('use.lang', l); localStorage.setItem('use.environment', e); }, [lang, place]);
  const p = await c.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await p.goto(base.replace(/\/?$/, '/') + '?debug&quality=' + tier);
  await p.waitForFunction(() => window.__USE_APP && window.__USE_DIAG.assets === 'ready', null, { timeout: 400000 });
  const ev = (f, a) => p.evaluate(f, a), wait = (f, ms = 20000, a = null) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
  let n = 0;
  const shot = async (name) => { if (shots) await p.screenshot({ path: `${shots}/panel-${phone ? 'phone' : 'desktop'}-${lang}-${String(n++).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 85 }); };
  const state = () => ev(() => {
    const T = window.__USE_APP.explore.training, w = window.__USE_APP.scene.director.walker;
    return { foot: T.onFoot, lesson: T.training && T.training.lesson, step: T.view && T.view.step && T.view.step.index, phase: T.view && T.view.phase, help: T.training && T.training.helpKey, hands: T.hands.state, toast: document.getElementById('toast').hidden ? '' : document.getElementById('toast').innerText,
      bar: [...document.querySelectorAll('#handBar button')].map((b) => [b.dataset.hand, b.dataset.way || '', b.classList.contains('main')]), at: w && [w.x, w.y, w.z], look: w && [w.yaw, w.pitch] };
  });
  const machine = (k) => ev((x) => window.__USE_APP.explore.training.view.machine[x], k);
  const free = async () => { await wait(() => !window.__USE_APP.explore.training.hands.busy, 25000); return wait(() => !document.getElementById('handBar').hidden && document.querySelector('#handBar button'), 3000); };
  const press = (id, way = '') => ev(([x, y]) => { const b = document.querySelector(`#handBar [data-hand="${x}"]${y ? `[data-way="${y}"]` : ''}`); if (b) b.click(); return Boolean(b); }, [id, way]);
  const begin = async (module, item, lesson) => {
    await ev(([m, i]) => window.__USE_APP.explore.training.openMenu(m, i), [module, item]);
    await ev(() => document.querySelector('[data-how="byHand"]').click());
    await ev((l) => document.querySelector(`[data-lesson="${l}"]`).click(), lesson);
    const here = await wait(() => window.__USE_APP.explore.training.onFoot && window.__USE_APP.explore.training.view, 60000);
    await p.waitForTimeout(900);
    return here;
  };
  await ev(() => document.querySelector('[data-start=explore]').click());
  await p.waitForTimeout(400);
  for (const [module, item, lesson, must, far] of lessons) {
    ok(`${module} ${lesson}: begins on foot`, await begin(module, item, lesson), await state());
    await shot(lesson);
    const did = new Set(), from = (await state()).at;
    let s = null, went = 0, last = null;
    for (const end = Date.now() + 420000; Date.now() < end;) {
      s = await state();
      if (s.phase === 'done' || !s.foot) break;
      const main = s.bar.find((b) => b[2] && b[0] === s.hands.goal);
      if (!main) { await p.waitForTimeout(300); continue; }
      await press(main[0], main[1]);
      did.add(main[0]);
      await p.waitForTimeout(500);
      await free();
      const now = (await state()).at;
      if (Math.hypot(now[0] - s.at[0], now[2] - s.at[2]) > 5) went += 1;
      if (last !== main[0]) await shot(lesson + '-' + main[0]);
      last = main[0];
    }
    ok('it was done with the controls on the machines', must.every((x) => did.has(x)), [[...did], s]);
    ok(`buttons lead to places farther off: ${far}`, went === far, [went, from, s.at]);
    ok('at the end the result opens', await wait(() => !document.getElementById('sheet').hidden && window.__USE_APP.explore.training.view && window.__USE_APP.explore.training.view.phase === 'done', 40000), s);
    await ev(() => window.__USE_APP.explore.training.leave());
  }
  for (const [module, { item, steps }] of practice) {
    ok(`${module}: free practice begins`, await begin(module, item, 'practice'), await state());
    if (phone) ok('nothing lies on the stick, and all buttons are large enough', await ev(() => { const st = document.getElementById('stick').getBoundingClientRect(); return [...document.querySelectorAll('#handBar button')].every((b) => { const r = b.getBoundingClientRect(); return r.height >= 40 && r.width >= 40 && (r.bottom <= st.top || r.top >= st.bottom || r.left >= st.right || r.right <= st.left); }); }), (await state()).bar);
    for (const [id, way, field, want] of steps) {
      const before = await state();
      if (id.startsWith('place')) {
        ok(`there is a way to ${id}`, await press(id), before.bar);
        await p.waitForTimeout(900);
        await free();
        const now = await state();
        ok('and one stands there, in front of the panel', Math.hypot(now.at[0] - before.at[0], now.at[2] - before.at[2]) > 0.25 && now.bar.length > 0, now);
        await shot('at-' + id);
        continue;
      }
      // a hand that is still on its way back refuses the next work: ask again until it is free
      await wait(([x, w]) => { const T = window.__USE_APP.explore.training; return Boolean(document.querySelector(`#handBar [data-hand="${x}"]${w ? `[data-way="${w}"]` : ''}`)) || T.hands.use(x, Boolean(w)); }, 25000, [id, way]);
      await wait(([x, w]) => !window.__USE_APP.explore.training.hands.busy && document.querySelector(`#handBar [data-hand="${x}"]${w ? `[data-way="${w}"]` : ''}`), 15000, [id, way]);
      // people who still come make some buttons wait, and a hand on its way back does not hear: press again as long as nothing happened
      for (const end = Date.now() + 90000; (await machine(field)) !== want && Date.now() < end;) { const pressed = await press(id, way); await p.waitForTimeout(pressed ? 400 : 1500); await free(); if (pressed && await wait(([k, x]) => window.__USE_APP.explore.training.view.machine[k] === x, 4000, [field, want])) break; }
      await shot('free-' + id);
      ok(`${id}${way}: ${field} is ${want}`, await wait(([k, x]) => window.__USE_APP.explore.training.view.machine[k] === x, 8000, [field, want]), [await machine(field), await state()]);
    }
    await ev(() => window.__USE_APP.explore.training.leave());
  }
  ok('no errors', errors.length === 0, errors);
  await browser.close();
}
