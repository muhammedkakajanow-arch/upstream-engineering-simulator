// Lifting, carrying, handing over and talking to the crew on foot (ROADMAP 1h.5), in the browser.
//   npm run build && npx vite preview --port 4173 &   node tools/check_loads.cjs [url] [phone|desktop] [en|ru] [shots-dir]
// PART=site|rig|platform does one place, ONLY=<id> one thing, Q=minimal|low|medium the tier. The player is set down in
// front of the thing and of the person; between them a few steps are walked with the stick or the keys.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const base = process.argv[2] || 'http://localhost:4173/', phone = (process.argv[3] || 'phone') === 'phone', lang = process.argv[4] || 'en', shots = process.argv[5], part = (n) => !process.env.PART || process.env.PART === n, tier = process.env.Q || 'low', only = process.env.ONLY;
const T = JSON.parse(fs.readFileSync(path.join(__dirname, `../src/i18n/locales/${lang}/talk.json`), 'utf8'));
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
    const ev = (f, a) => p.evaluate(f, a), wait = (f, ms = 30000, a = null) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
    await p.goto(base.replace(/\/?$/, '/') + '?debug&quality=' + tier);
    await p.waitForFunction(() => window.__USE_APP && window.__USE_DIAG.assets === 'ready', null, { timeout: 240000 });
    await ev(() => document.querySelector('[data-start=explore]').click());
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
      await wait(() => window.__USE_APP.scene.nav && window.__USE_APP.scene.loads && window.__USE_APP.scene.traffic, 60000);
      const place = { site: 'site', rig: 'jackup', platform: 'platform' }[name];
      const list = await ev((q) => window.__USE_APP.scene.loads.list.map((d, i) => ({ i, id: d.id, kind: d.kind, who: d.who, at: d.at, place: d.place })).filter((d) => d.place === q), place);
      ok(`${name}: things stand there`, list.length === { site: 3, rig: 2, platform: 2 }[name], list);
      for (const d of list) {
        if (only && d.id !== only) continue;
        const say = (t) => `${d.id}: ${t}`;
        const state = () => ev(({ i, who }) => {
          const S = window.__USE_APP.scene, w = S.director.walker, q = S.loads.list[i], f = S.traffic.people.find((x) => x.id === who), b = document.getElementById('xPass'), t = document.getElementById('toast'), sh = document.getElementById('sheet');
          return { at: w && [w.x, w.y, w.z, w.yaw].map((v) => +v.toFixed(2)), thing: q.at.map((v) => +v.toFixed(2)), held: Boolean(S.loads.held), busy: S.loads.busy, act: w && w.act && w.act.pose, carry: w && w.carry && w.carry.pose, offer: b.hidden ? null : b.innerText.trim(), heed: f && f.heed && f.heed.kind, yaw: f && +f.yaw.toFixed(2), done: q.done, toast: t.hidden ? null : t.innerText, goal: document.getElementById('goalLabel').hidden ? null : document.getElementById('goalLabel').innerText, sheet: sh && !sh.hidden ? sh.innerText.slice(0, 260) : null };
        }, d);
        /** A free place l metres from p, from which one looks at it; the nearest direction that has floor and nobody. */
        const before = (q, l, turn = 0) => ev(([to, far, add]) => {
          const S = window.__USE_APP.scene, W = S.director;
          for (let a = 0; a < 6.3; a += 0.26) {
            const v = a + add, x = to[0] + Math.sin(v) * far, z = to[2] + Math.cos(v) * far;
            W.enterWalk({ x, y: to[1], z, yaw: v, faceItem: true });
            const w = W.walker;
            if (w && Math.hypot(w.x - x, w.z - z) < 0.12 && Math.abs(w.y - to[1]) < 0.3 && !S.traffic.bodies.hit(w.x, w.y, w.z, 0.27, 1.8, 'player')) { document.body.classList.add('walking'); return v; }
          }
          return null;
        }, [q, l, turn]);
        const press = async () => { if (phone) await p.locator('#xPass').click(); else await p.keyboard.press('KeyG'); };
        const offered = (text, ms = 30000) => wait((x) => { const b = document.getElementById('xPass'); return !b.hidden && b.innerText.trim() === x; }, ms, text);
        const until = (f, ms = 40000) => wait(([i, who, s]) => { const S = window.__USE_APP.scene; return new Function('S', 'w', 'd', 'f', 'return ' + s)(S, S.director.walker, S.loads.list[i], S.traffic.people.find((x) => x.id === who)); }, ms, [d.i, d.who, f]);
        const third = (on) => ev((q) => window.__USE_APP.scene.director.setThird(q), on);
        const shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}/load-${phone ? 'phone' : 'desktop'}-${lang}-${d.id}-${n}.jpg`, type: 'jpeg', quality: 85 }); };
        const person = await ev((who) => { const S = window.__USE_APP.scene, f = S.traffic.people.find((x) => x.id === who); return f && [f.pos.x + S.traffic.origin[0], f.pos.y, f.pos.z + S.traffic.origin[1]]; }, d.who);
        ok(say('somebody waits for it'), Boolean(person), d);
        const yaw0 = await ev((id) => { const S = window.__USE_APP.scene, f = S.traffic.people.find((x) => x.id === id); return f.base ?? f.yaw; }, d.who); // where that person looks at work, not where they happen to look just now

        // the person asks for it
        ok(say('one can stand before the person'), await before(person, 1.45) !== null, await state());
        await third(true);
        ok(say('one is offered to talk'), await offered(T.talk), await state());
        const b = await ev(() => { const r = document.getElementById('xPass').getBoundingClientRect(); return { h: r.height, inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; });
        ok(say('the button is large enough and inside the picture'), b.h >= 43.5 && b.inside, b);
        await press();
        ok(say('the person asks for it'), await wait((x) => document.getElementById('sheet').innerText.includes(x), 20000, T.errand[d.id].ask), await state());
        ok(say('and turns to the player'), await until("f.heed && f.heed.kind === 'face' && (f.act === 'desk' || Math.abs(Math.sin((f.yaw - Math.atan2(w.x - f.pos.x - S.traffic.origin[0], w.z - f.pos.z - S.traffic.origin[1])) / 2)) < 0.12)"), await state());
        await p.waitForTimeout(500);
        await shot('asks');
        await third(false);
        await p.waitForTimeout(900);
        await shot('asks-eyes');
        await p.locator('#sheet button', { hasText: T.more }).click();
        ok(say('there is more to hear'), await ev((x) => { const s = document.getElementById('sheet').innerText; return !s.includes(x) && s.length > 60; }, T.errand[d.id].ask), await state());
        await p.locator('#sheetClose').click();
        ok(say('and goes back to work when the talk is over'), await until('!f.heed') && Math.abs((await state()).yaw - yaw0) < 0.05, [yaw0, await state()]);
        ok(say('the way to the thing is shown'), (await state()).goal !== null && (await state()).goal.includes(T.what[d.kind]), await state());

        // lifting it
        ok(say('one can stand before it'), await before(d.at, 1.0) !== null, await state());
        await third(true);
        ok(say('one is offered to pick it up'), await offered(T.take[d.kind]), await state());
        await shot('stands');
        await press();
        ok(say('the hands reach for it'), await until("w.act && w.act.pose === 'lift' && w.act.hands[0]"), await state());
        await until('S.loads.held || S.loads.carrying.t > 0.5');
        await shot('lifts');
        ok(say('it is lifted'), await until("S.loads.held === d && !S.loads.busy && w.carry && !w.act"), await state());
        ok(say('one is told who waits for it'), await wait((x) => document.getElementById('toast').innerText.includes(x), 10000, T.errand[d.id].who), await state());
        ok(say('it hangs clear of the floor beside the body'), await until('d.at[1] - w.y > 0.2 && Math.hypot(d.at[0] - w.x, d.at[2] - w.z) < 0.55'), await state());
        await p.waitForTimeout(700);
        await shot('carried');
        const from = (await state()).at;
        await forward(true);
        await p.waitForTimeout(1500);
        await shot('walks');
        await forward(false);
        const now = await state();
        ok(say('it goes along when one walks'), Math.hypot(now.thing[0] - now.at[0], now.thing[2] - now.at[2]) < 0.6 && now.held, [from, now]);
        await third(false);
        await p.waitForTimeout(500);
        await shot('walks-eyes');

        // down on the floor and up again
        if (await before(d.at, 1.0) !== null) {
          await offered(T.put);
          ok(say('one can put it down anywhere'), (await state()).offer === T.put, await state());
          await press();
          ok(say('it stands on the floor in front of the feet'), await until("!S.loads.held && !S.loads.busy && Math.abs(d.at[1] - w.y) < 0.06") && !(await state()).done, await state());
          await until('!w.act');
          ok(say('and can be taken again'), await offered(T.take[d.kind]), await state());
          await press();
          ok(say('which works'), await until('S.loads.held === d && !S.loads.busy'), await state());
        }

        // both hands full in front of a door
        if (d.id === 'platform-parts') {
          const door = await ev(() => { const q = window.__USE_APP.scene.doors.list.find((x) => x.place !== 'site' && Math.abs(x.hinge[1]) < 1); return q && { id: q.id, hinge: q.hinge, along: q.along, out: q.out, leaf: q.leaf }; });
          await ev((q) => { const a = q.leaf / 2, S = window.__USE_APP.scene; S.director.enterWalk({ x: q.hinge[0] + q.along[0] * a + q.out[0] * 0.95, y: q.hinge[1], z: q.hinge[2] + q.along[1] * a + q.out[1] * 0.95, yaw: Math.atan2(q.out[0], q.out[1]), faceItem: true }); }, door);
          ok(say('at a door one is told that both hands are full'), await wait((x) => document.getElementById('toast').innerText.includes(x), 15000, T.msg.door), [door, await state()]);
          ok(say('and the door is not offered'), (await state()).offer === T.put, await state());
          await forward(true);
          await p.waitForTimeout(2500);
          await forward(false);
          ok(say('and stays shut when one walks against it'), await ev((i) => window.__USE_APP.scene.doors.list.find((x) => x.id === i).phase === 'shut', door.id), await state());
        }

        // whoever leaves in the middle of it leaves it on the floor
        if (d === list[list.length - 1]) {
          await before(d.at, 1.0);
          await p.locator('#xAll').click();
          ok(say('from the whole view it stands on the floor'), await wait((i) => { const S = window.__USE_APP.scene, q = S.loads.list[i]; return S.director.mode !== 'walk' && !S.loads.held && Math.abs(q.at[1] - q.home[1]) < 0.3; }, 30000, d.i), await state());
          await before((await state()).thing, 1.0);
          await offered(T.take[d.kind]);
          await press();
          ok(say('and can be taken from there'), await until('S.loads.held === d && !S.loads.busy'), await state());
        }

        // handing it over
        ok(say('one can stand before the person with it'), await before(person, 1.75) !== null, await state());
        await third(true);
        ok(say('one is offered to hand it over'), await offered(T.give), await state());
        ok(say('the way led here'), await wait((x) => !document.getElementById('goalLabel').hidden && !document.getElementById('goalLabel').innerText.includes(x), 5000, T.what[d.kind]), await state());
        await press();
        ok(say('it is put down there'), await until('!S.loads.held && d.done && Math.hypot(d.at[0] - f.pos.x - S.traffic.origin[0], d.at[2] - f.pos.z - S.traffic.origin[1]) < 2.4'), await state());
        ok(say('the person says thank you'), await wait((x) => document.getElementById('sheet').innerText.includes(x), 20000, T.errand[d.id].thanks), await state());
        await p.waitForTimeout(800);
        await shot('thanks');
        ok(say('nobody is looked for any more'), (await state()).goal === null, await state());
        await p.locator('#sheetClose').click();
        ok(say('and looks it over'), await until("f.heed && f.heed.kind === 'check'"), await state());
        await p.waitForTimeout(2200);
        await shot('checks');
        ok(say('and goes on working'), await until('!f.heed'), await state());
      }
    }
    ok(`${env}: no errors on the page`, errors.length === 0, errors.slice(0, 5));
    await c.close();
  }
  await browser.close();
  console.log(failed ? `${failed} checks failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
