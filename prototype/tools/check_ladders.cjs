// Climbing ladders on foot (ROADMAP 1h.5): the button at the foot, up, a stop on the way, over the edge, down again.
//   npm run build && npx vite preview --port 4173 &   node tools/check_ladders.cjs [url] [phone|desktop] [en|ru] [shots-dir]
// PART=site|rig|platform does one place, Q=minimal|low|medium the tier. On the phone the stick is pushed, on the wide
// screen the keys are pressed, as somebody would do it.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4173/', phone = (process.argv[3] || 'phone') === 'phone', lang = process.argv[4] || 'en', shots = process.argv[5], part = (n) => !process.env.PART || process.env.PART === n, tier = process.env.Q || 'low';
const TEXT = { en: ['Climb up', 'Climb down'], ru: ['Подняться', 'Спуститься'] }[lang];
// where one comes from, and where the ladder is far away
const PLACES = {
  site: { from: { x: -27.45, y: 0, z: 14.7, yaw: -Math.PI / 2 }, away: { x: -31, y: 0, z: 18, yaw: 0 }, top: 2.77 },
  rig: { from: { x: 40.6, y: 0, z: -28.1, yaw: Math.PI / 2 }, away: { x: 36, y: 0, z: -20, yaw: 0 }, top: 8 },
  platform: { from: { x: -91.2, y: 14, z: 3.4, yaw: 0 }, away: { x: -80, y: 14, z: 21.6, yaw: 0 }, top: 21.4 },
};
let failed = 0;
const ok = (name, cond, info) => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  for (const env of ['onshore', 'offshore']) {
    const here = Object.keys(PLACES).filter((n) => part(n) && (n === 'site') === (env === 'onshore'));
    if (!here.length) continue;
    const c = await browser.newContext({ viewport: phone ? { width: 390, height: 800 } : { width: 900, height: 600 }, reducedMotion: 'reduce', deviceScaleFactor: shots ? 2 : 1, isMobile: phone, hasTouch: phone });
    await c.addInitScript(([l, e]) => { localStorage.setItem('use.lang', l); localStorage.setItem('use.environment', e); }, [lang, env]);
    const p = await c.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
    const ev = (f, a) => p.evaluate(f, a), wait = (f, ms = 20000, a = null) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
    await p.goto(base.replace(/\/?$/, '/') + '?debug&quality=' + tier);
    await p.waitForFunction(() => window.__USE_APP && window.__USE_DIAG.assets === 'ready', null, { timeout: 240000 });
    await ev(() => document.querySelector('[data-start=explore]').click());
    const state = () => ev(() => {
      const D = window.__USE_APP.scene.director, w = D.walker, r = w && w.ride, b = document.getElementById('xPass'), t = document.getElementById('toast');
      return { mode: D.mode, at: w && [w.x, w.y, w.z].map((v) => +v.toFixed(2)), ride: r && { phase: r.phase, s: r.s, rungs: r.rungs }, offer: b.hidden ? null : b.innerText.trim(), inspect: !document.getElementById('xInspect').hidden, toast: t.hidden ? '' : t.innerText,
        own: window.__USE_APP.scene.bodies.some((q) => q.id === 'player') };
    });
    // forward and back, as a person does it
    let held = null;
    const push = async (dir) => {
      if (phone) {
        const s = await p.locator('#stick').boundingBox(), x = s.x + s.width / 2, y = s.y + s.height / 2;
        if (held) await p.mouse.up();
        if (dir) { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y - dir * s.height * 0.3, { steps: 3 }); }
      } else {
        if (held) await p.keyboard.up(held > 0 ? 'KeyW' : 'KeyS');
        if (dir) await p.keyboard.down(dir > 0 ? 'KeyW' : 'KeyS');
      }
      held = dir || null;
    };
    const button = () => ev(() => {
      const box = (id) => { const e = document.getElementById(id); return e && !e.hidden && e.getClientRects().length ? e.getBoundingClientRect() : null; }, hit = (a, b) => b && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1, b = box('xPass');
      return { h: b.height, inside: b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, over: ['xInspect', 'stick', 'exploreBar', 'toast'].filter((id) => hit(b, box(id))) };
    });

    for (const name of here) {
      const { from, away, top } = PLACES[name], say = (t) => `${name}: ${t}`;
      if (env === 'offshore') {
        await wait((s) => window.__USE_APP.scene.stations[s], 200000, name);
        await ev((s) => document.querySelector(`#stationBar [data-station="${s}"]`).click(), name);
        await wait((s) => window.__USE_APP.scene.station === s, 20000, name);
        await p.waitForTimeout(600);
      }
      await wait(() => window.__USE_APP.scene.nav && window.__USE_APP.scene.ladders, 60000);
      const put = (at) => ev((q) => { window.__USE_APP.scene.director.enterWalk({ ...q, faceItem: true }); document.body.classList.add('walking'); }, at);
      const shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}/ladder-${phone ? 'phone' : 'desktop'}-${lang}-${name}-${n}.jpg`, type: 'jpeg', quality: 85 }); };
      await put(away);
      await p.waitForTimeout(700);
      ok(say('no climbing is offered away from the ladder'), !TEXT.includes((await state()).offer), await state()); // a passing member of the crew may offer a talk
      await put(from);
      ok(say('at its foot one is offered to climb up'), await wait((t) => { const b = document.getElementById('xPass'); return !b.hidden && b.innerText.trim() === t; }, 20000, TEXT[0]), await state());
      await wait(() => document.getElementById('toast').hidden, 15000);
      const b = await button();
      ok(say('the button is large enough, inside the picture and free'), b.h >= 43.5 && b.inside && !b.over.length, b);
      await ev(() => window.__USE_APP.scene.director.setThird(true));
      const bodies = tier === 'minimal' ? true : await wait(() => window.__USE_APP.scene.bodies.some((q) => q.id === 'player'), 60000);
      await shot('foot');
      await p.locator('#xPass').click();
      ok(say('the climb begins and the button goes'), await wait(() => window.__USE_APP.scene.director.walker.ride && document.getElementById('xPass').hidden), await state());
      await push(1);
      ok(say('forward goes up'), await wait((h) => { const w = window.__USE_APP.scene.director.walker; return w.ride && w.y > h; }, 60000, from.y + 1), await state());
      await push(0);
      // the hand in the air first goes to its rung; with few pictures per second that takes a while
      let s1 = await state(), s2 = s1;
      for (let k = 0; k < 14; k++) { await p.waitForTimeout(900); s1 = s2; s2 = await state(); if (k && s1.ride && s2.ride && Math.abs(s2.ride.s - s1.ride.s) < 1e-4) break; }
      ok(say('letting go stops on a rung'), s2.ride && s2.ride.phase === 'climb' && Math.abs(s2.ride.s - s1.ride.s) < 0.02 && !s2.offer && !s2.inspect, [s1, s2]);
      ok(say('the figure is seen from behind'), !bodies || tier === 'minimal' || s2.own, s2);
      await shot('up');
      await ev(() => window.__USE_APP.scene.director.setThird(false));
      await p.waitForTimeout(900);
      ok(say('and one sees one\'s own hands'), !bodies || tier === 'minimal' || (await state()).own, await state());
      await shot('own');
      await push(1);
      ok(say('one arrives above'), await wait(() => !window.__USE_APP.scene.director.walker.ride, 90000), await state());
      await push(0);
      await p.waitForTimeout(500);
      const s3 = await state();
      ok(say('on the upper floor'), Math.abs(s3.at[1] - top) < 0.05 && !s3.ride, s3);
      // down again: from where one got off, without turning round
      await ev(() => { const S = window.__USE_APP.scene, l = S.ladders[0]; S.director.enterWalk({ x: l.land[0], y: l.top, z: l.land[1], yaw: Math.atan2(l.out[0], l.out[1]), faceItem: true }); });
      ok(say('above one is offered to climb down'), await wait((t) => { const q = document.getElementById('xPass'); return !q.hidden && q.innerText.trim() === t; }, 20000, TEXT[1]), await state());
      await ev(() => window.__USE_APP.scene.director.setThird(true));
      await shot('top');
      if (phone) await p.locator('#xPass').click(); else await p.keyboard.press('KeyG');
      ok(say('the climb down begins'), await wait(() => window.__USE_APP.scene.director.walker.ride), await state());
      await push(-1);
      ok(say('back goes down to the lower floor'), await wait((y) => { const w = window.__USE_APP.scene.director.walker; return !w.ride && Math.abs(w.y - y) < 0.05; }, 90000, from.y), await state());
      await push(0);
      // leaving in the middle of a climb leaves nothing behind
      await put(from);
      await wait(() => !document.getElementById('xPass').hidden);
      await p.locator('#xPass').click();
      await push(1);
      await wait((h) => window.__USE_APP.scene.director.walker.y > h, 60000, from.y + 0.8);
      await push(0);
      await ev(() => { const d = window.__USE_APP.scene.director; d.leaveWalk(); });
      await p.waitForTimeout(700);
      const s4 = await state();
      ok(say('flying off in the middle of it leaves nothing behind'), s4.mode === 'orbit' && !s4.own && !s4.offer, s4);
      await put(from);
      await p.waitForTimeout(500);
      ok(say('and on foot again one stands on the floor'), Math.abs((await state()).at[1] - from.y) < 0.05 && !(await state()).ride, await state());
      await ev(() => window.__USE_APP.scene.director.setThird(false));
    }
    ok(env + ': no errors on the page', errors.length === 0, errors);
    await c.close();
  }
  await browser.close();
  console.log(failed ? failed + ' checks failed' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + String(e).slice(0, 600)); process.exit(1); });
