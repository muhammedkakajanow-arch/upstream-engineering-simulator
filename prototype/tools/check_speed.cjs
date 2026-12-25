// Browser check of ROADMAP 1d.9: the picture with kept shadows equals the picture with every shadow drawn
// again, the shadow pass is small, the speed test runs through all views and leaves everything as it was.
//   npm run build && npx vite preview --port 4195 --strictPort
//   NODE_PATH=$(npm root -g) node tools/check_speed.cjs [http://localhost:4195/]
// PART=onshore, offshore (the shadows there), en or ru (the speed test in that language): one part, so that they can run side by side. Software WebGL: the frame rates in the output mean nothing.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4195/';
const parts = (process.env.PART || 'onshore,offshore,en,ru').split(',');
let bad = 0;
const ok = (name, pass, note = '') => { if (!pass) bad += 1; console.log((pass ? 'ok   ' : 'FAIL ') + name + (note ? '  [' + note + ']' : '')); };

async function open(b, { env, quality, size = [412, 800], lang = 'en' }) {
  const p = await (await b.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: size[0] < 700, isMobile: size[0] < 700, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.addInitScript(([e, l]) => { localStorage.setItem('use.environment', e); localStorage.setItem('use.lang', l); }, [env, lang]);
  await p.goto(base + '?debug' + (quality ? '&quality=' + quality : ''));
  await p.waitForFunction(() => window.__USE_DIAG && window.__USE_DIAG.load().complete && window.__USE_APP.scene, null, { timeout: 120000, polling: 200 });
  await p.evaluate(() => document.querySelector('[data-start=explore]').click());
  await p.waitForTimeout(1500);
  return { p, errors };
}
const compare = (p) => p.evaluate(() => {
  const s = window.__USE_APP.scene, c = document.getElementById('scene'), gl = c.getContext('webgl2'), keep = s.shadowCache;
  const read = () => { const a = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
  s.geo.draw(); s.geo.draw();
  const kept = read(), moving = keep.moving.length;
  keep.on = false; s.geo.draw();
  const full = read();
  keep.on = true;
  let off = 0, mean = 0;
  for (let i = 0; i < kept.length; i++) { if (Math.abs(kept[i] - full[i]) > 1) off += 1; mean += full[i]; }
  return { off, mean: Math.round(mean / full.length), moving, state: window.__USE_DIAG.shadowCache };
});
async function shadows(b, env, quality) {
  const { p, errors } = await open(b, { env, quality, size: [412, 700] });
  const same = async (name) => { const r = await compare(p); ok(`${env} ${quality} ${name}: same picture as with all shadows drawn`, r.off === 0 && r.mean > 20 && r.state === 'on', `${r.off} different, ${r.moving} casters move`); };
  await same('overview');
  await p.evaluate(() => window.__USE_APP.scene.setTime('sunset', 0)); await same('low sun');
  await p.evaluate(() => { const s = window.__USE_APP.scene; s.setTime('day', 0); s.director.enterWalk({ ...s.place.startWalk }); }); await p.waitForTimeout(1200); await same('on foot');
  await p.evaluate(() => { window.__USE_APP.scene.director.leaveWalk(); window.__USE_APP.scene.director.overview(0); });
  await p.waitForTimeout(3500);
  const r = await p.evaluate(() => window.__USE_DIAG.perf);
  ok(`${env} ${quality}: an update of the shadows is less than half of the picture`, r.shadowCalls < r.calls / 2 && r.shadowTriangles < r.triangles / 2, `${r.shadowCalls} of ${r.calls} calls, ${r.shadowTriangles} of ${r.triangles} triangles`);
  ok(`${env} ${quality}: no errors`, errors.length === 0, errors.join(' | ').slice(0, 200));
  await p.context().close();
}
async function test(b, lang, size) {
  const { p, errors } = await open(b, { env: 'offshore', size, lang });
  const was = await p.evaluate(() => { document.getElementById('xSettings').click(); const at = [...document.querySelectorAll('#sheetBody .act')].map((e) => e.textContent); return at; });
  ok(`${lang}: the settings offer the speed test`, was.some((x) => /Speed test|Проверка скорости/.test(x)), was.join());
  await p.evaluate(() => { window.__USE_APP.explore.speed.begin({ settle: 0.1, measure: 0.6 }); });
  await p.waitForTimeout(700);
  ok(`${lang}: progress and a way out are shown`, await p.evaluate(() => { const c = document.querySelector('.speed-card'); return Boolean(c && c.querySelector('.act') && /1/.test(c.textContent)); }));
  await p.waitForFunction(() => window.__USE_APP.explore.speed.last && !window.__USE_APP.explore.speed.running, null, { timeout: 150000, polling: 300 });
  await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const e = window.__USE_APP.explore, body = document.getElementById('sheetBody'), dev = body.querySelector('.device').getBoundingClientRect(), table = body.querySelector('table').getBoundingClientRect(), act = document.getElementById('sheetActions').getBoundingClientRect();
    return { rows: Object.keys(e.speed.last.rows).length, lines: body.querySelectorAll('tbody tr').length, env: window.__USE_APP.environment.get(), time: window.__USE_APP.scene.time, stage: window.__USE_APP.scene.stage, view: document.getElementById('sheet').dataset.view, fits: dev.top >= 0 && table.bottom <= act.top, wide: table.right <= innerWidth, raw: /ui\./.test(body.textContent) };
  });
  ok(`${lang}: all views were visited and are in the table`, r.rows >= 9 && r.lines === 12 && r.view === 'speed', JSON.stringify(r));
  ok(`${lang}: the table fits on one screenshot`, r.fits && r.wide && !r.raw);
  ok(`${lang}: environment, time of day and stage are as before`, r.env === 'offshore' && r.time === 'day' && r.stage === 'surface');
  await p.evaluate(() => { window.__USE_APP.explore.speed.begin({ settle: 0.1, measure: 5 }); }); await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector('.speed-card .act').click()); await p.waitForTimeout(600);
  ok(`${lang}: the test can be stopped`, await p.evaluate(() => !document.querySelector('.speed-box') && !window.__USE_APP.explore.speed.running && document.getElementById('sheet').hidden));
  ok(`${lang}: no errors`, errors.length === 0, errors.join(' | ').slice(0, 200));
  await p.context().close();
}
(async () => {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  for (const p of parts) await (p === 'en' ? test(b, 'en', [412, 800]) : p === 'ru' ? test(b, 'ru', [390, 800]) : shadows(b, p, 'medium'));
  await b.close();
  console.log(bad ? bad + ' failed' : 'all fine');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
