// Every training lesson in a real browser (ROADMAP 1e.5): starts it, works through it with the
// buttons of the page and looks at the state of the lesson, not at texts.
//   npm run build && npx vite preview --port 4173 &   node tools/check_training.cjs [url] [phone|desktop] [shots-dir]
// Model time is advanced in steps (software graphics are far too slow to wait for it).
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4173/';
const phone = (process.argv[3] || 'phone') === 'phone';
const shots = process.argv[4];
let failed = 0;
const ok = (name, cond, info) => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const p = await browser.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await p.goto(base + '?debug&quality=minimal');
  await p.waitForFunction(() => window.__USE_DIAG && window.__USE_DIAG.assets === 'ready', null, { timeout: 240000 });
  const ev = (f, a) => p.evaluate(f, a);
  await ev(() => document.querySelector('[data-start="ops"]').click());
  const modules = await ev(() => [...document.querySelectorAll('[data-module]')].map((b) => b.dataset.module));
  ok('the start screen leads to all machines', modules.length === 10, modules);
  for (const m of modules) {
    await ev((id) => { window.__USE_APP.explore.training.openMenu(id); }, m);
    const lessons = await ev(() => [...document.querySelectorAll('[data-lesson]')].map((b) => b.dataset.lesson));
    for (const l of lessons) {
      await ev((id) => window.__USE_APP.explore.training.openMenu(id), m);
      await ev((id) => document.querySelector(`[data-lesson="${id}"]`).click(), l);
      const started = await p.waitForFunction((id) => { const t = window.__USE_APP.explore.training; return t.training && t.training.lesson === id && t.view; }, l, { timeout: 90000 }).then(() => true, () => false);
      if (!started) { ok(`${m} · ${l} starts`, false, errors); continue; }
      await p.waitForTimeout(500);
      const r = await ev(async () => {
        const app = window.__USE_APP.explore, T = app.training;
        const pause = () => new Promise((f) => setTimeout(f, 150));
        const forward = (s) => { for (let i = 0; i < s * 10; i++) app.tick(0.1); };
        const click = (id, cmd, arg) => { // the button of a control that sends this command now
          const c = T.view.controls.find((x) => x.actions.some((a) => a.cmd === cmd && (arg === undefined || a.arg === arg)));
          if (!c) return false;
          const i = c.actions.findIndex((a) => a.cmd === cmd && (arg === undefined || a.arg === arg));
          const b = document.querySelectorAll(`[data-control="${c.id}"] .act`)[i];
          if (!b || !b.getClientRects().length) return false;
          b.click();
          return true;
        };
        const mode = T.view.mode, id = T.training.lesson;
        const seen = { labels: 0, clicks: 0, noButton: [] };
        const main = () => document.querySelector('#sheetActions .act.main');
        await pause();
        seen.labels = [...document.querySelectorAll('.part')].filter((e) => e.style.visibility !== 'hidden').length;
        for (let n = 0; n < 420 && T.view && T.view.phase === 'run'; n++) {
          if (mode === 'learn') { forward(25); await pause(); main().click(); seen.clicks += 1; await pause(); continue; }
          if (mode === 'guided') {
            forward(0.3);
            const t = T.training, h = t.helpKey && t.def.module.hints[t.helpKey];
            if (h && h.cmd) { app.syncButtons(); if (click(null, h.cmd, h.arg)) seen.clicks += 1; else seen.noButton.push(h.cmd); }
            if (n % 12 === 0) await pause();
            continue;
          }
          if (mode === 'practice') {
            if (n > 40) break;
            forward(3);
            const all = [...document.querySelectorAll('.ctl .act')];
            all[(n * 7) % all.length].click();
            seen.clicks += 1;
            if (n % 8 === 0) await pause();
            continue;
          }
          // self-check: answer what is asked, hand in, go on; right or wrong does not matter here
          forward(4);
          const opt = [...document.querySelectorAll('[data-option]:enabled')];
          if (opt.length && !opt.some((o) => o.classList.contains('picked'))) { opt[n % opt.length].click(); seen.clicks += 1; await pause(); }
          if (main()) { main().click(); seen.clicks += 1; }
          await pause();
        }
        await pause();
        const v = T.view;
        return { mode, id, phase: v && v.phase, result: v && v.result && { passed: v.result.passed, stars: v.result.stars }, seen, stored: localStorage.getItem('use.ops.progress') };
      });
      const good = r.seen.clicks > 0 && r.seen.noButton.length === 0 && (r.mode === 'practice' || r.phase === 'done') && (r.mode !== 'guided' || (r.result && r.result.passed && r.result.stars === 3));
      ok(`${m} · ${l} (${r.mode}) ${r.phase}${r.result ? ' ' + r.result.stars : ''}, ${r.seen.labels} labels`, good, r);
      if (shots) await p.screenshot({ path: `${shots}/${phone ? 'phone' : 'desktop'}-${m}-${l}.jpg`, quality: 80 });
    }
  }
  const kept = await ev(() => Object.keys(JSON.parse(localStorage.getItem('use.ops.progress')).lessons).length);
  ok('results are kept', kept >= 15, kept);
  // a tap on the machine works the part under the finger
  await ev(() => window.__USE_APP.explore.training.start('mudPump', 'practice', 'hs-mud-pump-1', 3));
  await p.waitForFunction(() => { const t = window.__USE_APP.explore.training; return t.training && t.training.lesson === 'practice' && document.querySelector('.part[data-part="suction_valve"]'); }, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  // on a phone the touch areas of neighbouring dots overlap: each tap must work its own valve
  for (const id of ['suction_valve', 'discharge_valve', 'bleed_valve']) {
    const read = () => ev((q) => window.__USE_APP.explore.training.view.controls.find((c) => c.part === q).valueText, id);
    const at = await ev((q) => { const r = document.querySelector(`.part[data-part="${q}"] i`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id);
    const was = await read();
    await p.mouse.click(at[0], at[1]);
    await ev(() => { for (let i = 0; i < 40; i++) window.__USE_APP.explore.tick(0.1); });
    await p.waitForTimeout(500);
    ok('a tap on the ' + id.replace('_', ' ') + ' in the 3D view turns it', (await read()) !== was, [at, was]);
  }
  await ev(() => document.getElementById('sheetClose').click());
  await p.waitForTimeout(500);
  ok('leaving a lesson brings the site back', await ev(() => !window.__USE_APP.explore.training.running && window.__USE_APP.scene.stage === 'surface' && !window.__USE_APP.scene.ops.running && document.querySelectorAll('.part').length === 0));
  await ev(() => window.__USE_APP.explore.openItem('hs-shaker'));
  ok('a card offers its training', await ev(() => { const b = document.querySelector('#sheetActions .act.main'); b.click(); return document.querySelectorAll('[data-lesson]').length === 4; }));
  ok('no browser errors', errors.length === 0, errors);
  ok('no scene or layer error', await ev(() => !window.__USE_DIAG.sceneError && !window.__USE_DIAG.hotspotError), await ev(() => [window.__USE_DIAG.sceneError, window.__USE_DIAG.hotspotError]));
  await browser.close();
  console.log(failed ? failed + ' check(s) failed' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
