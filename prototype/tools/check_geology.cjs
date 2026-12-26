// The ground below the rig in a real browser (ROADMAP 1f): the picture shows the rocks that the
// model computes, and every panel, slider and button of the three views works.
//   npm run build && npx vite preview --port 4173 &   node tools/check_geology.cjs [url] [phone|desktop] [en|ru] [shots-dir]
// ENV=offshore looks at the same block below the seabed (1g.7), and at the way there and back.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4173/';
const phone = (process.argv[3] || 'phone') === 'phone';
const lang = process.argv[4] || 'en';
const shots = process.argv[5];
const sea = process.env.ENV === 'offshore';
let failed = 0;
const ok = (name, cond, info) => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const c = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, reducedMotion: 'reduce', hasTouch: phone, isMobile: phone });
  await c.addInitScript(([l, e]) => { localStorage.setItem('use.lang', l); if (!sessionStorage.kept) { sessionStorage.kept = 1; localStorage.setItem('use.environment', e); } }, [lang, sea ? 'offshore' : 'onshore']);
  const p = await c.newPage();
  const errors = [], late = [];
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  p.on('request', (r) => { if (/geology\//.test(r.url())) late.push(r.url().split('/').pop()); });
  await p.goto(base + '?debug&quality=minimal');
  await p.waitForFunction(() => window.__USE_APP && !document.querySelector('[data-start=geology]').disabled, null, { timeout: 120000 });
  const ev = (f, a) => p.evaluate(f, a);
  const stage = (s) => p.waitForFunction((n) => window.__USE_APP.scene.stage === n && window.__USE_APP.explore.geology.running, s, { timeout: 60000 }).then(() => true, () => false);
  const shot = async (name) => { if (shots) { await p.waitForTimeout(700); await p.screenshot({ path: `${shots}/${name}.jpg`, type: 'jpeg', quality: 85 }); } };
  const text = () => ev(() => document.getElementById('sheetBody').textContent);
  ok('nothing of it is fetched at the start', late.length === 0, late);

  // ---- the block
  if (sea) await p.waitForFunction(() => window.__USE_APP.scene.environment === 'offshore');
  // the way in from the running simulator is in sight, large enough for a finger, and leads there (1h.2)
  const seen = () => ev(() => { const b = document.getElementById('xGeo'), r = b.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { hidden: b.hidden, w: Math.round(r.width), h: Math.round(r.height), free: b.contains(top), text: b.textContent }; });
  await ev(() => document.querySelector('[data-start=explore]').click());
  const way = await seen();
  ok('the running simulator shows the way to the geology', !way.hidden && way.free && way.h >= 44 && way.w >= 90 && /Geology|Геология/.test(way.text), way);
  await shot('geo-way-in');
  await ev(() => document.getElementById('xWalk').click());
  await p.waitForFunction(() => window.__USE_APP.scene.director.mode === 'walk', null, { timeout: 20000 });
  await p.waitForTimeout(500);
  const foot = await seen();
  ok('on foot as well', !foot.hidden && foot.free, foot);
  await shot('geo-way-in-on-foot');
  await ev(() => document.getElementById('xGeo').click());
  ok('it opens the block', (await stage('geo')) && (await ev(() => document.getElementById('xGeo').hidden)));
  ok('four files are fetched', late.length === 4, late);
  await ev(() => document.getElementById('sheetClose').click());
  await p.waitForFunction(() => window.__USE_APP.scene.stage === 'surface');
  await ev(() => document.getElementById('xHome').click());
  await ev(() => document.querySelector('[data-start=geology]').click());
  ok('the start screen opens the block', await stage('geo'));
  ok('nothing is fetched twice', late.length === 4, late);
  await shot('geo-block');
  if (sea) {
    const w = await ev(() => { const a = window.__USE_APP, m = a.scene.geo.now.groups.geo.getObjectByName('water'); return { there: Boolean(m && m.visible), high: m && m.scale.y, labels: [...document.querySelectorAll('.geo-label')].map((e) => e.textContent), title: document.querySelector('#sheetBody h2').textContent, first: document.querySelector('[data-rock=alluvium]').textContent }; });
    ok('the block lies below the sea', w.there && w.high > 3 && w.labels.some((s) => /50/.test(s) && /Sea|Море/.test(s)) && /seabed|дном/.test(w.title) && /seabed|дна/.test(w.first), w);
  } else ok('no sea on land', await ev(() => !window.__USE_APP.scene.geo.now.groups.geo.getObjectByName('water')));
  const same = await ev(async () => { // the shader and the model name the same rock at the same place
    const { scene } = window.__USE_APP, g = scene.geo.now;
    const cv = document.querySelector('canvas#scene, canvas'), gl = cv.getContext('webgl2');
    g.block.codes(true);
    const bad = [], seen = new Set();
    let n = 0;
    for (const [cut, level] of [[0, 0], [360, 0], [0, 5]]) {
      g.block.setCut(cut);
      g.block.setLevel(level, true);
      scene.director.flyTo({ pos: [-4, -22, 74], target: [-4, -22, 0] }, 0);
      await new Promise((done) => { let k = 0; const f = () => { k += 1; if (k > 3) done(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
      scene.geo.draw(); // at once, so that the pixels can be read
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const R = cv.getBoundingClientRect();
      const near = (x, y) => { const o = (y * W + x) * 4; return [px[o], px[o + 1], px[o + 2]]; };
      for (let i = 1; i < 40; i++) for (let j = 1; j < 200; j++) { // close rows: the top bed is a few pixels high on a phone
        const x = Math.round((W * i) / 40), y = Math.round((H * j) / 200);
        const a = near(x, y);
        if (a[2] !== 0 || ![[2, 0], [-2, 0], [0, 2], [0, -2]].every(([dx, dy]) => near(Math.min(W - 1, Math.max(0, x + dx)), Math.min(H - 1, Math.max(0, y + dy)))[0] === a[0])) continue; // edges between rocks, and other objects
        const hit = scene.geo.pick(((x + 0.5) / W) * R.width, (1 - (y + 0.5) / H) * R.height);
        if (!hit) continue;
        const unit = Math.round((a[0] / 255) * 16) - 1;
        if (Math.abs((a[0] / 255) * 16 - Math.round((a[0] / 255) * 16)) > 0.06) continue; // not a code
        n += 1;
        seen.add(unit);
        if (unit !== hit.unit) bad.push([cut, level, Math.round(hit.x), Math.round(hit.d), unit, hit.unit]);
      }
    }
    g.block.codes(false);
    g.block.setCut(0);
    g.block.setLevel(0, true);
    return { n, seen: seen.size, bad: bad.slice(0, 8), wrong: bad.length };
  });
  ok(`picture and model name the same rock (${same.n} points, ${same.seen} rocks)`, same.n > 1500 && same.seen === 12 && same.wrong <= same.n * 0.004, same);

  const slide = (n, v) => ev(([n, v]) => { const s = document.querySelectorAll('#sheetBody input[type=range]')[n]; s.value = v; s.dispatchEvent(new Event('input')); return s.closest('label').textContent; }, [n, v]);
  const said = await slide(0, 5);
  const state = () => ev(() => { const g = window.__USE_APP.explore.geology; return { ...g.state, els: 0, quiz: 0, block: window.__USE_APP.scene.geo.now.block.state }; });
  ok('beds can be taken off', (await state()).block.level === 5 && said.length > 10, said);
  if (sea) { await p.waitForTimeout(1200); ok('the water goes with the first bed', await ev(() => !window.__USE_APP.scene.geo.now.groups.geo.getObjectByName('water').visible)); }
  await shot('geo-dome');
  await slide(0, 0);
  await slide(1, 400);
  ok('the cut can be moved', (await state()).block.cut === 400);
  await shot('geo-cut');
  await slide(1, 0);
  const rocks = await ev(() => [...document.querySelectorAll('[data-rock]')].map((b) => b.dataset.rock));
  ok('twelve rocks are listed', rocks.length === 12, rocks);
  for (const id of rocks) {
    await ev((r) => document.querySelector(`[data-rock=${r}]`).click(), id);
    const card = await ev(() => [document.querySelector('#sheetBody h2').textContent, document.querySelectorAll('#sheetBody h3').length, document.querySelectorAll('.meter').length]);
    if (card[1] < 5 || card[2] !== 2) ok('card of ' + id, false, card);
    await ev(() => document.querySelector('#sheetActions .act').click());
  }
  ok('every rock has a card', true);
  // the middle of the free area, just as a finger would do it
  const hit = await ev(() => { const g = window.__USE_APP.explore.geology, s = document.getElementById('sheet').getBoundingClientRect(), x = (s.width > innerWidth * 0.7 ? innerWidth : s.left) / 2, y = s.width > innerWidth * 0.7 ? (s.top + 120) / 2 : innerHeight / 2; g.tapAt(x, y); return g.state.unit; });
  ok('a tap names the rock', hit >= 0, hit);
  for (const id of ['anticline', 'syncline', 'fault', 'unconformity', 'trap']) {
    await ev(() => document.querySelector('.seg [data-value=shapes]').click());
    await ev((s) => document.querySelector(`[data-shape=${s}]`).click(), id);
    await p.waitForTimeout(250);
    const v = await ev(() => ({ shape: window.__USE_APP.scene.geo.now.block.state.structure, h: document.querySelectorAll('#sheetBody h3').length, tags: [...document.querySelectorAll('.geo-label.mid')].filter((e) => e.style.visibility !== 'hidden').length }));
    ok('structure ' + id, v.shape === id && v.h === 3 && v.tags >= 1, v);
    await shot('geo-' + id);
  }
  await ev(() => document.querySelector('.seg [data-value=well]').click());
  await slide(0, 1100);
  await p.waitForTimeout(200);
  const log = await ev(() => { const c = document.querySelector('canvas.log'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const s = new Set(); for (let i = 0; i < d.length; i += 4 * 97) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return { colors: s.size, rows: document.querySelectorAll('.tops tr').length, md: Math.round(window.__USE_APP.explore.geology.state.md) }; });
  ok('the well panel draws rocks and curves', log.colors > 50 && log.rows === 12 && log.md === 1100, log);
  await shot('geo-well');

  await ev(() => document.querySelector('#sheetBody .row .act').click()); // ride down from here
  const at0 = (await state()).md;
  await ev(() => { for (let i = 0; i < 20; i++) window.__USE_APP.explore.geology.frame(0.05); });
  const rode = await state();
  ok('the ride goes down the well', rode.dive && rode.md > at0 + 60, [at0, rode.md]);
  await ev(() => document.querySelector('#sheetBody .row .act').click());
  ok('and can be stopped', !(await state()).dive);
  await slide(0, 1100);

  // ---- the well from inside (1h.2)
  await ev(() => document.querySelector('#sheetActions .main').click());
  ok('the well can be looked at from inside', await stage('well'));
  const hole = () => ev(() => { const a = window.__USE_APP, w = a.scene.well; return { md: a.explore.geology.state.md, depth: w.depth, bit: w.bitDepth, y: w.sizes.bitBottom, cased: w.sizes.cased, dig: a.explore.geology.state.dig, on: document.querySelector('#underBar [aria-pressed=true]').dataset.level, note: document.querySelector('#underBar p').textContent, names: [...document.querySelectorAll('button.geo-label')].filter((e) => e.style.visibility !== 'hidden').length, event: (document.querySelector('.event:not([hidden])') || { textContent: '' }).textContent }; });
  await p.waitForTimeout(400);
  const h1 = await hole();
  ok('it stands at the depth of the block and says that it is not to scale', h1.md === 1100 && h1.depth === 1100 && h1.on === 'hole' && /scale|масштаб/.test(h1.note) && h1.names >= 4, h1);
  await shot('hole');
  for (const id of ['casing', 'cement', 'open', 'pipe', 'collars', 'bit', 'annulus', 'mud', 'cuttings']) {
    await ev((n) => document.querySelector(`[data-part=${n}]`).click(), id);
    const v = await ev(() => [document.querySelector('#sheetBody .live p + p').textContent.length, window.__USE_APP.explore.geology.state.part]);
    if (v[0] < 40 || v[1] !== id) ok('part ' + id, false, v);
  }
  ok('every part is explained', true);
  await shot('hole-part');
  await slide(0, 740);
  const h2 = await hole();
  ok('higher up there is no casing yet', !h2.cased && h2.y > h1.y + 4, h2);
  await ev(() => document.querySelector('[data-part=casing]').click());
  ok('which is said when it is asked for', /[Cc]asing|колонны/.test((await hole()).event), await hole());
  await ev(() => document.querySelector('#sheetActions .main').click());
  await ev(() => { for (let i = 0; i < 200; i++) window.__USE_APP.explore.geology.frame(0.05); });
  await p.waitForTimeout(400);
  const h3 = await hole();
  ok('drilling goes deeper and the casing is run', h3.dig && h3.md > 850 && h3.cased && h3.y < h2.y - 1 && h3.names >= 3, h3);
  await shot('hole-drilled');
  await slide(0, 1100);
  ok('the slider stops the drilling', !(await hole()).dig);

  // ---- the bit
  await ev(() => document.querySelector('#underBar [data-level=bit]').click());
  ok('the switch leads on to the bit', await stage('bit'));
  const drill = () => ev(() => { const g = window.__USE_APP.explore.geology, d = g.drill; return { md: d.md, running: d.running, lifted: d.lifted, bit: d.bit, waiting: g.state.waiting, event: (document.querySelector('.event:not([hidden])') || { textContent: '' }).textContent }; });
  const act = (n) => ev((i) => document.querySelectorAll('#sheetActions .act')[i].click(), n);
  const pass = (s) => ev((t) => { const g = window.__USE_APP.explore.geology; for (let i = 0; i < t * 20; i++) g.frame(0.05); }, s);
  const a = await drill();
  await pass(2);
  const b = await drill();
  ok('the bit goes deeper', b.md > a.md + 0.02 && b.running, [a, b]);
  await act(2);
  await pass(9);
  const e = await drill();
  ok('a new rock is announced, the cuttings follow later', e.event.length > 20 && e.waiting !== null, e);
  await shot('bit-boundary');
  await pass(14);
  ok('the new cuttings arrive', (await drill()).waiting === null, await drill());
  await act(1);
  await pass(2);
  const up = await drill();
  ok('the bit can be lifted', up.lifted && !up.running, up);
  await shot('bit-marks-pdc');
  await ev(() => document.querySelector('.seg [data-value=cone]').click());
  ok('the bit can be changed', (await drill()).bit === 'cone');
  await pass(1);
  await shot('bit-marks-cone');
  await act(0); // drill: lowers the bit first
  await pass(4);
  const down = await drill();
  ok('drilling goes on from the lifted bit', down.running && !down.lifted && down.md > up.md, down);
  await ev(() => document.querySelector('.seg [data-value=close]').click());
  await shot('bit-close');
  // ---- samples
  await ev(() => document.querySelector('#sheetBody .links .link').click());
  ok('samples open from the bit', await stage('core'));
  await shot('core');
  await ev(() => window.__USE_APP.explore.geology.openCore(0));
  await p.waitForTimeout(600);
  const names = new Set();
  for (let k = 0; k < 12; k++) { names.add(await ev(() => document.querySelector('#sheetBody h2').textContent)); await ev(() => { const n = document.querySelectorAll('#sheetActions .act')[1]; if (!n.disabled) n.click(); }); }
  ok('twelve different samples', names.size === 12, [...names]);
  await ev(() => document.querySelectorAll('#sheetBody .links .link')[0].click());
  for (let q = 0; q < 3; q++) {
    const o = await ev(() => document.querySelectorAll('.opt').length);
    await ev(() => document.querySelectorAll('.opt')[1].click());
    const r = await ev(() => [document.querySelectorAll('.opt.right').length, document.querySelectorAll('#sheetBody .feedback').length]);
    if (o !== 4 || r[0] !== 1 || r[1] !== 1) ok('question ' + q, false, [o, r]);
    if (q < 2) await ev(() => document.querySelector('#sheetActions .main').click());
  }
  ok('the exercise with samples', true);
  const cyr = /[А-Яа-я]/.test(await text());
  ok('texts are in the chosen language', cyr === (lang === 'ru'));
  const wide = await ev(() => { const s = document.getElementById('sheet'); return [s.scrollWidth <= s.clientWidth + 1, document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('#sheetActions .act')].every((x) => x.scrollWidth <= x.clientWidth + 1)]; });
  ok('nothing is wider than the screen', wide.every(Boolean), wide);
  // ---- back
  await ev(() => document.querySelector('#underBar [data-level=block]').click());
  ok('and back to the region, at the same depth', (await stage('geo')) && (await state()).tab === 'well', await state());
  await ev(() => document.getElementById('sheetClose').click());
  const back = await p.waitForFunction(() => window.__USE_APP.scene.stage === 'surface' && !window.__USE_APP.explore.geology.running, null, { timeout: 20000 }).then(() => true, () => false);
  ok('closing leads back to the surface', back);
  await ev(() => window.__USE_APP.explore.run(document.documentElement.lang === 'ru' ? 'покажи ловушку нефти' : 'show me the oil trap'));
  ok('a request opens a structure', (await stage('geo')) && (await state()).shape === 'trap', await state());
  if (sea) {
    await ev(() => window.__USE_APP.explore.geology.leave());
    await p.waitForFunction(() => window.__USE_APP.scene.stage === 'surface');
    await ev(() => window.__USE_APP.explore.openItem('hs-ju-seabed'));
    await p.waitForFunction(() => window.__USE_APP.scene.diving, null, { timeout: 20000 });
    await ev(() => [...document.querySelectorAll('#sheetActions .act')].find((b) => /seabed|дном/.test(b.textContent)).click());
    ok('the card of the seabed leads into the rock', await stage('geo'));
    await ev(() => document.getElementById('sheetClose').click());
    await p.waitForFunction(() => window.__USE_APP.scene.stage === 'surface', null, { timeout: 20000 });
    const wet = await ev(() => { const s = window.__USE_APP.scene; return { diving: s.diving, y: s.director.eye ? s.director.eye()[1] : null, env: s.environment }; });
    ok('the way back leads under water again', wet.diving && wet.env === 'offshore', wet);
    await shot('back-under-water');
    // the land block after the one at sea: no water, nothing taken off, the first files are not fetched twice
    await ev(() => window.__USE_APP.explore.geology.openBlock());
    await stage('geo');
    await slide(0, 5);
    await ev(() => window.__USE_APP.environment.set('onshore'));
    await p.waitForFunction(() => window.__USE_APP.scene.environment === 'onshore' && window.__USE_APP.scene.isReady() && window.__USE_APP.scene.stage === 'surface', null, { timeout: 120000 });
    await ev(() => window.__USE_APP.explore.geology.openBlock());
    await stage('geo');
    const land = await ev(() => { const a = window.__USE_APP, g = a.scene.geo.now; return { water: Boolean(g.groups.geo.getObjectByName('water')), level: g.block.state.level, shown: a.explore.geology.state.level, title: document.querySelector('#sheetBody h2').textContent }; });
    ok('on land the block has no sea and is whole again', !land.water && land.level === 0 && land.shown === 0 && !/seabed|дном/.test(land.title), land);
  }
  await ev((id) => window.__USE_APP.explore.openItem(id), 'hs-wellhead');
  await ev(() => [...document.querySelectorAll('#sheetActions .act')].find((b) => /inside|изнутри/.test(b.textContent)).click());
  ok('the card of the wellhead leads into the well', await stage('well'));
  await ev((id) => window.__USE_APP.explore.openItem(id), 'hs-annulus');
  await p.waitForTimeout(500);
  ok('the plain view of the tours is whole again', await ev(() => { const s = window.__USE_APP.scene; return s.stage === 'well' && s.well.run === null && s.well.depth === s.well.bitDepth && s.well.sizes.cased && !document.getElementById('wellLabels').hidden && document.getElementById('underBar').hidden; }));
  await shot('well-tour');
  await ev((id) => window.__USE_APP.explore.openItem(id), 'hs-bit');
  ok('a card of the site ends the geology', !(await ev(() => window.__USE_APP.explore.geology.running)));
  ok('no missing text', (await ev(() => [...window.__USE_APP.i18n.missing])).length === 0);
  ok('no errors', errors.length === 0, errors.slice(0, 4));
  console.log(failed ? failed + ' failed' : 'all passed');
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
