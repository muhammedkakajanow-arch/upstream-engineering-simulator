// Browser check of the two environments (ROADMAP 1g.1): the choice, the separate loading, the way
// there and back, failures and memory.   npm run build && node tools/check_environments.cjs [phone|desktop] [shots-dir]
// The three parts can run side by side: PART=switch, PART=quick, PART=failures (default: all).
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..', 'dist');
const parts = (process.env.PART || 'switch,quick,failures').split(',');
const phone = process.argv[2] !== 'desktop', shots = process.argv[3];
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

function serve(faults) {
  const hits = {}, seen = [];
  const srv = http.createServer((q, r) => {
    seen.push(q.url);
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, u === '/' ? 'index.html' : u);
    for (const [name, kind] of Object.entries(faults)) {
      if (!u.includes(name)) continue;
      hits[name] = (hits[name] || 0) + 1;
      const now = typeof kind === 'function' ? kind(hits[name]) : kind;
      if (now === 'stall') return;
      if (now === '404') { r.writeHead(404); r.end(); return; }
      if (now === 'cut') { const b = fs.readFileSync(f); r.writeHead(200, { 'content-length': b.length }); r.write(b.subarray(0, b.length >> 1)); setTimeout(() => r.destroy(), 200); return; }
    }
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'content-length': fs.statSync(f).size, 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(r);
  });
  return new Promise((res) => srv.listen(0, () => res({ url: `http://localhost:${srv.address().port}/`, hits, seen, stop: () => { srv.close(); srv.closeAllConnections(); } })));
}

let failed = 0;
const ok = (name, cond, info) => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc'] });
  async function open(faults = {}, store = {}) {
    const s = await serve(faults);
    const c = await browser.newContext({ viewport: phone ? { width: 360, height: 760 } : { width: 1280, height: 760 }, hasTouch: phone, isMobile: phone });
    const p = await c.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 400)));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 300)); });
    await p.addInitScript((o) => { if (!sessionStorage.getItem('was')) { sessionStorage.setItem('was', '1'); for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v); } }, store);
    const go = () => p.goto(s.url + '?quality=minimal&debug');
    await go();
    const until = (f, ms = 60000, arg) => p.waitForFunction(f, arg, { timeout: ms, polling: 100 }).then(() => true, () => false);
    const shot = async (n) => { if (shots) await p.screenshot({ path: path.join(shots, (phone ? 'phone-' : 'desktop-') + n + '.jpg'), quality: 85, type: 'jpeg' }); };
    const ready = (id) => until((e) => window.__USE_APP && window.__USE_APP.scene.environment === e && window.__USE_APP.scene.isReady() && window.__USE_DIAG.assets === 'ready' && !document.querySelector('[data-start="explore"]').disabled, 90000, id);
    const pick = (id, box = '#homeEnv') => p.click(`${box} [data-environment="${id}"]`);
    const state = () => p.evaluate(() => {
      const vis = (el) => Boolean(el && el.getClientRects().length), A = window.__USE_APP;
      return {
        env: A.environment.get(), stored: localStorage.getItem('use.environment'), lang: document.documentElement.lang, step: document.body.dataset.step,
        pressed: [...document.querySelectorAll('#homeEnv [aria-pressed="true"]')].map((b) => b.dataset.environment).join(),
        title: [...document.querySelectorAll('.home h2, #home h2, h2[data-only]')].filter(vis).map((x) => x.textContent).join('|'),
        starts: [...document.querySelectorAll('[data-start]')].filter(vis).map((b) => b.dataset.start), chip: document.getElementById('xEnv').innerText.trim(),
        markers: document.querySelectorAll('#hotspotLayer button').length, search: vis(document.getElementById('xSearch')), walk: vis(document.getElementById('xWalk')), nav: Boolean(A.scene.nav),
        memory: A.scene.memory, boot: { open: !document.getElementById('boot').hidden && !document.getElementById('boot').classList.contains('gone'), mode: document.getElementById('boot').dataset.mode, text: document.getElementById('boot').innerText, buttons: [...document.querySelectorAll('#bootActions button')].map((x) => x.textContent) },
        wide: document.documentElement.scrollWidth - innerWidth,
      };
    });
    const offshoreFiles = () => s.seen.filter((u) => /offshore/.test(u)), models = () => s.seen.filter((u) => /assets3d\/(models|equipment|props)\//.test(u));
    return { p, s, go, until, shot, ready, pick, state, errors, offshoreFiles, models, end: async () => { await c.close(); s.stop(); } };
  }

  let t, v;
  // --- first start, there and back
  if (parts.includes('switch')) {
  t = await open({}, { 'use.lang': 'ru', 'use.quality': 'low' });
  ok('a new installation starts onshore', await t.ready('onshore'), t.errors);
  v = await t.state();
  ok('Onshore is marked as chosen', v.pressed === 'onshore' && v.env === 'onshore' && v.stored === null, v);
  ok('all onshore activities are offered', ['explore', 'site-tour', 'geology', 'ops', 'console', 'game', 'quiz'].every((x) => v.starts.includes(x)), v.starts);
  ok('nothing of the offshore environment was fetched', t.offshoreFiles().length === 0, t.offshoreFiles());
  ok('the page is not wider than the screen', v.wide <= 0, v.wide);
  const before = v;
  await t.p.waitForTimeout(600);
  await t.shot('home-onshore');
  const got = t.models().length;
  await t.p.evaluate(() => { window.__OLD = new WeakRef(window.__USE_APP.scene.nav); });
  await t.pick('offshore');
  ok('the loading screen names the offshore environment', /Морская буровая/.test((await t.state()).boot.text), (await t.state()).boot);
  ok('the offshore environment opens', await t.ready('offshore'), [t.errors, await t.state()]);
  await t.p.waitForTimeout(700);
  v = await t.state();
  ok('Offshore is marked, remembered and shown', v.pressed === 'offshore' && v.stored === 'offshore' && v.title === 'Морской промысел', v);
  ok('language and quality are untouched', v.lang === 'ru' && await t.p.evaluate(() => localStorage.getItem('use.lang') === 'ru' && localStorage.getItem('use.quality') === 'low'), v);
  ok('only activities that exist offshore are offered', v.starts.join() === 'explore', v.starts);
  ok('no further onshore model was fetched', t.models().length === got, t.models().slice(got));
  ok('the onshore world has left the graphics memory', v.memory.geometries < before.memory.geometries / 10, [before.memory, v.memory]);
  await t.shot('home-offshore');
  ok('nothing keeps the onshore world in memory', await t.p.evaluate(async () => { for (let i = 0; i < 8; i++) { window.gc(); await new Promise((r) => setTimeout(r, 60)); if (!window.__OLD.deref()) return true; } return false; }));
  await t.p.click('[data-start="explore"]');
  await t.p.waitForTimeout(2600);
  v = await t.state();
  ok('the loading notice is gone', await t.p.evaluate(() => document.getElementById('loadChip').hidden && window.__USE_DIAG.load().complete), await t.p.evaluate(() => window.__USE_DIAG.load()));
  ok('exploring offshore: no onshore markers, search or walk', v.step === 'explore' && v.markers === 0 && !v.search && !v.walk && !v.nav && v.chip.toLowerCase() === 'море', v);
  await t.shot('explore-offshore');
  await t.p.click('#xEnv');
  await t.p.waitForTimeout(300);
  await t.shot('settings');
  await t.pick('onshore', '#sheetBody');
  ok('back onshore from the settings', await t.ready('onshore'), [t.errors, await t.state()]);
  await t.until(() => window.__USE_APP.scene.nav);
  await t.p.waitForTimeout(900);
  v = await t.state();
  ok('the mode is kept, and markers, search and walking are back', v.step === 'explore' && v.markers === before.markers && v.search && v.walk && v.nav && v.stored === 'onshore', v);
  ok('nothing piles up in the graphics memory', v.memory.geometries <= before.memory.geometries * 1.1 && v.memory.textures <= before.memory.textures + 4, [before.memory, v.memory]);
  await t.shot('explore-onshore');
  await t.p.evaluate(() => window.__USE_APP.explore.setWalk(true));
  ok('walking works after the way back', await t.until(() => window.__USE_DIAG.explore.walking, 5000), await t.state());
  await t.p.evaluate(() => { window.__USE_APP.explore.openItem('hs-mud-tanks'); });
  ok('a card opens after the way back', await t.until(() => { const s = document.getElementById('sheet'); return !s.hidden && s.dataset.view === 'item'; }, 5000), await t.p.evaluate(() => window.__USE_DIAG.explore));

  await t.p.evaluate(() => window.__USE_APP.explore.reset());

  // --- restart, language
  await t.p.evaluate(() => window.__USE_APP.environment.set('offshore'));
  await t.ready('offshore');
  t.s.seen.length = 0;
  await t.go();
  ok('a restart opens the remembered environment', await t.ready('offshore'), t.errors);
  ok('and fetches no onshore model', t.models().length === 0, t.models());
  await t.p.evaluate(() => window.__USE_APP.i18n.setLang('en'));
  await t.p.waitForTimeout(200);
  v = await t.state();
  ok('the language changes without changing the environment', v.lang === 'en' && v.env === 'offshore' && v.title === 'Offshore field', v);
  ok('no errors', t.errors.length === 0, t.errors);
  await t.end();

  }
  // --- quick changes while loading
  if (parts.includes('quick')) {
  t = await open({}, {});
  await t.until(() => window.__USE_APP);
  await t.p.evaluate(async () => { const e = window.__USE_APP.environment, wait = (ms) => new Promise((r) => setTimeout(r, ms)); e.set('offshore'); await wait(60); e.set('onshore'); await wait(350); e.set('offshore'); await wait(20); e.set('onshore'); });
  ok('changing one\'s mind while loading ends in the last choice', await t.ready('onshore'), [t.errors, await t.state()]);
  v = await t.state();
  ok('with one world on the stage and nothing failed', v.memory.geometries < 260 && await t.p.evaluate(() => window.__USE_DIAG.load().failed.length === 0), v.memory);
  ok('no errors', t.errors.length === 0, t.errors);
  await t.end();

  }
  // --- failures
  if (parts.includes('failures')) {
  t = await open({ 'offshore-': (n) => (n <= 1 ? '404' : null) }, {});
  await t.ready('onshore');
  await t.pick('offshore');
  ok('a failure is explained and can be repeated or left', await t.until(() => document.getElementById('boot').dataset.mode === 'failed', 20000) && (await t.state()).boot.buttons.join() === 'Try again,Open Onshore instead,Continue without 3D', await t.state());
  await t.shot('failed');
  await t.p.click('#bootActions .main');
  ok('trying again succeeds', await t.ready('offshore'), [t.errors, await t.state()]);
  await t.end();
  t = await open({ 'offshore-': '404' }, { 'use.environment': 'offshore' });
  await t.until(() => document.getElementById('boot').dataset.mode === 'failed', 30000);
  await t.p.evaluate(() => [...document.querySelectorAll('#bootActions button')].find((b) => /Onshore/.test(b.textContent)).click());
  ok('Onshore is always reachable', await t.ready('onshore'), [t.errors, await t.state()]);
  await t.end();

  }
  await browser.close();
  console.log(failed ? failed + ' check(s) failed' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
