// End-to-end check of the start-up (ROADMAP 1e.1): serves dist/ itself, breaks single downloads on
// purpose and takes the graphics context away.   npm run build && node tools/check_startup.cjs [shots-dir]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..', process.env.USE_DIST || 'dist'); // USE_DIST: another build, relative to prototype/
const shots = process.argv[2];
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

function serve(faults) {
  const hits = {};
  const srv = http.createServer((q, r) => {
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
    r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'content-length': fs.statSync(f).size, 'cache-control': 'no-store',
      // a strict page: nothing from outside, no program text made at run time (tools/basis_plain.mjs)
      ...(f.endsWith('.html') && { 'content-security-policy': "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'" }) });
    fs.createReadStream(f).pipe(r);
  });
  return new Promise((res) => srv.listen(0, () => res({ url: `http://localhost:${srv.address().port}/`, hits, stop: () => { srv.close(); srv.closeAllConnections(); } })));
}

let failed = 0;
const ok = (name, cond, info) => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  async function open(faults, { lang = null, noGl = false } = {}) {
    const s = await serve(faults);
    const c = await browser.newContext({ viewport: { width: 412, height: 860 } });
    const p = await c.newPage();
    await p.addInitScript(({ lang: l, noGl: n }) => {
      if (l) localStorage.setItem('use.lang', l);
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (t, a) { if (/webgl/.test(t) && n) return null; const g = get.call(this, t, a); if (/webgl/.test(t)) window.__GL = g; return g; };
    }, { lang, noGl });
    await p.goto(s.url + '?quality=minimal&debug');
    const until = (f, ms = 60000, arg) => p.waitForFunction(f, arg, { timeout: ms, polling: 100 }).then(() => true, () => false);
    const boot = () => p.evaluate(() => { const b = document.getElementById('boot'); return { open: !b.hidden && !b.classList.contains('gone'), mode: b.dataset.mode, text: b.innerText.slice(0, 700), buttons: [...b.querySelectorAll('#bootActions button')].map((x) => x.textContent) }; });
    const press = (t) => p.evaluate((x) => { const b = [...document.querySelectorAll('#boot button, #loadChip button')].find((y) => y.textContent === x && y.getClientRects().length); if (!b) throw new Error('no button ' + x); b.click(); }, t);
    const shot = async (n) => { if (shots) await p.screenshot({ path: path.join(shots, n + '.jpg'), quality: 80 }); };
    return { p, s, until, boot, press, shot, end: async () => { await c.close(); s.stop(); } };
  }
  const interactive = () => window.__USE_DIAG && window.__USE_DIAG.interactiveMs !== undefined && !document.querySelector('[data-start="explore"]').disabled;
  const complete = () => window.__USE_DIAG && window.__USE_DIAG.assets === 'ready';

  let t = await open({});
  ok('normal start: the rig can be used', await t.until(interactive));
  const early = await t.p.evaluate(() => window.__USE_DIAG.assets);
  ok('it can be used before everything has arrived', early === 'loading', early);
  ok('the start page is in English on a new device', await t.p.evaluate(() => document.documentElement.lang === 'en'));
  ok('normal start: everything arrives, nothing failed', await t.until(complete) && (await t.p.evaluate(() => window.__USE_DIAG.load().failed.length)) === 0);
  const lost = await t.p.evaluate(() => (window.__USE_DIAG.optionalErrors || []).map((e) => String(e).slice(0, 120)));
  ok('every surface picture could be read, on a page with a strict policy', lost.length === 0, lost.slice(0, 2));
  await t.p.waitForTimeout(700);
  ok('the loading screen and the chip are gone', !(await t.boot()).open && (await t.p.evaluate(() => document.getElementById('loadChip').hidden)));
  await t.p.evaluate(() => { const e = window.__GL.getExtension('WEBGL_lose_context'); window.__E = e; e.loseContext(); });
  ok('a lost graphics context is announced', await t.until(() => document.getElementById('boot').dataset.mode === 'lost' && !document.getElementById('boot').hidden, 5000), await t.boot());
  await t.shot('lost');
  await t.p.evaluate(() => window.__E.restoreContext());
  ok('the picture comes back after the context returns', await t.until(() => window.__USE_DIAG.contextRestored === 1 && document.getElementById('boot').classList.contains('gone') && !window.__GL.isContextLost(), 15000), await t.boot());
  await t.p.waitForTimeout(2500);
  await t.shot('restored');
  await t.p.evaluate(() => window.__E.loseContext());
  ok('a context that stays away ends in an offer to reload', await t.until(() => document.getElementById('boot').dataset.mode === 'stuck', 15000), await t.boot());
  await t.end();

  t = await open({ korean_fire: 'stall', 'sky_1k': 'stall', paint_diff: '404' });
  ok('stalled decorations do not keep the rig away', await t.until(interactive, 30000));
  await t.p.evaluate(() => 0);
  ok('stalled downloads end after the retries', await t.until(complete, 150000), await t.p.evaluate(() => window.__USE_DIAG.load()));
  const st = await t.p.evaluate(() => ({ failed: window.__USE_DIAG.load().failed.map((f) => f.id).sort(), chip: document.getElementById('loadChip').innerText, retries: window.__USE_DIAG.load().retries }));
  ok('exactly the broken files are reported', st.failed.join() === 'env/sky_1k.hdr,props/korean_fire_extinguisher_01.glb,textures/paint_diff.ktx2' && st.retries === 6, st);
  ok('the learner is told that decorations are missing', /decorations/.test(st.chip), st);
  await t.shot('partial');
  await t.end();

  t = await open({ 'rig_main.glb': (n) => (n <= 3 ? 'cut' : null) });
  ok('a broken required file is named and can be retried', await t.until(() => document.getElementById('boot').dataset.mode === 'failed', 40000) && /rig_main\.glb/.test((await t.boot()).text), await t.boot());
  ok('there is a way on without 3D', (await t.boot()).buttons.join() === 'Try again,Continue without 3D', await t.boot());
  await t.shot('failed');
  await t.press('Try again');
  ok('the retry succeeds', await t.until(interactive, 40000));
  await t.end();

  t = await open({ 'site_kit.glb': 'once', 'rig_layout.json': (n) => (n === 1 ? '404' : null) });
  ok('one failed answer is repaired by itself', await t.until(interactive, 30000) && (await t.p.evaluate(() => window.__USE_DIAG.load().retries)) === 1);
  await t.end();

  t = await open({ 'main-': 'cut' }, { lang: 'ru' });
  ok('a missing program file is explained, in the chosen language', await t.until(() => document.getElementById('boot').dataset.mode === 'app-failed', 20000) && /не запустилось/.test((await t.boot()).text), await t.boot());
  await t.shot('app-failed-ru');
  await t.end();

  t = await open({ 'index-': '404' });
  ok('even without any script there is a message and a button', await t.until(() => /did not start/.test(document.getElementById('bootProblem').textContent), 20000) && (await t.boot()).buttons.join() === 'Reload', await t.boot());
  await t.end();

  t = await open({}, { noGl: true });
  ok('without WebGL the driller panel is offered', await t.until(() => document.getElementById('boot').dataset.mode === 'no-gl', 20000), await t.boot());
  await t.press('Continue without 3D');
  await t.p.evaluate(() => document.getElementById('freeModeBtn').click());
  await t.p.evaluate(() => document.getElementById('startPumpBtn').click());
  ok('Free Play works without 3D', await t.until(() => Number(document.getElementById('spm').textContent) > 0, 8000));
  await t.end();

  await browser.close();
  console.log(failed ? failed + ' check(s) failed' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
