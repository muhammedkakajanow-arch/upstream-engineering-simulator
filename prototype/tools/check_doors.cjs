// Doors opened by hand on foot (ROADMAP 1h.5): the button, the hand on the handle, through, shut again, and out by leaning.
//   npm run build && npx vite preview --port 4173 &   node tools/check_doors.cjs [url] [phone|desktop] [en|ru] [shots-dir]
// PART=site|rig|platform does one place, Q=minimal|low|medium the tier. On the phone the stick is pushed, on the wide
// screen the keys are pressed, as somebody would do it.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4173/', phone = (process.argv[3] || 'phone') === 'phone', lang = process.argv[4] || 'en', shots = process.argv[5], part = (n) => !process.env.PART || process.env.PART === n, tier = process.env.Q || 'low';
const TEXT = { en: 'Open the door', ru: 'Открыть дверь' }[lang];
let failed = 0;
const ok = (name, cond, info) => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  for (const env of ['onshore', 'offshore']) {
    const here = ['site', 'rig', 'platform'].filter((n) => part(n) && (n === 'site') === (env === 'onshore'));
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
    const state = (i) => ev((n) => {
      const S = window.__USE_APP.scene, w = S.director.walker, d = S.doors.list[n], b = document.getElementById('xPass');
      return { at: w && [w.x, w.y, w.z, w.yaw].map((v) => +v.toFixed(2)), hands: Boolean(w && w.act), touch: w && w.touch && w.touch.id, phase: d.phase, angle: +d.angle.toFixed(2), offer: b.hidden ? null : b.innerText.trim(), quiet: +S.doors.quiet(w.x, w.y, w.z).toFixed(2) };
    }, i);
    let held = false;
    const forward = async (on) => {
      if (on === held) return;
      held = on;
      if (!phone) { await (on ? p.keyboard.down('KeyW') : p.keyboard.up('KeyW')); return; }
      if (!on) { await p.mouse.up(); return; }
      const s = await p.locator('#stick').boundingBox(), x = s.x + s.width / 2, y = s.y + s.height / 2;
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x, y - s.height * 0.3, { steps: 3 });
    };
    for (const name of here) {
      if (env === 'offshore') {
        await wait((s) => window.__USE_APP.scene.stations[s], 200000, name);
        await ev((s) => document.querySelector(`#stationBar [data-station="${s}"]`).click(), name);
        await wait((s) => window.__USE_APP.scene.station === s, 20000, name);
        await p.waitForTimeout(600);
      }
      await wait(() => window.__USE_APP.scene.nav && window.__USE_APP.scene.doors, 60000);
      const doors = await ev(() => window.__USE_APP.scene.doors.list.map((d) => ({ id: d.id, hinge: d.hinge, out: d.out, along: d.along, leaf: d.leaf })));
      ok(`${name}: it has its doors`, doors.length === { site: 2, rig: 1, platform: 2 }[name], doors);
      for (const [i, d] of doors.entries()) {
        const say = (t) => `${name}, ${d.id}: ${t}`, facing = Math.atan2(d.out[0], d.out[1]); // looking in
        // a metres from the hinge along the leaf, b metres outside
        const spot = (a, b, yaw) => ({ x: d.hinge[0] + d.along[0] * a + d.out[0] * b, y: d.hinge[1], z: d.hinge[2] + d.along[1] * a + d.out[1] * b, yaw });
        const put = (at) => ev((q) => { window.__USE_APP.scene.director.enterWalk({ ...q, faceItem: true }); document.body.classList.add('walking'); }, at);
        const depth = async () => { const s = await state(i); return (s.at[0] - d.hinge[0]) * d.out[0] + (s.at[2] - d.hinge[2]) * d.out[1]; };
        const third = (on) => ev((q) => window.__USE_APP.scene.director.setThird(q), on);
        const shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}/door-${phone ? 'phone' : 'desktop'}-${lang}-${name}-${d.id}-${n}.jpg`, type: 'jpeg', quality: 85 }); };
        const until = (f, ms = 30000) => wait(([n, s]) => { const S = window.__USE_APP.scene, q = S.doors.list[n], w = S.director.walker; return new Function('d', 'w', 'S', 'return ' + s)(q, w, S); }, ms, [i, f]);
        const mid = d.leaf / 2;

        await put(spot(mid, 1.9, facing));
        await until("d.phase === 'shut'");
        await p.waitForTimeout(600);
        ok(say('two steps away nothing is offered, and it is shut'), (await state(i)).offer === null && (await state(i)).phase === 'shut', await state(i));
        await put(spot(mid, 1.0, facing));
        await third(true);
        ok(say('in front of it one is offered to open it'), await wait((t) => { const b = document.getElementById('xPass'); return !b.hidden && b.innerText.trim() === t; }, 20000, TEXT), await state(i));
        await wait(() => document.getElementById('toast').hidden, 15000);
        const b = await ev(() => { const box = (id) => { const e = document.getElementById(id); return e && !e.hidden && e.getClientRects().length ? e.getBoundingClientRect() : null; }, r = box('xPass'), hit = (q) => q && r.left < q.right - 1 && r.right > q.left + 1 && r.top < q.bottom - 1 && r.bottom > q.top + 1; return { h: r.height, inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, over: ['xInspect', 'stick', 'exploreBar', 'toast'].filter((id) => hit(box(id))) }; });
        ok(say('the button is large enough, inside the picture and free'), b.h >= 43.5 && b.inside && !b.over.length, b);
        const leafAt = await ev((n) => { const S = window.__USE_APP.scene; return S.traffic.bodies.get('door-' + S.doors.list[n].id); }, i);
        ok(say('the leaf is something solid'), Boolean(leafAt), leafAt);
        await shot('shut');
        if (phone) await p.locator('#xPass').click(); else await p.keyboard.press('KeyG');
        ok(say('the button goes and the hand comes'), await until("Boolean(w.act && w.act.hands && w.act.hands[1]) && document.getElementById('xPass').hidden"), await state(i));
        ok(say('the hand opens it'), await until("d.phase === 'opening' && d.angle > 0.3"), await state(i));
        await shot('opens');
        ok(say('it opens all the way and the hands are free again'), await until("d.phase === 'open' && !w.act"), await state(i));
        await forward(true);
        const inside = await until(`(w.x - d.hinge[0]) * d.out[0] + (w.z - d.hinge[2]) * d.out[1] < -0.75`);
        await forward(false);
        ok(say('one walks through without touching the wall'), inside, await state(i));
        ok(say('it falls shut behind'), await until("d.phase === 'shut'"), await state(i));
        await shot('inside');
        ok(say('inside it is quieter'), (await state(i)).quiet === 1, await state(i));
        // out again without the button: whoever walks against it opens it
        await third(false);
        await put({ ...spot(mid, -0.75, facing + Math.PI) });
        await p.waitForTimeout(500);
        ok(say('nobody stands outside because of the start'), await depth() < -0.3, await state(i));
        await forward(true);
        const out = await until(`(w.x - d.hinge[0]) * d.out[0] + (w.z - d.hinge[2]) * d.out[1] > 0.35`, 40000);
        await forward(false);
        ok(say('walking against it opens it, and one comes out'), out, await state(i));
        // it waits for whoever stands in the way
        await put(spot(mid, 0.1, facing));
        await until("d.phase === 'open' || d.phase === 'shut'");
        const before = await state(i);
        await p.waitForTimeout(4000);
        ok(say('it does not fall shut on somebody who stands there'), before.phase === 'shut' || (await state(i)).angle > 0.6, [before, await state(i)]);
        await put(spot(mid, 1.9, facing));
        ok(say('and shuts when he has gone'), await until("d.phase === 'shut'"), await state(i));
      }
    }
    ok(`${env}: no errors on the page`, errors.length === 0, errors.slice(0, 5));
    await c.close();
  }
  await browser.close();
  console.log(failed ? `${failed} checks failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
