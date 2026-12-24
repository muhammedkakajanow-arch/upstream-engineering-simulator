// Browser check of what can be done in the offshore environment (ROADMAP 1g.2 onwards).
//   npm run build && node tools/check_offshore.cjs [phone|desktop] [shots-dir]
// The parts can run side by side: PART=dive, PART=back, PART=walk, PART=platform, PART=vessel, PART=repair,
// PART=low, PART=medium, PART=high (default: all).
const { start, ok, parts: chosen, failed } = require('./check_kit.cjs');
const parts = chosen('dive,back,walk,platform,vessel,repair,low,medium,high');

(async () => {
  const { open, close } = await start();
  let t;
  const camera = () => t.p.evaluate(() => window.__USE_APP.scene.director.controls.object.position.toArray());
  const sea = () => t.p.evaluate(() => {
    const vis = (el) => Boolean(el && el.getClientRects().length), s = window.__USE_APP.scene, b = document.getElementById('xDive');
    return {
      diving: s.diving, button: vis(b) ? b.innerText.trim() : null, name: b.getAttribute('aria-label') || b.textContent, wide: document.documentElement.scrollWidth - innerWidth,
      marks: [...document.querySelectorAll('#seaLabels .well-label')].map((e) => e.textContent), shown: vis(document.getElementById('seaLabels')),
      dock: (() => { const b = [...document.querySelectorAll('#dock button')].filter(vis), r = b.map((e) => e.getBoundingClientRect()); return b.every((e) => e.scrollWidth <= e.clientWidth + 1) && Math.min(...r.map((q) => q.width)) >= 40 && r.every((q) => q.left >= 0 && q.right <= innerWidth); })(),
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
    await t.p.click('#xWalk');
    ok('a walk from under water begins on the deck', await t.until(() => { const s = window.__USE_APP.scene; return !s.diving && s.director.mode === 'walk' && s.director.walker.y > -7.5; }), await sea());
    ok('no errors under water', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('back')) {
    t = await open({}, { 'use.environment': 'offshore' });
    await enter();
    await t.p.click('#xDive');
    await t.until(() => window.__USE_APP.scene.diving);
    await t.p.evaluate(() => window.__USE_APP.environment.set('onshore'));
    ok('Onshore can be entered from under water', await t.ready('onshore'), await t.state());
    ok('and has its own sky and no sea', await t.p.evaluate(() => !window.__USE_APP.scene.diving && window.__USE_APP.scene.marks.length === 0) && (await sea()).button === null, await sea());
    ok('no errors', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('walk')) {
    t = await open({}, { 'use.environment': 'offshore' });
    await enter();
    const on = () => t.p.evaluate(() => { const d = window.__USE_APP.scene.director, w = d.walker; return { walk: d.mode === 'walk', at: w ? [w.x, w.y, w.z].map((v) => Math.round(v * 10) / 10) : null }; });
    const walkFrom = (x, y, z, yaw) => t.p.evaluate((a) => window.__USE_APP.scene.director.enterWalk({ x: a[0], y: a[1], z: a[2], yaw: a[3] }), [x, y, z, yaw]);
    const key = (type, code) => t.p.evaluate((a) => window.dispatchEvent(new KeyboardEvent(a[0], { code: a[1], key: a[1] })), [type, code]);
    await t.p.click('#xWalk');
    ok('one can walk on the rig', await t.until(() => window.__USE_APP.scene.director.mode === 'walk'), await on());
    await t.p.waitForTimeout(900);
    let a = await on();
    ok('on a deck, not on the sea', a.at[1] > -7.5 && a.at[1] < 17, a);
    const map = await t.p.evaluate(() => { const m = document.getElementById('miniMap'), q = (u, v) => [...m.getContext('2d').getImageData(Math.floor(m.width * u), Math.floor(m.height * v), 1, 1).data].slice(0, 3); return { shown: m.getClientRects().length > 0, sea: q(0.02, 0.02), deck: q(0.31, 0.08) }; });
    ok('the map tells the sea from the deck', map.shown && map.sea[2] > map.sea[0] * 3 && map.deck.join() !== map.sea.join(), map);
    await t.shot('walk');
    // over the deck, then against the rail: always on board
    await walkFrom(47, 0, -26, 0);
    await key('keydown', 'KeyW');
    await t.p.waitForTimeout(3500);
    await key('keyup', 'KeyW');
    a = await on();
    ok('the rail stops the walk', a.at[2] < -26.8 && a.at[2] > -32 && a.at[1] === 0, a);
    // up the stair to the drill floor
    await walkFrom(12.4, 4.4, -6.55, Math.PI / 2);
    await key('keydown', 'KeyW');
    ok('a stair leads to the drill floor', await t.until(() => window.__USE_APP.scene.director.walker.y > 6.9, 20000), await on());
    await key('keyup', 'KeyW');
    await t.shot('floor');
    await walkFrom(28, -7, -9.5, -1.2);
    await t.p.waitForTimeout(500);
    a = await on();
    ok('the pump room lies in the hull', a.at[1] === -7, a);
    await t.shot('pumps');
    ok('the detailed machines have loaded', await t.p.evaluate(() => window.__USE_DIAG.assets === 'ready' && !(window.__USE_DIAG.optionalErrors || []).length), await t.p.evaluate(() => window.__USE_DIAG.optionalErrors));
    await t.p.click('#xWalk');
    ok('and back to the view from outside', await t.until(() => window.__USE_APP.scene.director.mode !== 'walk'), await on());
    ok('no errors while walking', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  const stations = () => t.p.evaluate(() => { const b = [...document.querySelectorAll('#stationBar button')], s = window.__USE_APP.scene; return { at: s.station, there: s.stations, shown: b.length > 0 && b.every((x) => x.getClientRects().length), names: b.map((x) => x.textContent.trim()), on: b.filter((x) => x.getAttribute('aria-pressed') === 'true').map((x) => x.dataset.station).join(), off: b.filter((x) => x.disabled).length, fits: b.every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.height >= 36; }) }; });
  const to = async (id) => { await t.p.click(`#stationBar [data-station="${id}"]`); return t.until((e) => window.__USE_APP.scene.station === e, 20000, id); };
  if (parts.includes('platform')) {
    t = await open({}, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await enter();
    let v = await stations();
    ok('the two installations can be chosen, in Russian', v.shown && v.fits && v.on === 'rig' && v.off === 0 && v.names.length === 2 && v.names.every((n) => /[а-я]/.test(n)), v);
    ok('the platform is chosen with a touch', await to('platform'), await stations());
    await t.p.waitForTimeout(1200);
    const far = await camera();
    ok('and the camera is there', Math.hypot(far[0] - 120, far[2] + 130) < 160 && far[1] > -19, far);
    await t.shot('platform');
    await t.p.click('#xDive');
    ok('its jacket is seen under water', await t.until(() => window.__USE_APP.scene.diving), await sea());
    await t.p.waitForTimeout(1200);
    v = await sea();
    ok('with the depths beside it, and buttons that hold their words', v.shown && v.dock && v.marks.length === 6 && (await camera())[1] < -21, v);
    await t.shot('platform-under');
    await t.p.click('#xWalk');
    const at = () => t.p.evaluate(() => { const w = window.__USE_APP.scene.director.walker; return w ? [w.x - 120, w.y, w.z + 130].map((n) => Math.round(n * 10) / 10) : null; });
    ok('a walk begins on its deck', await t.until(() => { const s = window.__USE_APP.scene; return !s.diving && s.director.mode === 'walk' && s.director.walker.y > -0.5; }), await at());
    await t.p.waitForTimeout(900);
    await t.shot('platform-walk');
    const map = await t.p.evaluate(() => { const m = document.getElementById('miniMap'), d = m.getContext('2d').getImageData(0, 0, m.width, m.height).data, c = new Set(); for (let i = 0; i < d.length; i += 4000) c.add(d.slice(i, i + 3).join()); return { shown: m.getClientRects().length > 0, colours: c.size }; });
    ok('the map shows the platform', map.shown && map.colours > 2, map);
    const press = (type) => t.p.evaluate((k) => window.dispatchEvent(new KeyboardEvent(k, { code: 'KeyW', key: 'w' })), type);
    const walkOn = (x, y, z, yaw) => t.p.evaluate((a) => window.__USE_APP.scene.director.enterWalk({ x: a[0] + 120, y: a[1], z: a[2] - 130, yaw: a[3] }), [x, y, z, yaw]);
    await walkOn(-20, 0, -12.6, 0);
    await press('keydown');
    await t.p.waitForTimeout(3500);
    await press('keyup');
    let a = await at();
    ok('the rail stops the walk', a[2] < -13 && a[2] > -15 && a[1] === 0, a);
    await walkOn(16.1, 19.4, -2, -Math.PI / 2);
    await press('keydown');
    ok('a stair leads to the helideck', await t.until(() => window.__USE_APP.scene.director.walker.y > 21.8, 20000), await at());
    await press('keyup');
    await t.shot('platform-helideck');
    await t.p.click('#xWalk');
    await t.until(() => window.__USE_APP.scene.director.mode !== 'walk');
    ok('and back to the rig', await to('rig') && Math.hypot(...(await camera())) < 160, await camera());
    v = await sea();
    ok('everything fits, no errors', v.dock && v.wide <= 0 && errorsOf().length === 0, [v, errorsOf()]);
    await t.end();
  }
  if (parts.includes('vessel')) {
    let broken = true;
    t = await open({ 'vessel_main.glb': () => (broken ? '404' : 'ok') }, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await enter();
    ok('without the vessel both installations can be visited', await t.until(() => window.__USE_DIAG.assets === 'ready' && window.__USE_APP.scene.stations.platform) && await to('platform') && await t.p.evaluate(() => window.__USE_APP.scene.lift === null), await t.state());
    broken = false;
    await t.p.click('#loadChip button');
    ok('one more try brings the vessel', await t.until(() => window.__USE_APP.scene.lift), await t.state());
    const lift = () => t.p.evaluate(() => { const l = window.__USE_APP.scene.lift; return { ...l.now, length: l.film.length }; });
    const seen = [];
    for (const [second, where] of [[2, 'from'], [40, 'hook'], [100, 'to'], [150, 'hook'], [240, 'from']]) {
      await t.p.evaluate((u) => window.__USE_APP.scene.lift.jump(u), second);
      await t.p.waitForTimeout(500);
      const v = await lift();
      seen.push([second, where, v.load, v.at.map(Math.round)]);
      if (second === 40) await t.shot('vessel-lift');
    }
    ok('the crane takes a load from the vessel to the platform and back', seen.every(([, want, is]) => want === is) && seen[2][3][1] === 14 && seen[0][3][1] < -15, seen);
    const a = await lift();
    await t.p.waitForTimeout(2500);
    const b = await lift();
    ok('vessel and crane move by themselves', Math.hypot(...a.at.map((v, i) => v - b.at[i])) > 0.001 && a.hook.join() !== b.hook.join(), [a, b]);
    const man = await t.p.evaluate(() => { const s = window.__USE_APP.scene, at = s.crewAt('sv-crew-mate'); s.director.flyTo({ pos: [at[0] - 9, at[1] + 1, at[2] - 2], target: [at[0], at[1] - 1, at[2]] }, 0); return at; });
    await t.p.waitForTimeout(1500);
    const found = await t.p.evaluate(() => { const s = window.__USE_APP.scene, [x, y, z] = s.crewAt('sv-crew-mate'), q = s.project([[x, y - 1, z]])[0]; return { q, hit: s.pick((q.x + 1) / 2 * s.viewport.width, (1 - q.y) / 2 * s.viewport.height, []) }; });
    ok('the officer on the bridge deck can be touched', JSON.stringify(found.hit || {}).includes('sv-crew-mate'), [man, found]);
    await t.shot('vessel-officer');
    await t.p.click('#xDive');
    ok('its hull is seen from below', await t.until(() => window.__USE_APP.scene.diving), await sea());
    await t.p.waitForTimeout(800);
    await t.p.click('#xDive');
    await t.until(() => !window.__USE_APP.scene.diving);
    const lost = errorsOf().filter((e) => !/404/.test(e));
    ok('everything fits, no errors', (await sea()).dock && lost.length === 0, lost);
    await t.end();
  }
  if (parts.includes('repair')) {
    let broken = true;
    t = await open({ 'platform_main.glb': () => (broken ? '404' : 'ok') }, { 'use.environment': 'offshore' });
    ok('without the platform the rig still starts', await t.until(() => window.__USE_APP && window.__USE_APP.scene.isReady() && window.__USE_DIAG.assets === 'ready'), await t.state());
    await t.p.click('[data-start="explore"]');
    await t.p.waitForTimeout(700);
    let v = await stations();
    ok('and the platform cannot be chosen', v.at === 'rig' && v.there.platform === false && v.off === 1, v);
    broken = false;
    await t.shot('repair');
    await t.p.click('#loadChip button');
    ok('one more try brings it', await t.until(() => window.__USE_APP.scene.stations.platform), await stations());
    await t.p.waitForTimeout(400);
    v = await stations();
    ok('now it can be visited', v.off === 0 && await to('platform') && errorsOf().length === 0, [v, errorsOf()]);
    await t.end();
  }
  for (const q of ['low', 'medium', 'high'].filter((x) => parts.includes(x))) {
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
