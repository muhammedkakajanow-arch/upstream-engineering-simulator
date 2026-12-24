// Browser check of what can be done in the offshore environment (ROADMAP 1g.2 onwards).
//   npm run build && node tools/check_offshore.cjs [phone|desktop] [shots-dir]
// The parts can run side by side: PART=dive, PART=tiers (default: all).
const { start, ok, parts: chosen, failed } = require('./check_kit.cjs');
const parts = chosen('dive,tiers');

(async () => {
  const { open, close } = await start();
  let t;
  const camera = () => t.p.evaluate(() => window.__USE_APP.scene.director.controls.object.position.toArray());
  const sea = () => t.p.evaluate(() => {
    const vis = (el) => Boolean(el && el.getClientRects().length), s = window.__USE_APP.scene, b = document.getElementById('xDive');
    return {
      diving: s.diving, button: vis(b) ? b.innerText.trim() : null, name: b.getAttribute('aria-label') || b.textContent, wide: document.documentElement.scrollWidth - innerWidth,
      marks: [...document.querySelectorAll('#seaLabels .well-label')].map((e) => e.textContent), shown: vis(document.getElementById('seaLabels')),
      dock: (() => { const r = [...document.querySelectorAll('#dock button')].filter(vis).map((e) => e.getBoundingClientRect()); return Math.min(...r.map((q) => q.width)) >= 40 && r.every((q) => q.left >= 0 && q.right <= innerWidth); })(),
    };
  });
  const enter = async () => { await t.ready('offshore'); await t.p.click('[data-start="explore"]'); await t.p.waitForTimeout(700); };
  const errorsOf = () => t.errors.concat();

  if (parts.includes('dive')) {
    t = await open({}, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await enter();
    let v = await sea();
    ok('there is a way under water, everything fits', v.button !== null && v.dock && v.wide <= 0 && !v.shown, v);
    await t.shot('sea');
    await t.p.click('#xDive');
    ok('the camera goes under water', await t.until(() => window.__USE_APP.scene.diving), await sea());
    await t.p.waitForTimeout(1500);
    v = await sea();
    let c = await camera();
    ok('it is between the surface and the seabed', c[1] < -21 && c[1] > -70, c);
    ok('the depths are written from the surface to the seabed, in Russian', v.shown && v.marks.length === 6 && v.marks[0] === 'Уровень моря' && /Дно/.test(v.marks[5]), v.marks);
    await t.shot('under');
    await t.p.evaluate(() => { const d = window.__USE_APP.scene.director; d.flyTo({ pos: [20, 40, 20], target: [0, 30, 0] }, 0); });
    await t.p.waitForTimeout(600);
    c = await camera();
    ok('the camera cannot leave the water by moving', c[1] < -21, c);
    await t.p.evaluate(() => window.__USE_APP.i18n.setLang('en'));
    v = await sea();
    ok('the depths change with the language', v.marks[0] === 'Sea level' && v.diving, v.marks);
    await t.p.click('#xDive');
    ok('and back up again', await t.until(() => !window.__USE_APP.scene.diving), await sea());
    await t.p.waitForTimeout(500);
    ok('above the crests', (await camera())[1] > -19 && !(await sea()).shown, await camera());
    await t.p.click('#xDive');
    await t.until(() => window.__USE_APP.scene.diving);
    await t.p.click('#xHome');
    ok('the start page ends the dive', await t.until(() => !window.__USE_APP.scene.diving && document.body.dataset.step === 'home'), await sea());
    await t.p.click('[data-start="explore"]');
    await t.p.waitForTimeout(400);
    await t.p.click('#xDive');
    await t.until(() => window.__USE_APP.scene.diving);
    await t.p.evaluate(() => window.__USE_APP.environment.set('onshore'));
    ok('Onshore can be entered from under water', await t.ready('onshore'), await t.state());
    ok('and has its own sky and no sea', await t.p.evaluate(() => !window.__USE_APP.scene.diving && window.__USE_APP.scene.marks.length === 0) && (await sea()).button === null, await sea());
    ok('no errors', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('tiers')) for (const q of ['low', 'medium', 'high']) {
    t = await open({}, { 'use.environment': 'offshore' }, q);
    await enter();
    await t.p.click('#xDive');
    await t.until(() => window.__USE_APP.scene.diving);
    await t.p.waitForTimeout(1500);
    const perf = await t.p.evaluate(() => window.__USE_DIAG.perf);
    ok(`quality ${q}: sea and seabed are drawn`, perf.tier === q && perf.calls >= 5 && perf.calls < 40 && errorsOf().length === 0, [perf, errorsOf()]);
    await t.end();
  }
  await close();
  console.log(failed() ? failed() + ' check(s) failed' : 'all checks passed');
  process.exit(failed() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
