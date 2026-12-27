// What the crew does together (ROADMAP 1h.5e), in the browser: two talk, a helper hands over a spanner, somebody on a
// round stops, somebody carries a box; and the player, who may speak to any of them in the middle of it.
//   npm run build && npx vite preview --port 4173 &   node tools/check_crew.cjs [url] [phone|desktop] [en|ru] [shots-dir]
// PART=site|rig|platform does one place, Q=minimal|low|medium the tier. The waiting before each part is cut short by
// setting the clock of the pair or the place on the round; everything after that runs by itself.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const base = process.argv[2] || 'http://localhost:4173/', phone = (process.argv[3] || 'phone') === 'phone', lang = process.argv[4] || 'en', shots = process.argv[5], part = (n) => !process.env.PART || process.env.PART === n, tier = process.env.Q || 'low';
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
    const ev = (f, a) => p.evaluate(f, a), wait = (f, ms = 60000, a = null) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
    await p.goto(base.replace(/\/?$/, '/') + '?debug&quality=' + tier);
    await p.waitForFunction(() => window.__USE_APP && window.__USE_DIAG.assets === 'ready', null, { timeout: 240000 });
    await ev(() => document.querySelector('[data-start=explore]').click());
    for (const name of here) {
      if (env === 'offshore') {
        await wait((s) => window.__USE_APP.scene.stations[s], 200000, name);
        await ev((s) => document.querySelector(`#stationBar [data-station="${s}"]`).click(), name);
        await wait((s) => window.__USE_APP.scene.station === s, 20000, name);
      }
      ok(`${name}: the crew has something to do together`, await wait(() => { const S = window.__USE_APP.scene; return S.nav && S.loads && S.traffic && S.company; }, 90000), 0);
      const say = (t) => `${name}: ${t}`;
      /** Stands l metres from q (world) in the direction v, looking at it; tries round it for a free floor. */
      const before = (q, l, v = 0) => ev(([to, far, add]) => {
        const S = window.__USE_APP.scene, W = S.director;
        for (let a = 0; a < 6.3; a += 0.26) {
          const u = add + (Math.round(a / 0.26) % 2 ? 1 : -1) * Math.ceil(a / 0.52) * 0.26, x = to[0] + Math.sin(u) * far, z = to[2] + Math.cos(u) * far;
          W.enterWalk({ x, y: to[1], z, yaw: u, faceItem: true });
          const w = W.walker;
          if (w && Math.hypot(w.x - x, w.z - z) < 0.12 && Math.abs(w.y - to[1]) < 0.3 && !S.traffic.bodies.hit(w.x, w.y, w.z, 0.27, 1.8, 'player')) { document.body.classList.add('walking'); W.setThird(false); return u; }
        }
        return null;
      }, [q, l, v]);
      const shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}/crew-${phone ? 'phone' : 'desktop'}-${lang}-${name}-${n}.jpg`, type: 'jpeg', quality: 86 }); };
      const at = (who) => ev((id) => { const S = window.__USE_APP.scene, f = S.traffic.people.find((x) => x.id === id); return [f.pos.x + S.traffic.origin[0], f.pos.y, f.pos.z + S.traffic.origin[1]]; }, who);
      // every picture is looked at: who speaks, who holds the spanner, how far things and people move
      await ev(() => {
        const S = window.__USE_APP.scene, C = S.company, R = window.__crew = { on: true, n: 0, talk: C.pairs.map(() => ({ a: 0, b: 0, both: 0, off: 0, seen: 0 })), tool: C.pairs.map(() => []), stops: C.rounds.map(() => []), jump: 0, throw: 0, far: 0, held: 0 };
        let was = null, last = performance.now();
        const look = () => {
          if (!R.on) return;
          requestAnimationFrame(look);
          if (window.__USE_APP.scene.company !== C) return;
          R.n += 1;
          const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now;
          C.pairs.forEach((P, i) => {
            const { a, b } = P, q = R.talk[i];
            if (a.duty && a.duty.kind === 'talk') { q.seen += 1; const [x, y] = [a.duty.speaks, b.duty && b.duty.speaks]; q.a += x ? 1 : 0; q.b += y ? 1 : 0; q.both += x && y ? 1 : 0; if (P.t > 2.5) for (const [f, g] of [[a, b], [b, a]]) if (f.act !== 'desk') { const v = Math.atan2(g.pos.x - f.pos.x, g.pos.z - f.pos.z) - f.yaw; q.off = Math.max(q.off, Math.abs(Math.atan2(Math.sin(v), Math.cos(v)))); } }
            if (P.kind === 'pass') { const has = (f) => f.duty && (f.duty.tools || []).includes('wrench'), h = has(a) && has(b) ? 'both' : has(b) ? 'b' : has(a) || !a.duty ? 'a' : 'box', l = R.tool[i]; if (l[l.length - 1] !== h) l.push(h); }
          });
          C.rounds.forEach((r, i) => { const s = r.stay && r.stay.now, k = s && (s.act || (s.put ? 'put' : 'take')), l = R.stops[i]; if (k && l[l.length - 1] !== k) l.push(k); });
          const all = [...C.rounds.map((r) => [r.p.pos.x, r.p.pos.y, r.p.pos.z]), ...C.things.map((d) => [...d.at])];
          if (was) all.forEach((q, i) => { const l = Math.hypot(...q.map((v, k) => v - was[i][k])); if (i < C.rounds.length) R.jump = Math.max(R.jump, l); else R.throw = Math.max(R.throw, l); });
          was = all;
          for (const r of C.rounds) { const d = r.carrying.held; if (!d || r.carrying.job) continue; R.held += 1; R.far = Math.max(R.far, Math.hypot(d.at[0] - r.p.pos.x - S.traffic.origin[0], d.at[2] - r.p.pos.z - S.traffic.origin[1])); }
        };
        look();
      });
      const plan = await ev(() => { const C = window.__USE_APP.scene.company; return { pairs: C.pairs.map((P) => ({ kind: P.kind, a: P.a.id, b: P.b.id })), rounds: C.rounds.map((r) => ({ who: r.p.id, stops: r.stops.map((s) => ({ act: s.act || null, moves: s.moves || null, with: s.with || null, sets: Boolean(s.sets), dist: s.dist })) })) }; });

      // two who talk
      const i = plan.pairs.findIndex((P) => P.kind === 'talk'), j = plan.pairs.findIndex((P) => P.kind === 'pass'), two = plan.pairs[i], work = plan.pairs[j];
      const a = await at(two.a), b = await at(two.b), mid = a.map((v, k) => (v + b[k]) / 2), side = Math.atan2(b[0] - a[0], b[2] - a[2]) + Math.PI / 2;
      ok(say('one can stand beside the two who talk'), (await before(mid, 2.1, side)) !== null || (await before(mid, 2.1, side + Math.PI)) !== null || (await before(mid, 1.6, side)) !== null, mid);
      await ev((k) => { const P = window.__USE_APP.scene.company.pairs[k]; P.on = false; P.t = P.work - 0.5; }, i);
      ok(say('they begin to talk'), await wait((k) => { const { a, b } = window.__USE_APP.scene.company.pairs[k]; return a.duty && b.duty && a.duty.kind === 'talk'; }, 30000, i), 0);
      ok(say('one speaks, then the other'), await wait((k) => { const q = window.__crew.talk[k]; return q.a > 3 && q.b > 3; }, 120000, i), await ev((k) => window.__crew.talk[k], i));
      await shot('talk');
      const q = await ev((k) => window.__crew.talk[k], i);
      ok(say('never both at once, and they look at each other'), q.both === 0 && q.off < 0.2, q);
      if (tier !== 'minimal') ok(say('the bodies talk, too'), await wait(([x, y]) => window.__USE_APP.scene.bodies.some((f) => (f.id === x || f.id === y) && f.pose === 'talk'), 60000, [two.a, two.b]), await ev(() => window.__USE_APP.scene.bodies));

      // the player speaks to one of them in the middle of it
      ok(say('one can stand before the one'), (await before(b, 1.15, Math.atan2(mid[0] - b[0], mid[2] - b[2]) + 1.2)) !== null, b);
      await ev((k) => { const P = window.__USE_APP.scene.company.pairs[k]; P.on = true; P.t = 1; }, i);
      ok(say('"Talk" is offered while they talk'), await wait((x) => { const e = document.getElementById('xPass'); return !e.hidden && e.innerText.trim() === x; }, 30000, T.talk), await ev(() => document.getElementById('xPass').innerText));
      ok(say('no offer lies on another one'), await ev(() => { const r = [...document.querySelectorAll('.inspect:not([hidden])')].map((e) => e.getBoundingClientRect()); return r.every((a, i) => r.every((b, j) => i === j || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5)); }), await ev(() => [...document.querySelectorAll('.inspect:not([hidden])')].map((e) => [e.id, e.getBoundingClientRect().top, e.getBoundingClientRect().bottom])));
      if (phone) await p.locator('#xPass').click(); else await p.keyboard.press('KeyG');
      ok(say('whoever is spoken to answers'), await wait(() => { const e = document.querySelector('#sheet .speech'); return e && e.innerText.length > 20; }, 20000), 0);
      ok(say('the other one goes back to work'), await wait((k) => { const { a, b } = window.__USE_APP.scene.company.pairs[k], o = a.heed ? b : a; return Boolean(a.heed || b.heed) && !a.duty && !b.duty && Math.abs(Math.atan2(Math.sin(o.yaw - o.base), Math.cos(o.yaw - o.base))) < 0.05; }, 40000, i), await ev((k) => { const { a, b } = window.__USE_APP.scene.company.pairs[k]; return [a.yaw, a.base, b.yaw, b.base, a.duty, b.duty]; }, i));
      await shot('answer');
      await ev(() => document.getElementById('sheetClose').click());
      ok(say('and so does the first after the talk'), await wait((k) => { const P = window.__USE_APP.scene.company.pairs[k]; return [P.a, P.b].every((o) => !o.heed && Math.abs(Math.atan2(Math.sin(o.yaw - o.base), Math.cos(o.yaw - o.base))) < 0.05); }, 40000, i), await ev((k) => { const { a, b } = window.__USE_APP.scene.company.pairs[k]; return [a.yaw, a.base, b.yaw, b.base]; }, i));

      // the spanner
      const m = await at(work.a), n = await at(work.b), between = m.map((v, k) => (v + n[k]) / 2), beside = Math.atan2(n[0] - m[0], n[2] - m[2]) - Math.PI / 2;
      ok(say('one can stand beside mechanic and helper'), (await before(between, 2.2, beside)) !== null || (await before(between, 1.7, beside)) !== null, between);
      await ev((k) => { const P = window.__USE_APP.scene.company.pairs[k]; window.__crew.tool[k] = []; P.t = P.work - 0.3; }, j);
      if (shots) { await wait((k) => window.__crew.tool[k].includes('b'), 60000, j); await shot('gives'); await wait((k) => { const P = window.__USE_APP.scene.company.pairs[k]; return P.b.duty && P.b.duty.pose === 'squat'; }, 60000, j); await shot('box'); }
      ok(say('the spanner goes to the helper, into the box, and another one comes back'), await wait((k) => /a,b,box,b,a/.test(window.__crew.tool[k].join()), 120000, j), await ev((k) => window.__crew.tool[k], j));
      ok(say('nobody ever holds two'), !(await ev((k) => window.__crew.tool[k].includes('both'), j)), 0);
      ok(say('both are at work again'), await wait((k) => { const { a, b } = window.__USE_APP.scene.company.pairs[k]; return !a.duty && b.duty && b.duty.kind === 'watch' && Math.abs(Math.atan2(Math.sin(a.yaw - a.base), Math.cos(a.yaw - a.base))) < 0.05; }, 40000, j), 0);
      ok(say('the box of the crew is not offered to the player'), await ev(() => { const S = window.__USE_APP.scene; return S.loads.others.length > 0 && !S.loads.list.some((d) => S.loads.others.includes(d)); }), 0);

      // rounds: everybody gets to the next stop
      for (const [r, { who, stops }] of plan.rounds.entries()) for (const [k, s] of stops.entries()) {
        const what = s.moves ? 'carries the box on or takes it' : s.with ? 'stops to talk' : s.act + (s.sets ? ', the toolbox beside' : '');
        await ev(([r, k]) => { // a metre before the stop, standing on the round
          const S = window.__USE_APP.scene, R = S.company.rounds[r], P = R.p, s = R.stops[k], to = s.dist - 1.2, L = R.length;
          if (R.stay) return;
          let l = P.dist - (P.dist % L) + to; while (l < P.dist) l += L;
          let left = ((to % L) + L) % L, i = 0;
          for (; ; i = (i + 1) % P.route.length) { const [x, z] = P.route[i], [u, v] = P.route[(i + 1) % P.route.length], d = Math.hypot(u - x, v - z); if (left <= d) { P.pos.x = x + ((u - x) * left) / d; P.pos.z = z + ((v - z) * left) / d; break; } left -= d; }
          P.dist = l; R.passed = l; window.__crew.stops[r] = []; window.__crew.jump = window.__crew.throw = 0;
        }, [r, k]);
        await p.waitForTimeout(300);
        await ev(() => { window.__crew.jump = window.__crew.throw = 0; });
        const kinds = s.moves ? ['take', 'put'] : s.sets ? ['put', s.act, 'take'] : [s.act || 'talk'];
        const hit = await wait(([r, l, any]) => { const g = window.__crew.stops[r]; return any ? l.some((x) => g.includes(x)) : l.every((x) => g.includes(x)); }, 120000, [r, kinds, Boolean(s.moves)]);
        const info = await ev((r) => { const R = window.__USE_APP.scene.company.rounds[r]; return { did: window.__crew.stops[r], at: R.p.pos, dist: R.p.dist, stay: R.stay && { t: R.stay.t, off: R.stay.off }, heed: R.p.heed }; }, r);
        ok(say(`${who}: ${what}`), hit, info);
        ok(say(`${who}: and walks on`), await wait((r) => { const R = window.__USE_APP.scene.company.rounds[r]; return !R.stay && R.p.go > 0.4; }, 90000, r), info);
      }
      const R = await ev(() => { const { jump, throw: thrown, far, held, n } = window.__crew; return { jump, thrown, far, held, n }; });
      ok(say('nobody and nothing jumps'), R.jump < 0.5 && R.thrown < 0.5, R);
      if (plan.rounds.some((r) => r.stops.some((s) => s.moves || s.sets))) ok(say('what is carried stays in the hands'), R.held > 5 && R.far < 0.75, R);
      await ev(() => { window.__crew.on = false; });
    }
    ok(env + ': no errors on the page', errors.length === 0, errors);
    await c.close();
  }
  await browser.close();
  console.log(failed ? failed + ' failed' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
