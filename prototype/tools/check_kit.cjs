// Shared by the browser checks of the environments: a small web server for dist/ that can fail on
// purpose, a page of the size of a phone or a desktop, and what the page shows.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..', process.env.USE_DIST || 'dist'); // USE_DIST=dist-outbreak: the edition with the game
const parts = (all) => (process.env.PART || all).split(',');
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

async function start() {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc'] });
  async function open(faults = {}, store = {}, quality = 'minimal') {
    const s = await serve(faults);
    const c = await browser.newContext({ viewport: phone ? { width: 360, height: 760 } : { width: 1280, height: 760 }, hasTouch: phone, isMobile: phone });
    const p = await c.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 400)));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 300)); });
    await p.addInitScript((o) => { if (!sessionStorage.getItem('was')) { sessionStorage.setItem('was', '1'); for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v); } }, store);
    const go = () => p.goto(s.url + '?quality=' + quality + '&debug');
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
  return { open, close: () => browser.close() };
}
module.exports = { start, ok, parts, phone, failed: () => failed };
