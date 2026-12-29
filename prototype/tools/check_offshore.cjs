// Browser check of what can be done in the offshore environment (ROADMAP 1g.2 onwards).
//   npm run build && node tools/check_offshore.cjs [phone|desktop] [shots-dir]
// The parts can run side by side: PART=dive, PART=back, PART=walk, PART=platform, PART=vessel, PART=bridge, PART=places,
// PART=search, PART=learn, PART=tours, PART=games, PART=lift, PART=place, PART=wells, PART=separator, PART=export, PART=compressor, PART=safety, PART=muster, PART=helideck, PART=repair, PART=low, PART=medium, PART=high (default: all).
const { start, ok, parts: chosen, failed } = require('./check_kit.cjs');
const parts = chosen('dive,back,walk,platform,vessel,bridge,places,search,learn,tours,games,lift,place,wells,separator,export,compressor,safety,muster,helideck,repair,low,medium,high');

(async () => {
  const { open, close } = await start();
  const { PLATFORM_AT: [AX, , AZ], BRIDGE, WELLHEAD_DECKS } = await import('../src/scene/offshore/layout.js');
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
    const map = await t.p.evaluate(() => { const m = document.getElementById('miniMap'), g = window.__USE_APP.scene.nav, q = (u, v) => [...m.getContext('2d').getImageData(Math.floor(m.width * u), Math.floor(m.height * v), 1, 1).data].slice(0, 3); return { shown: m.getClientRects().length > 0, sea: q(0.02, 0.02), deck: q((47 - g.minX) / (g.nx * g.cell), (-26 - g.minZ) / (g.nz * g.cell)) }; });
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
    ok('and the camera is there', Math.hypot(far[0] - AX, far[2] - AZ) < 160 && far[1] > -19, far);
    await t.shot('platform');
    await t.p.click('#xDive');
    ok('its jacket is seen under water', await t.until(() => window.__USE_APP.scene.diving), await sea());
    await t.p.waitForTimeout(1200);
    v = await sea();
    ok('with the depths beside it, and buttons that hold their words', v.shown && v.dock && v.marks.length === 6 && (await camera())[1] < -21, v);
    await t.shot('platform-under');
    await t.p.click('#xWalk');
    const at = () => t.p.evaluate(([x, z]) => { const w = window.__USE_APP.scene.director.walker; return w ? [w.x - x, w.y, w.z - z].map((n) => Math.round(n * 10) / 10) : null; }, [AX, AZ]);
    ok('a walk begins on its deck', await t.until(() => { const s = window.__USE_APP.scene; return !s.diving && s.director.mode === 'walk' && s.director.walker.y > -0.5; }), await at());
    await t.p.waitForTimeout(900);
    await t.shot('platform-walk');
    const map = await t.p.evaluate(() => { const m = document.getElementById('miniMap'), d = m.getContext('2d').getImageData(0, 0, m.width, m.height).data, c = new Set(); for (let i = 0; i < d.length; i += 4000) c.add(d.slice(i, i + 3).join()); return { shown: m.getClientRects().length > 0, colours: c.size }; });
    ok('the map shows the platform', map.shown && map.colours > 2, map);
    const press = (type) => t.p.evaluate((k) => window.dispatchEvent(new KeyboardEvent(k, { code: 'KeyW', key: 'w' })), type);
    const walkOn = (x, y, z, yaw) => t.p.evaluate((a) => window.__USE_APP.scene.director.enterWalk({ x: a[0], y: a[1], z: a[2], yaw: a[3] }), [x + AX, y, z + AZ, yaw]);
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
    ok('and back to the rig', await to('rig') && await t.until(() => { const s = window.__USE_APP.scene; return s.station === 'rig' && s.director.controls.target.x > -20; }), await camera());
    v = await sea();
    ok('everything fits, no errors', v.dock && v.wide <= 0 && errorsOf().length === 0, [v, errorsOf()]);
    await t.end();
  }
  if (parts.includes('vessel')) {
    let broken = true;
    t = await open({ 'vessel_main.glb': () => (broken ? '404' : 'ok') }, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await enter();
    ok('one more try is offered', await t.until(() => { const b = document.querySelector('#loadChip button'); return window.__USE_DIAG.assets === 'ready' && b.getClientRects().length > 0; }), await t.state());
    ok('without the vessel both installations can be visited', await t.until(() => window.__USE_APP.scene.stations.platform) && await to('platform') && await t.p.evaluate(() => window.__USE_APP.scene.lift === null), await t.state());
    broken = false;
    await t.p.evaluate(() => document.querySelector('#loadChip button').click()); // the note goes away after 20 s, which a busy machine needs for the visit alone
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
  const card = () => t.p.evaluate(() => {
    const vis = (el) => Boolean(el && el.getClientRects().length), s = window.__USE_APP.scene, sheet = document.getElementById('sheet'), d = s.director, c = d.controls;
    const shown = [...document.querySelectorAll('#hotspotLayer .hotspot')].filter((e) => e.style.display !== 'none' && vis(e)).map((e) => e.id);
    return { open: vis(sheet), title: vis(sheet) ? (sheet.querySelector('h2') || {}).textContent : null, where: vis(sheet) ? sheet.innerText.split('\n')[0] : null, station: s.station, diving: s.diving, walk: d.mode === 'walk',
      at: d.mode === 'walk' ? [d.walker.x, d.walker.y, d.walker.z].map((n) => Math.round(n * 10) / 10) : null, target: c.target.toArray().map(Math.round), eye: c.object.position.toArray().map(Math.round), markers: shown, wide: document.documentElement.scrollWidth - innerWidth };
  });
  const button = (text) => t.p.evaluate((x) => { const b = [...document.querySelectorAll('#sheet button')].find((e) => e.getClientRects().length && new RegExp(x).test(e.textContent)); if (b) b.click(); return Boolean(b); }, text);
  // the way of the people: down from the rig to the wells and over the bridge to the platform (1h.3)
  if (parts.includes('bridge')) {
    t = await open({}, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await enter();
    ok('the bridge is there as soon as the platform is', await t.until(() => window.__USE_APP.scene.stations.platform, 40000));
    const press = (type) => t.p.evaluate((k) => window.dispatchEvent(new KeyboardEvent(k, { code: 'KeyW', key: 'w' })), type);
    const walkOn = (x, y, z, yaw) => t.p.evaluate((a) => window.__USE_APP.scene.director.enterWalk({ x: a[0], y: a[1], z: a[2], yaw: a[3], faceItem: true }), [x, y, z, yaw]);
    const here = () => t.p.evaluate(() => { const s = window.__USE_APP.scene, w = s.director.walker; return [s.station, s.director.mode, ...(w ? [w.x, w.y, w.z].map((n) => Math.round(n * 10) / 10) : [])]; });
    const [cellar, weather] = WELLHEAD_DECKS;
    await walkOn(11.5, 0, -10.2, Math.PI / 2);
    await press('keydown');
    ok('a stair leads from the hull down to the wells', await t.until((y) => { const w = window.__USE_APP.scene.director.walker; return Math.abs(w.y - y) < 0.1 && w.x < 4; }, 20000, weather), await here());
    await press('keyup');
    await t.shot('wellhead-walk');
    await walkOn(BRIDGE.x[1] - 1, 0, BRIDGE.z, Math.PI / 2);
    await t.p.waitForTimeout(600);
    await t.shot('bridge-walk');
    await walkOn(BRIDGE.x[0] + 9, 0, BRIDGE.z, Math.PI / 2);
    await press('keydown');
    ok('the bridge leads to the production platform without a break', await t.until(() => { const s = window.__USE_APP.scene; return s.station === 'platform' && s.director.mode === 'walk'; }, 30000), await here());
    ok('and one stands on its deck', await t.until((x) => { const w = window.__USE_APP.scene.director.walker; return w.x < x - 0.6 && Math.abs(w.y) < 0.3; }, 15000, BRIDGE.x[0]), await here());
    await press('keyup');
    const bar = await stations();
    ok('the choice of the installation has followed', bar.on === 'platform', bar);
    await t.shot('bridge-end');
    await walkOn(BRIDGE.x[0] - 1.2, 0, BRIDGE.z, -Math.PI / 2);
    await press('keydown');
    ok('and back', await t.until(() => { const s = window.__USE_APP.scene; return s.station === 'rig' && s.director.mode === 'walk'; }, 30000), await here());
    await press('keyup');
    await walkOn(-9, cellar, 0, -Math.PI / 2);
    await t.p.waitForTimeout(600);
    ok('one can stand between the finished wells', Math.abs((await here())[3] - cellar) < 0.2, await here());
    await t.shot('wellhead-trees');
    ok('no errors on the way', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('places')) {
    t = await open({}, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await enter();
    await t.until(() => window.__USE_APP.scene.stations.platform, 40000);
    await t.p.waitForTimeout(1200);
    let v = await card();
    ok('markers name the places of the drilling rig, none under water', v.markers.length > 5 && v.markers.every((id) => /^hs-(ju|wh)-/.test(id)) && !v.markers.some((id) => /spudcans|seabed|conductor/.test(id)), v);
    await t.shot('places');
    await t.p.evaluate(() => window.__USE_APP.explore.openItem('hs-ju-jacking'));
    ok('a card opens, in Russian, and says where it is', await t.until(() => /буров/i.test(document.getElementById('sheet').innerText.split('\n')[0])), await card());
    await t.p.waitForTimeout(2500);
    await t.shot('place-card');
    // a place on the other installation, then one under water, then one on foot
    await t.p.evaluate(() => window.__USE_APP.explore.openItem('hs-pf-separators'));
    ok('a place on the platform takes the visitor there', await t.until(() => window.__USE_APP.scene.station === 'platform' && window.__USE_APP.explore.state.view === 'item'), await card());
    await t.p.waitForTimeout(2500);
    v = await card();
    ok('and the camera looks at it', Math.hypot(v.target[0] - AX + 16, v.target[2] - AZ - 5) < 8 && v.target[1] > 6 && /платформ/i.test(v.where) && v.wide <= 0, v);
    await t.shot('place-platform');
    await t.p.evaluate(() => window.__USE_APP.explore.openItem('hs-pf-piles'));
    ok('a place at the seabed is shown under water', await t.until(() => window.__USE_APP.scene.diving), await card());
    await t.p.waitForTimeout(2500);
    v = await card();
    ok('with the markers that are there', v.eye[1] < -21 && v.eye[1] > -70 && v.markers.length > 0 && v.markers.every((id) => /jacket|piles|conductors|pipeline/.test(id)), v);
    await t.shot('place-under');
    await t.p.evaluate(() => window.__USE_APP.explore.openItem('hs-pf-compressors'));
    ok('a place above the water brings the visitor up again', await t.until(() => !window.__USE_APP.scene.diving), await card());
    await t.p.waitForTimeout(1500);
    ok('there is a way on foot', await button('Подойти|Пойти|пешком'), await card());
    ok('it leads to the deck of the place', await t.until(() => { const d = window.__USE_APP.scene.director; return d.mode === 'walk' && Math.abs(d.walker.y - 7) < 0.6; }), await card());
    await t.p.waitForTimeout(1200);
    await t.shot('place-walk');
    // with the card closed, looking all around
    await t.p.click('#sheetClose');
    const seen = new Set();
    for (let k = 0; k < 6; k++) { await t.p.evaluate(() => window.__USE_APP.scene.director.look(Math.PI / 3, 0)); await t.p.waitForTimeout(700); for (const id of (await card()).markers) seen.add(id); }
    ok('where only the places of this deck have markers', seen.size > 3 && ![...seen].some((id) => /wells|manifold|metering|coolers|gas-drying|fire-pump/.test(id)), [...seen]);
    await t.p.evaluate(() => window.__USE_APP.explore.openItem('hs-pf-control'));
    await t.p.waitForTimeout(500);
    ok('the control room can be entered', await button('Войти|Зайти|внутрь'), await card());
    ok('and one stands in it', await t.until(([x, z]) => { const d = window.__USE_APP.scene.director; return d.mode === 'walk' && d.walker.x > x + 6.8 && d.walker.z < z - 4.5 && Math.abs(d.walker.y - 7) < 0.3; }, undefined, [AX, AZ]), await card());
    await t.p.waitForTimeout(1500);
    await t.shot('place-room');
    ok('no errors at the places', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('search')) {
    t = await open({}, { 'use.environment': 'offshore' });
    await enter();
    await t.until(() => window.__USE_APP.scene.stations.platform, 40000);
    const results = () => t.p.evaluate(() => [...document.querySelectorAll('#sheet .link')].filter((e) => e.getClientRects().length).map((e) => e.textContent));
    await t.p.click('#xSearch');
    await t.p.waitForTimeout(500);
    let r = await results();
    ok('the search offers places at sea', r.length > 5 && r.every((x) => /Drilling rig|Production platform/.test(x)), r);
    await t.p.fill('#sheet input', 'helideck');
    await t.p.waitForTimeout(400);
    r = await results();
    ok('both helidecks are found, the near one first', /Drilling rig/.test(r[0]) && r.some((x) => /Production platform/.test(x)), r);
    await t.shot('search');
    const ask = (text) => t.p.evaluate((x) => { const q = window.__USE_APP.explore.run(x); return [q.intent, q.itemId, q.reply]; }, text);
    let a = await ask('show me the gas drying column');
    ok('the helper shows a place on the other installation', a[0] === 'show' && await t.until(() => window.__USE_APP.scene.station === 'platform' && window.__USE_APP.explore.state.view === 'item'), a);
    a = await ask('take me under water');
    ok('goes under water', a[0] === 'dive' && await t.until(() => window.__USE_APP.scene.diving), a);
    a = await ask('back to the surface');
    ok('and up again', a[0] === 'dive' && await t.until(() => !window.__USE_APP.scene.diving), a);
    a = await ask('go to the drilling rig');
    ok('goes to the drilling rig', a[0] === 'station' && await t.until(() => window.__USE_APP.scene.station === 'rig'), a);
    a = await ask('sit at the console');
    ok('and says so when something is only on land', a[0] === 'unknown' && a[2].length > 20, a);
    await t.p.evaluate(() => window.__USE_APP.environment.set('onshore'));
    ok('on land again', await t.ready('onshore'), await t.state());
    a = await ask('show me the shale shakers');
    ok('the helper knows the land rig there', a[0] === 'show' && !/-ju-|-pf-/.test(a[1]), a);
    ok('no errors in the search', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  for (const lesson of ['learn', 'tours', 'games'].filter((x) => parts.includes(x))) { // tours, game and self-check (1g.6b)
    let slow = lesson === 'learn', v, bad;
    t = await open({ 'platform_main': () => (slow ? 'stall' : null) }, { 'use.environment': 'offshore' });
    const ev = (f, a) => t.p.evaluate(f, a);
    const E = () => ev(() => {
      const x = window.__USE_APP.explore.state, s = window.__USE_APP.scene, vis = (el) => Boolean(el && el.getClientRects().length), sheet = document.getElementById('sheet');
      return {
        view: x.view, tour: x.tour && x.tour.tourId, stop: x.tour && x.tour.index, game: x.game && x.game.place, station: s.station, diving: s.diving, step: document.body.dataset.step, title: vis(sheet) ? (sheet.querySelector('h2') || {}).textContent : null,
        toast: document.getElementById('toast').hidden ? null : document.getElementById('toast').textContent, buttons: [...sheet.querySelectorAll('.act')].filter(vis).map((b) => b.innerText.trim()), hud: vis(document.getElementById('taskHud')) ? document.getElementById('taskHud').innerText : null,
        raw: /\b(ui|offshoreLearning|tours|quiz|game)\.[a-z]/.test(document.body.innerText), wide: document.documentElement.scrollWidth - innerWidth, markers: [...document.querySelectorAll('#hotspotLayer button')].filter(vis).map((b) => b.dataset.hotspot),
      };
    });
    const press = (text) => ev((x) => { const b = [...document.querySelectorAll('#sheet .act, #sheet .link')].find((q) => q.getClientRects().length && q.textContent.includes(x)); if (b) b.click(); return Boolean(b); }, text);
    /** The place of the present stop stands in the free part of the picture. */
    const seen = () => ev(() => {
      const A = window.__USE_APP, h = A.hotspots.byId.get(A.hotspots.open), s = document.getElementById('sheet').getBoundingClientRect(), out = [];
      if (!h) return false;
      A.scene.project([h.bounds[0].map((v, i) => (v + h.bounds[1][i]) / 2)], out);
      const cx = ((out[0].x + 1) / 2) * innerWidth, cy = ((1 - out[0].y) / 2) * innerHeight;
      return !out[0].behind && cx > 0 && cx < innerWidth && cy > 60 && cy < innerHeight && !(cx > s.left && cx < s.right && cy > s.top && cy < s.bottom);
    });
    await t.ready('offshore');
    if (lesson === 'learn') {
    v = await t.state();
    ok('the start page offers lessons, practice and the self-check', v.starts.join() === 'explore,sea-tour,sea-mud,oil-path,geology,bit,place,lift,wells,separator,export,compressor,safety,muster,helideck,game,quiz,report' && v.wide <= 0, v);
    await t.shot('learn-home');
    await t.p.click('[data-start="oil-path"]');
    await t.p.waitForTimeout(600);
    v = await E();
    ok('a tour on the platform says that it is still loading', v.tour === null && v.step === 'explore' && /loading/i.test(v.toast || ''), v);
    ok('the six buttons of the bar hold their words', (await sea()).dock, await sea());
    slow = false;
    await t.end();

    t = await open({}, { 'use.environment': 'offshore' });
    await t.ready('offshore');
    await t.p.click('[data-start="oil-path"]');
    ok('it begins by itself as soon as the platform is there, under water', await t.until(() => { const s = window.__USE_APP.scene, x = window.__USE_APP.explore.state; return s.station === 'platform' && s.diving && x.tour && x.tour.tourId === 'oil-path'; }), await E());
    await t.p.waitForTimeout(700);
    await t.shot('tour-oil');
    }
    const walkThrough = async (id, n) => {
      const bad = [];
      for (let i = 0; i < n; i++) {
        await t.p.waitForTimeout(300);
        if (!(await t.until((k) => { const x = window.__USE_APP.explore.state.tour, s = window.__USE_APP.scene; return x && x.index === k && !document.getElementById('fade').classList.contains('on') && window.__USE_APP.explore.state.view === 'tour' && s.isReady(); }, 9000, i))) { bad.push(['stuck', i, await E()]); break; }
        await t.p.waitForTimeout(1700);
        const e = await E();
        if (!(await seen()) || e.raw || e.wide > 0) bad.push([i, e]);
        if (shotAt.includes(id + i)) await t.shot('tour-' + id + '-' + (i + 1));
        await press(i === n - 1 ? 'Finish' : 'Next');
      }
      return bad;
    };
    const shotAt = ['oil-path3', 'oil-path10', 'sea-tour1', 'sea-tour8', 'sea-tour12', 'sea-mud0', 'sea-mud4', 'sea-mud6'];
    if (lesson === 'learn') {
    bad = await walkThrough('oil-path', 12);
    ok('every stop of the way of oil and gas is in the picture', bad.length === 0, bad);
    ok('the end of the tour is above the water and leads to the exercise', await t.until(() => !window.__USE_APP.scene.diving) && await press('Put'), await E());
    const order = async () => { const task = await ev(() => { const o = window.__USE_APP.explore.state.order; return o && o.solution.map((id) => o.cards.find((c) => c.id === id).title); }); for (const x of task || []) await ev((y) => { [...document.querySelectorAll('.pick')].find((b) => b.textContent.replace(/^\d*/, '') === y).click(); }, x); return Boolean(task); };
    ok('the order can be put together', await order() && await press('Check') && /goes|pressure|shore/.test(await ev(() => document.querySelector('.feedback.ok').textContent)), await E());
    await t.shot('order');
    await press('Done');
    }

    if (lesson === 'tours') {
    await t.until(() => window.__USE_APP.scene.stations.platform, 60000);
    await t.p.click('[data-start="explore"]');
    await t.p.waitForTimeout(400);
    await ev(() => window.__USE_APP.explore.run('start the tour'));
    bad = await walkThrough('sea-tour', 16);
    ok('the tour of both installations changes over by itself and shows every stop', bad.length === 0, bad);
    v = await E();
    ok('it ends with the next tour', v.view === 'tour' && v.buttons.some((x) => /oil and gas/i.test(x)) && await t.until(() => !window.__USE_APP.scene.diving), v);
    await ev(() => window.__USE_APP.explore.run('follow the mud'));
    ok('from the platform the mud tour leads back to the rig', await t.until(() => { const x = window.__USE_APP.explore.state.tour; return x && x.tourId === 'sea-mud' && window.__USE_APP.scene.station === 'rig'; }), await E());
    bad = await walkThrough('sea-mud', 9);
    ok('every stop of the way of the mud is in the picture', bad.length === 0, bad);

    await ev(() => window.__USE_APP.explore.openItem('hs-pf-separators'));
    await t.until(() => window.__USE_APP.scene.station === 'platform' && window.__USE_APP.explore.state.view === 'item');
    await t.p.waitForTimeout(500);
    const links = await ev(() => [...document.querySelectorAll('#sheet [data-tour]')].map((b) => [b.dataset.tour, b.textContent]));
    ok('a card offers the tours that come past', links.length === 2 && links.every((x) => /stop \d+ of \d+/.test(x[1])), links);
    await ev(() => document.querySelector('#sheet [data-tour="oil-path"]').scrollIntoView({ block: 'center' }));
    await t.shot('card-tours');
    await ev(() => document.querySelector('#sheet [data-tour="oil-path"]').click());
    await t.p.waitForTimeout(500);
    v = await E();
    ok('and starts there', v.tour === 'oil-path' && v.stop === 3, v);
    }

    if (lesson === 'games') {
    await t.until(() => window.__USE_APP.scene.stations.platform, 60000);
    await t.p.click('[data-start="explore"]');
    for (const at of ['platform', 'rig']) {
      await ev((x) => window.__USE_APP.explore.run(x === 'rig' ? 'go to the drilling rig' : 'go to the platform'), at);
      await t.until((x) => window.__USE_APP.scene.station === x, 9000, at);
      await t.p.waitForTimeout(600);
      await ev(() => window.__USE_APP.explore.run('play the game'));
      await t.p.waitForTimeout(500);
      v = await E();
      ok('the game is played here: ' + at, v.game === at && /Find/.test(v.hud || '') && v.markers.length > 0 && v.wide <= 0, v);
      if (at === 'rig') await t.shot('game');
      for (let i = 0; i < 12 && (await E()).game; i++) await ev(() => { const g = window.__USE_APP.explore.state.game; window.__USE_APP.explore.markerTap(g.tasks[g.index].item); });
      ok('and ends with three stars', (await ev(() => document.querySelectorAll('.stars .on').length)) === 3, await E());
      await press('Close');
    }
    await ev(() => window.__USE_APP.i18n.setLang('ru'));
    await ev(() => window.__USE_APP.explore.run('проверь мои знания'));
    await t.p.waitForTimeout(500);
    const kinds = new Set(), wrongPlace = [];
    for (let i = 0; i < 10; i++) {
      const q = await ev(() => { const z = window.__USE_APP.explore.state.quiz, x = z.questions[z.index].q; return { kind: x.kind, prompt: x.prompt, answer: x.options ? x.options[x.key] : x.items || x.accept[0] }; });
      kinds.add(q.kind);
      if (q.kind === 'locate') {
        await t.until(() => document.getElementById('taskHud').getClientRects().length > 0 && !document.getElementById('fade').classList.contains('on'), 6000);
        const e = await E(), want = /-pf-|pedestal/.test(q.answer) ? 'platform' : 'rig';
        if (e.station !== want || !e.hud.includes(q.prompt)) wrongPlace.push([q, e]);
        await t.shot('quiz-locate');
        await ev((id) => window.__USE_APP.explore.markerTap(id), q.answer);
      } else if (q.kind === 'order') {
        await ev((ids) => { const z = window.__USE_APP.explore.state.quiz, c = z.questions[z.index].cards; const b = () => [...document.querySelectorAll('.pick')]; for (const id of ids) b()[c.indexOf(id)].click(); }, q.answer);
        await press('Ответить');
      } else await ev((a) => { [...document.querySelectorAll('.opt')].find((b) => b.textContent === a).click(); }, q.answer);
      await t.p.waitForTimeout(200);
      if (i === 0) await t.shot('quiz');
      await press(i === 9 ? 'Итог' : 'Дальше');
      await t.p.waitForTimeout(200);
    }
    v = await E();
    ok('the self-check asks on the right installation', wrongPlace.length === 0, wrongPlace);
    ok('and counts ten right answers, in Russian', v.view === 'summary' && /10 из 10/.test(v.title) && kinds.size === 4 && !v.raw, { v, kinds: [...kinds] });
    await t.shot('summary');
    }
    ok('no errors in the lessons: ' + lesson, errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('lift')) { // the lifting exercise beside the platform (1g.5b)
    let broken = true;
    t = await open({ 'vessel_main': () => (broken ? '404' : null) }, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await t.ready('offshore');
    const ev = (f, a) => t.p.evaluate(f, a);
    const T = () => ev(() => { const x = window.__USE_APP.explore.training, v = x.view; return { running: x.running, lesson: x.training && x.training.lesson, step: v && v.step && v.step.id, phase: v && v.phase, station: window.__USE_APP.scene.station, lifting: window.__USE_APP.scene.ops.running, text: document.getElementById('sheet').innerText.slice(0, 400) }; });
    /** Does what the help says, much faster than a person, until the step (or the end) is reached. */
    const follow = (step) => ev((id) => {
      const E = window.__USE_APP.explore, run = E.training.training, H = run.def.module.hints;
      for (let n = 0; n < 6000 && run.phase === 'run' && run.def.lesson.steps[run.index].id !== id; n++) { const h = H[run.helpKey]; if (h && h.cmd && n % 3 === 0) E.training.act(h.cmd, h.arg); E.tick(0.1); }
      return [run.phase, run.index, run.mistakes, run.helpKey];
    }, step);
    const fits = () => ev(() => { const b = [...document.querySelectorAll('.ctl .act')].filter((e) => e.getClientRects().length); return { n: b.length, cut: b.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().height < 40).map((e) => e.innerText), wide: document.documentElement.scrollWidth - innerWidth }; });
    ok('the start page offers it at sea', await ev(() => document.querySelector('[data-start="lift"]').getClientRects().length > 0 && !document.querySelector('[data-start="ops"]').getClientRects().length), await t.state());
    await t.p.click('[data-start="lift"]');
    await t.p.waitForTimeout(300);
    ok('its five lessons are listed', await ev(() => document.querySelectorAll('#sheet [data-lesson]').length) === 5, await T());
    await t.shot('lift-menu');
    await t.p.click('#sheet [data-lesson="sling"]');
    const again = () => t.p.locator('#sheet button', { hasText: 'Повторить' });
    ok('without the vessel it says so and offers another try', await again().waitFor({ timeout: 60000 }).then(() => true, () => false) && !(await T()).running, await T());
    await t.shot('lift-missing');
    broken = false;
    for (let k = 0; k < 3 && !(await T()).running; k++) { await again().click({ timeout: 40000 }).catch(() => {}); await t.until(() => window.__USE_APP.explore.training.view || [...document.querySelectorAll('#sheet button')].some((b) => /Повторить/.test(b.innerText)), 60000); await t.p.waitForTimeout(400); }
    let v = await T();
    ok('the second try begins on the platform', v.running && v.lesson === 'sling' && v.station === 'platform' && v.lifting === 'crane', v);
    let f = await fits();
    ok('every button of the crane fits', f.n >= 16 && f.cut.length === 0 && f.wide <= 0, f);
    const before = await camera();
    let end = await follow('attach');
    await t.p.waitForTimeout(800);
    ok('the hook comes to the tank by following the help', end[1] === 3 && end[2] === 0, end);
    const moved = async () => (await camera()).some((x, i) => Math.abs(x - before[i]) > 2);
    for (let k = 0; k < 20 && !(await moved()); k++) await t.p.waitForTimeout(300); // slow pictures in software rendering
    ok('and the camera rides along', await moved(), [before, await camera()]);
    ok('labels name the parts in Russian', await ev(() => [...document.querySelectorAll('#opsLabels .part')].map((e) => e.textContent).join()).then((x) => /Крюк/.test(x) && /Стропальщики/.test(x) && !/[a-z]/i.test(x)), await T());
    await t.shot('lift-sling');
    end = await follow('end');
    ok('the first guided lesson ends without a mistake', end[0] === 'done' && end[2] === 0, end);
    await ev(() => window.__USE_APP.explore.training.start('crane', 'carry', null, 3));
    await t.until(() => { const x = window.__USE_APP.explore.training; return x.training && x.training.lesson === 'carry' && x.view; });
    end = await follow('land');
    await t.p.waitForTimeout(1500);
    ok('the load hangs above the marks', end[1] === 3 && end[2] === 0, end);
    await t.shot('lift-land');
    await ev(() => window.__USE_APP.i18n.setLang('en'));
    await t.p.waitForTimeout(500);
    v = await T();
    ok('the language changes in the middle of the lift, and nothing else', v.step === 'land' && /Set it down/.test(v.text) && !/[а-яё]/i.test(v.text), v);
    f = await fits();
    ok('the English buttons fit too', f.cut.length === 0 && f.wide <= 0, f);
    end = await follow('end');
    ok('the load is set down, freed and the hook is up', end[0] === 'done' && end[2] === 0, end);
    await t.p.waitForTimeout(600);
    ok('the result is shown and remembered', await ev(() => document.querySelectorAll('#sheet .stars .on').length === 3 && window.__USE_APP.explore.training.progress.get('crane', 'carry')), await T());
    await t.shot('lift-done');
    await ev(() => window.__USE_APP.explore.training.start('crane', 'deliver', null, 5));
    await t.until(() => { const x = window.__USE_APP.explore.training; return x.training && x.training.lesson === 'deliver' && x.view; });
    await t.p.waitForTimeout(500);
    ok('the assessment names a load and gives no help', await ev(() => { const v = window.__USE_APP.explore.training.view; return v.help === null && /container|basket|tank/.test(v.readouts.find((r) => r.id === 'wanted').text); }), await T());
    await t.shot('lift-deliver');
    await ev(() => window.__USE_APP.explore.training.leave());
    await t.p.waitForTimeout(500);
    ok('leaving gives the crane back to its film', await ev(() => !window.__USE_APP.scene.ops.running && !window.__USE_APP.explore.training.running && document.querySelectorAll('#opsLabels .part').length === 0 && !document.getElementById('sheet').getClientRects().length), await T());
    ok('the platform has its markers and the switch for them', (await t.state()).markers === 33 && await ev(() => window.__USE_APP.hotspots.list.every((h) => h.station === 'platform') && !document.getElementById('hotspotToggle').hidden), await t.state());
    await ev(() => window.__USE_APP.explore.openItem('hs-supply-vessel', { speak: false }));
    await t.p.waitForTimeout(600);
    ok('and the card of the vessel offers the lift', await ev(() => { const x = document.getElementById('sheet').innerText; return /Platform supply vessel/.test(x) && /Beside the platform/i.test(x) && /Operate/.test(x); }), await T());
    await t.shot('lift-card');
    await ev(() => { window.__USE_APP.explore.training.start('crane', 'practice', null, 1); });
    await t.until(() => window.__USE_APP.explore.training.running);
    await ev(() => window.__USE_APP.environment.set('onshore'));
    ok('Onshore can be entered from the middle of a lift', await t.ready('onshore') && await ev(() => !window.__USE_APP.explore.training.running), await t.state());
    ok('and has all its own markers and lessons', (await t.state()).markers > 10 && await ev(() => { window.__USE_APP.explore.training.openMenu(); return document.querySelectorAll('#sheet [data-module]').length >= 10 && !document.querySelector('#sheet [data-module="crane"]'); }), await t.state());
    ok('no errors in the lifting exercise', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('separator')) { // the test separator on the platform (1h.7d)
    let broken = true;
    t = await open({ 'test_separator.glb': () => (broken ? '404' : null) }, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await t.ready('offshore');
    const ev = (f, a) => t.p.evaluate(f, a);
    const { T, follow, begin, fits } = exercise(t, 'separator');
    /** What the picture shows of the vessel: is it closed, and which of the things inside are there? */
    const vessel = () => ev(() => { const r = window.__USE_APP.scene.root, on = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; }, g = r.getObjectByName('separator-inside'); let cover = null, inside = 0; r.traverse((o) => { if (o.isMesh && /^move_cover/.test(o.name) && o.getWorldPosition(new o.position.constructor()).x < -60) cover = on(o); }); if (g) for (const o of g.children) if (on(o)) inside += 1; return { cover, inside }; });
    ok('the start page offers it at sea', await ev(() => document.querySelector('[data-start="separator"]').getClientRects().length > 0), await t.state());
    await t.p.click('[data-start="separator"]');
    await t.p.waitForTimeout(400);
    ok('its six lessons are listed', await ev(() => document.querySelectorAll('#sheet [data-lesson]').length) === 6, await T());
    await t.shot('sep-menu');
    await t.p.click('#sheet [data-lesson="works"]');
    const again = () => t.p.locator('#sheet button', { hasText: 'Повторить' });
    ok('without its model it says so and offers another try', await again().waitFor({ timeout: 90000 }).then(() => true, () => false) && !(await T()).running, await T());
    broken = false;
    for (let k = 0; k < 3 && !(await T()).running; k++) { await again().click({ timeout: 40000 }).catch(() => {}); await t.until(() => window.__USE_APP.explore.training.view || [...document.querySelectorAll('#sheet button')].some((b) => /Повторить/.test(b.innerText)), 60000); await t.p.waitForTimeout(400); }
    let v = await T();
    ok('the second try begins on the platform, with the drawing', v.running && v.lesson === 'works' && v.ops === 'separator' && v.station === 'platform' && v.side === 1, v);
    await t.p.waitForTimeout(1500);
    let s = await vessel();
    ok('the vessel is cut open and one sees into it', s.cover === false && s.inside > 3, s);
    await t.shot('sep-open');
    const steps = [];
    for (let k = 0; k < 7; k++) {
      steps.push(await ev(() => { const x = window.__USE_APP.explore, v = x.training.view; for (let i = 0; i < 900 && x.training.training.demo; i++) x.tick(0.1); return [v.step.id, x.training.training.demo === null]; }));
      await t.p.waitForTimeout(500);
      if (k === 2) { const a = await ev(() => JSON.stringify(window.__USE_APP.explore.training.view.machine)); await ev(() => { for (let i = 0; i < 600; i++) window.__USE_APP.explore.tick(0.1); }); ok('it waits for somebody who reads slowly', a === await ev(() => JSON.stringify(window.__USE_APP.explore.training.view.machine)), a); }
      await ev(() => document.querySelector('#sheetActions .act.main').click());
    }
    ok('seven steps are shown to the end', steps.length === 7 && steps.every((x) => x[1]) && (await T()).phase === 'done', [steps, await T()]);
    await begin('start', 3);
    let f = await fits();
    ok('every button fits', f.n >= 18 && f.cut.length === 0 && f.wide <= 0, f);
    let end = await follow('steady');
    await t.p.waitForTimeout(1200);
    ok('the well flows in and all outlets are open', end[1] === 5 && end[2] === 0, end);
    ok('labels name the parts in Russian', await ev(() => [...document.querySelectorAll('#opsLabels .part')].map((e) => e.textContent).join()).then((x) => /Сепаратор/.test(x) && !/[a-z]/i.test(x)), await T());
    await t.shot('sep-steady');
    await ev(() => window.__USE_APP.i18n.setLang('en'));
    await t.p.waitForTimeout(500);
    v = await T();
    ok('the language changes in the middle, and nothing else', v.step === 'steady' && /settle/i.test(v.text) && !/[а-яё]/i.test(v.text), v);
    f = await fits();
    ok('the English buttons fit too', f.cut.length === 0 && f.wide <= 0, f);
    end = await follow('end');
    ok('it settles, without a mistake', end[0] === 'done' && end[2] === 0 && await ev(() => window.__USE_APP.explore.training.progress.get('separator', 'start')), end);
    for (const l of ['measure', 'stop']) { await begin(l, 4); end = await follow('-'); ok(l + ' can be done by following the help', end[0] === 'done' && end[2] === 0, end); }
    await t.p.waitForTimeout(600);
    await t.shot('sep-stop');
    await begin('practice', 1);
    v = await ev(() => { const E = window.__USE_APP.explore; E.training.act('setGas', 'shut'); const run = E.training.training; for (let i = 0; i < 900 && !run.view.tripP; i++) E.tick(0.1); for (let i = 0; i < 30; i++) E.tick(0.1); return run.view; });
    ok('without a way for the gas the inlet shuts by itself', v.tripP && !v.inletOpen, v);
    await t.p.waitForTimeout(900);
    await t.shot('sep-trip');
    await begin('drift', 5);
    ok('the assessment asks for the cause and gives no help', await ev(() => { const v = window.__USE_APP.explore.training.view; return v.help === null && document.querySelectorAll('#sheet .opts .opt').length === 4; }), await T());
    await ev(() => window.__USE_APP.explore.training.leave());
    await t.p.waitForTimeout(900);
    v = await T();
    await ev(() => window.__USE_APP.explore.openItem('hs-pf-test-separator', { speak: false }));
    /** The simple shape stands where the detailed vessel was: points of it, in the world. */
    const simple = () => ev(() => { let n = 0; window.__USE_APP.scene.root.traverse((o) => { if (!/^joined__/.test(o.name) || !o.visible) return; const g = o.geometry, p = new o.position.constructor(); for (const i of g.index.array) { p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld); if (p.x > -95.5 && p.x < -88 && p.y > 0.3 && p.y < 3 && p.z > 14.8 && p.z < 17.2) n += 1; } }); return n; });
    let far = 0;
    for (let k = 0; k < 30 && !((s = await vessel()).cover || (far = await simple()) > 900); k++) await t.p.waitForTimeout(400); // a tier without close-ups has only the simple shape
    ok('leaving closes the vessel and takes the drawing away', !v.ops && !v.running && v.side === 0 && (s.cover === true || far > 900) && s.inside < 6, [v, s, far]);
    await t.p.waitForTimeout(1500);
    await t.shot('sep-card');
    await ev(() => window.__USE_APP.explore.openItem('hs-pf-well-panel', { speak: false }));
    await t.p.waitForTimeout(600);
    ok('and the card of the well panel offers the exercise', await ev(() => /Operate/.test(document.getElementById('sheet').innerText)), await T());
    await ev(() => window.__USE_APP.environment.set('onshore'));
    ok('Onshore has no such exercise', await t.ready('onshore') && await ev(() => { window.__USE_APP.explore.training.openMenu(); return !document.querySelector('#sheet [data-module="separator"]'); }), await t.state());
    ok('no errors in the exercise at the separator', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('wells')) { // well, Christmas tree, manifold and the panel of the wells (1h.7i)
    t = await open({}, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await t.ready('offshore');
    const ev = (f, a) => t.p.evaluate(f, a), { T, follow, begin, fits } = exercise(t, 'wells');
    ok('the start page offers the well at sea', await ev(() => document.querySelector('[data-start="wells"]').getClientRects().length > 0), await t.state());
    await t.p.click('[data-start="wells"]');
    await t.p.waitForTimeout(400);
    ok('its seven lessons are listed', await ev(() => document.querySelectorAll('#sheet [data-lesson]').length) === 7, await T());
    await begin('works', 2);
    let v = await T();
    ok('the first begins on the platform, with the drawing', v.running && v.ops === 'wells' && v.station === 'platform' && v.side === 1, v);
    const steps = [];
    for (let k = 0; k < 7; k++) {
      steps.push(await ev(() => { const x = window.__USE_APP.explore, v = x.training.view; for (let i = 0; i < 1200 && x.training.training.demo; i++) x.tick(0.1); return [v.step.id, x.training.training.demo === null]; }));
      await t.p.waitForTimeout(400);
      if (k === 4) await t.shot('well-ways');
      await ev(() => document.querySelector('#sheetActions .act.main').click());
    }
    ok('seven steps are shown to the end', steps.length === 7 && steps.every((x) => x[1]) && (await T()).phase === 'done', [steps, await T()]);
    await begin('start', 3);
    let f = await fits();
    ok('every button fits', f.n >= 9 && f.cut.length === 0 && f.wide <= 0, f);
    let end = await follow('load');
    await t.p.waitForTimeout(1200);
    ok('the well flows, without a mistake', end[1] === 5 && end[2] === 0, end);
    await t.shot('well-load');
    await ev(() => window.__USE_APP.i18n.setLang('en'));
    await t.p.waitForTimeout(500);
    v = await T(); f = await fits();
    ok('the language changes in the middle, and the English buttons fit too', v.step === 'load' && !/[а-яё]/i.test(v.text) && f.cut.length === 0 && f.wide <= 0, [v, f]);
    end = await follow('end');
    ok('it ends well and is remembered', end[0] === 'done' && end[2] === 0 && await ev(() => window.__USE_APP.explore.training.progress.get('wells', 'start')), end);
    for (const l of ['test', 'stop', 'after']) { await begin(l, 4); end = await follow('-'); ok(l + ' can be done by following the help', end[0] === 'done' && end[2] === 0, end); }
    await begin('practice', 1);
    v = await ev(() => { const E = window.__USE_APP.explore, run = E.training.training; E.training.act('shutMain'); for (let i = 0; i < 900 && !run.view.trip; i++) E.tick(0.1); for (let i = 0; i < 80; i++) E.tick(0.1); return run.view; });
    ok('without a way on the well shuts itself, but not the valve deep in it', v.trip === 'high' && v.wing === 0 && v.master === 0 && v.deep === 1 && !v.flows, v);
    await t.p.waitForTimeout(900);
    await t.shot('well-trip');
    await begin('drift', 5);
    ok('the assessment asks for the cause and gives no help', await ev(() => { const v = window.__USE_APP.explore.training.view; return v.help === null && document.querySelectorAll('#sheet .opts .opt').length === 4; }), await T());
    await ev(() => window.__USE_APP.explore.training.leave());
    await t.p.waitForTimeout(900);
    v = await T();
    ok('leaving takes the drawing away', !v.ops && !v.running && v.side === 0, v);
    for (const id of ['hs-pf-wells', 'hs-pf-well-panel', 'hs-pf-manifold']) {
      await ev((x) => window.__USE_APP.explore.openItem(x, { speak: false }), id);
      await t.p.waitForTimeout(600);
      ok(`the card of ${id} offers the exercise`, await ev(() => /Operate/.test(document.getElementById('sheet').innerText)), await T());
    }
    await ev(() => window.__USE_APP.environment.set('onshore'));
    ok('Onshore has no such exercise', await t.ready('onshore') && await ev(() => { window.__USE_APP.explore.training.openMenu(); return !document.querySelector('#sheet [data-module="wells"]'); }), await t.state());
    ok('no errors in the exercise at the well', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('export')) { // the export pumps and the oil meters (1h.7d3)
    t = await open({}, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await t.ready('offshore');
    const ev = (f, a) => t.p.evaluate(f, a), { T, follow, begin, fits } = exercise(t, 'export');
    ok('the start page offers the pumps at sea', await ev(() => document.querySelector('[data-start="export"]').getClientRects().length > 0), await t.state());
    await t.p.click('[data-start="export"]');
    await t.p.waitForTimeout(400);
    ok('their six lessons are listed', await ev(() => document.querySelectorAll('#sheet [data-lesson]').length) === 6, await T());
    await begin('works', 2);
    let v = await T();
    ok('the first begins on the platform, with the drawing', v.running && v.ops === 'export' && v.station === 'platform' && v.side === 1, v);
    const steps = [];
    let meters = null;
    for (let k = 0; k < 7; k++) {
      steps.push(await ev(() => { const x = window.__USE_APP.explore, v = x.training.view; for (let i = 0; i < 900 && x.training.training.demo; i++) x.tick(0.1); return [v.step.id, x.training.training.demo === null]; }));
      if (steps[k][0] === 'meters') meters = await ev(() => { const m = window.__USE_APP.explore.training.view.machine; return [m.meterA, m.meterB]; });
      await t.p.waitForTimeout(400);
      await ev(() => document.querySelector('#sheetActions .act.main').click());
    }
    ok('seven steps are shown to the end', steps.length === 7 && steps.every((x) => x[1]) && (await T()).phase === 'done', [steps, await T()]);
    ok('with the same oil through both, the two meters show the same', meters && Math.abs(meters[0] - meters[1]) <= 1 && meters[0] > 90, meters);
    await begin('start', 3);
    let f = await fits();
    ok('every button fits', f.n >= 12 && f.cut.length === 0 && f.wide <= 0, f);
    // two pumps with the same parts: the label at a pump works that pump and no other
    const labels = () => ev(() => [...document.querySelectorAll('#opsLabels .part')].filter((e) => e.getClientRects().length).map((e) => e.textContent));
    await t.p.waitForTimeout(1500);
    const names = await labels(), was = await ev(() => { const m = window.__USE_APP.explore.training.view.machine; return [m.suctionOpenA, m.suctionOpenB]; });
    ok('labels name the pump of the step only, in Russian', names.length > 1 && names.every((x) => !/1 ·/.test(x) && !/[a-z]/i.test(x)) && names.some((x) => /2 ·/.test(x)), names);
    await ev(() => [...document.querySelectorAll('#opsLabels .part')].find((e) => /^Вход 2/.test(e.textContent)).click());
    await t.p.waitForTimeout(500);
    const now = await ev(() => { const m = window.__USE_APP.explore.training.view.machine; return [m.suctionOpenA, m.suctionOpenB]; });
    ok('a tap at the second pump opens its valve and leaves the first alone', was[0] === true && was[1] === false && now[0] === true && now[1] === true, [was, now]);
    let end = await follow('watch');
    await t.p.waitForTimeout(1200);
    ok('the second pump helps, without a mistake', end[1] === 4 && end[2] === 0, end);
    await t.shot('exp-watch');
    await ev(() => window.__USE_APP.i18n.setLang('en'));
    await t.p.waitForTimeout(500);
    v = await T(); f = await fits();
    ok('the language changes in the middle, and the English buttons fit too', v.step === 'watch' && !/[а-яё]/i.test(v.text) && f.cut.length === 0 && f.wide <= 0, [v, f]);
    end = await follow('end');
    ok('it ends well and is remembered', end[0] === 'done' && end[2] === 0 && await ev(() => window.__USE_APP.explore.training.progress.get('export', 'start')), end);
    for (const l of ['change', 'trust']) { await begin(l, 4); end = await follow('-'); ok(l + ' can be done by following the help', end[0] === 'done' && end[2] === 0, end); }
    await t.p.waitForTimeout(600);
    await t.shot('exp-trust');
    await begin('practice', 1);
    v = await ev(() => { const E = window.__USE_APP.explore, run = E.training.training; E.training.act('shutSuctionA'); for (let i = 0; i < 900 && !run.view.tripA; i++) E.tick(0.1); for (let i = 0; i < 60; i++) E.tick(0.1); return run.view; });
    ok('without oil the pump is stopped by its protection', v.tripA && !v.runA, v);
    await t.p.waitForTimeout(900);
    await t.shot('exp-trip');
    await begin('drift', 5);
    ok('the assessment asks for the cause and gives no help', await ev(() => { const v = window.__USE_APP.explore.training.view; return v.help === null && document.querySelectorAll('#sheet .opts .opt').length >= 3; }), await T());
    await ev(() => window.__USE_APP.explore.training.leave());
    await t.p.waitForTimeout(900);
    v = await T();
    ok('leaving takes the drawing away', !v.ops && !v.running && v.side === 0, v);
    await ev(() => window.__USE_APP.explore.openItem('hs-pf-metering', { speak: false }));
    await t.p.waitForTimeout(600);
    ok('and the card of the metering offers the exercise', await ev(() => /Operate/.test(document.getElementById('sheet').innerText)), await T());
    ok('no errors in the exercise at the pumps', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('compressor')) { // the gas compressor with its cooler (1h.7h)
    t = await open({}, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await t.ready('offshore');
    const ev = (f, a) => t.p.evaluate(f, a), { T, follow, begin, fits } = exercise(t, 'compressor');
    ok('the start page offers the compressor at sea', await ev(() => document.querySelector('[data-start="compressor"]').getClientRects().length > 0), await t.state());
    await t.p.click('[data-start="compressor"]');
    await t.p.waitForTimeout(400);
    ok('its six lessons are listed', await ev(() => document.querySelectorAll('#sheet [data-lesson]').length) === 6, await T());
    await begin('works', 2);
    let v = await T();
    ok('the first begins on the platform, with the drawing', v.running && v.ops === 'compressor' && v.station === 'platform' && v.side === 1, v);
    const steps = [];
    for (let k = 0; k < 7; k++) {
      steps.push(await ev(() => { const x = window.__USE_APP.explore, v = x.training.view; for (let i = 0; i < 900 && x.training.training.demo; i++) x.tick(0.1); return [v.step.id, x.training.training.demo === null]; }));
      await t.p.waitForTimeout(400);
      if (k === 6) await t.shot('gas-guard');
      await ev(() => document.querySelector('#sheetActions .act.main').click());
    }
    ok('seven steps are shown to the end', steps.length === 7 && steps.every((x) => x[1]) && (await T()).phase === 'done', [steps, await T()]);
    await begin('start', 3);
    let f = await fits();
    ok('every button fits', f.n >= 9 && f.cut.length === 0 && f.wide <= 0, f);
    let end = await follow('load');
    await t.p.waitForTimeout(1200);
    ok('the machine runs with the gas going round, without a mistake', end[1] === 4 && end[2] === 0, end);
    await t.shot('gas-load');
    await ev(() => window.__USE_APP.i18n.setLang('en'));
    await t.p.waitForTimeout(500);
    v = await T(); f = await fits();
    ok('the language changes in the middle, and the English buttons fit too', v.step === 'load' && !/[а-яё]/i.test(v.text) && f.cut.length === 0 && f.wide <= 0, [v, f]);
    end = await follow('end');
    ok('it ends well and is remembered', end[0] === 'done' && end[2] === 0 && await ev(() => window.__USE_APP.explore.training.progress.get('compressor', 'start')), end);
    for (const l of ['stop', 'after']) { await begin(l, 4); end = await follow('-'); ok(l + ' can be done by following the help', end[0] === 'done' && end[2] === 0, end); }
    await begin('practice', 1);
    v = await ev(() => { const E = window.__USE_APP.explore, run = E.training.training; E.training.act('oilOff'); for (let i = 0; i < 900 && !run.view.trip; i++) E.tick(0.1); for (let i = 0; i < 60; i++) E.tick(0.1); return run.view; });
    ok('without oil the machine is stopped by its protection, and the first lamp says so', v.trip === 'oil' && v.first === 'oil' && !v.run, v);
    await t.p.waitForTimeout(900);
    await t.shot('gas-trip');
    await begin('drift', 5);
    ok('the assessment asks for the cause and gives no help', await ev(() => { const v = window.__USE_APP.explore.training.view; return v.help === null && document.querySelectorAll('#sheet .opts .opt').length >= 3; }), await T());
    await ev(() => window.__USE_APP.explore.training.leave());
    await t.p.waitForTimeout(900);
    v = await T();
    ok('leaving takes the drawing away', !v.ops && !v.running && v.side === 0, v);
    await ev(() => window.__USE_APP.explore.openItem('hs-pf-compressors', { speak: false }));
    await t.p.waitForTimeout(600);
    ok('and the card of the compressors offers the exercise', await ev(() => /Operate/.test(document.getElementById('sheet').innerText)), await T());
    ok('no errors in the exercise at the compressor', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('safety')) { // detectors, alarm, shutdown and fire water (1h.7f)
    t = await open({}, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await t.ready('offshore');
    const ev = (f, a) => t.p.evaluate(f, a), { T, follow, begin, fits } = exercise(t, 'safety');
    /** What of the fire is in the picture. */
    const shown = () => ev(() => { const o = {}; window.__USE_APP.scene.root.traverse((x) => { if (['pool-fire', 'spray', 'wall-screens'].includes(x.name)) { let v = true; for (let q = x; q; q = q.parent) v = v && q.visible; o[x.name] = v; } }); return o; });
    ok('the start page offers alarm and fire water', await ev(() => document.querySelector('[data-start="safety"]').getClientRects().length > 0), await t.state());
    await t.p.click('[data-start="safety"]');
    await t.p.waitForTimeout(400);
    ok('its six lessons are listed', await ev(() => document.querySelectorAll('#sheet [data-lesson]').length) === 6, await T());
    await begin('works', 2);
    let v = await T();
    ok('the first begins on the platform, with the drawing', v.running && v.ops === 'safety' && v.station === 'platform' && v.side === 1, v);
    const steps = [], fire = [];
    for (let k = 0; k < 7; k++) {
      steps.push(await ev(() => { const x = window.__USE_APP.explore, v = x.training.view; for (let i = 0; i < 1500 && x.training.training.demo; i++) x.tick(0.1); return [v.step.id, x.training.training.demo === null]; }));
      await t.p.waitForTimeout(900);
      fire.push((await shown())['pool-fire']);
      if (steps[k][0] === 'flames') await t.shot('safe-flames');
      await ev(() => document.querySelector('#sheetActions .act.main').click());
    }
    ok('seven steps are shown to the end', steps.length === 7 && steps.every((x) => x[1]) && (await T()).phase === 'done', [steps, await T()]);
    ok('the fire is there when the flames are seen and gone at the end', fire[0] === false && fire[4] === true && fire[6] === false, fire);
    await begin('leak', 3);
    let f = await fits();
    ok('every button fits', f.n >= 7 && f.cut.length === 0 && f.wide <= 0, f);
    let end = await follow('stop');
    await t.p.waitForTimeout(1200);
    ok('people are warned before the machines are stopped, without a mistake', end[1] === 3 && end[2] === 0, end);
    await ev(() => window.__USE_APP.i18n.setLang('en'));
    await t.p.waitForTimeout(500);
    v = await T(); f = await fits();
    ok('the language changes in the middle, and the English buttons fit too', v.step === 'stop' && !/[а-яё]/i.test(v.text) && f.cut.length === 0 && f.wide <= 0, [v, f]);
    end = await follow('-');
    ok('it ends well and is remembered', end[0] === 'done' && end[2] === 0 && await ev(() => window.__USE_APP.explore.training.progress.get('safety', 'leak')), end);
    await begin('test', 2); end = await follow('-'); ok('the fire pump can be tried out by following the help', end[0] === 'done' && end[2] === 0, end);
    await begin('fire', 4);
    await t.p.waitForTimeout(900);
    v = await shown();
    ok('oil burns, water falls', v['pool-fire'] === true && v.spray === true, v);
    await t.shot('safe-fire');
    ok('the first oil pump of the picture has stopped as well', await ev(() => window.__USE_APP.explore.training.view.machine.plantOn === false), await T());
    end = await follow('-');
    ok('and the fire can be put out by following the help', end[0] === 'done' && end[2] === 0, end);
    await begin('watch', 5);
    ok('the assessment asks for the cause and gives no help', await ev(() => { const v = window.__USE_APP.explore.training.view; return v.help === null && document.querySelectorAll('#sheet .opts .opt').length >= 3; }), await T());
    await ev(() => window.__USE_APP.explore.training.leave());
    await t.p.waitForTimeout(900);
    v = await T(); f = await shown();
    ok('leaving takes the drawing, the fire and the water away', !v.ops && !v.running && v.side === 0 && !f['pool-fire'] && !f.spray, [v, f]);
    ok('the screens of the control room stay', f['wall-screens'] === true, f);
    await ev(() => window.__USE_APP.explore.openItem('hs-pf-fire-pump', { speak: false }));
    await t.p.waitForTimeout(600);
    ok('and the card of the fire pump offers the exercise', await ev(() => /Operate/.test(document.getElementById('sheet').innerText)), await T());
    ok('no errors in the exercise on alarm and fire water', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('muster')) { // people at the muster area, and the lifeboat (1h.7f2)
    t = await open({}, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await t.ready('offshore');
    const ev = (f, a) => t.p.evaluate(f, a), { T, follow, begin, fits } = exercise(t, 'muster');
    /** Where the boat and the people of the list are, counted like the platform. */
    const shown = () => ev(() => { const { scene } = window.__USE_APP, hull = scene.root.getObjectByName('lifeboat'), at = (p) => [p.pos.x, p.pos.y, p.pos.z].map((v) => Math.round(v * 100) / 100); return { boat: hull ? hull.position.toArray().map((v) => Math.round(v * 100) / 100) : null, crew: scene.people.filter((p) => p.id && p.id.startsWith('pf-crew') && !p.route).map((p) => [p.id, ...at(p)]) }; });
    ok('the start page offers the muster area and the lifeboat', await ev(() => document.querySelector('[data-start="muster"]').getClientRects().length > 0), await t.state());
    await ev(() => window.__USE_APP.scene.goTo('platform'));
    await t.p.waitForTimeout(600);
    const home = await shown();
    await t.p.click('[data-start="muster"]');
    await t.p.waitForTimeout(400);
    ok('its lessons are listed', await ev(() => document.querySelectorAll('#sheet [data-lesson]').length) === 8, await T());
    await begin('works', 2);
    let v = await T();
    ok('the first begins on the platform, with the drawing', v.running && v.ops === 'muster' && v.station === 'platform' && v.side === 1, v);
    const steps = [], boats = [];
    for (let k = 0; k < 9 && (await T()).phase !== 'done'; k++) {
      steps.push(await ev(() => { const x = window.__USE_APP.explore, v = x.training.view; for (let i = 0; i < 1500 && x.training.training.demo; i++) x.tick(0.1); return [v.step.id, x.training.training.demo === null]; }));
      await t.p.waitForTimeout(900);
      boats.push((await shown()).boat);
      await t.shot('muster-' + steps[k][0]);
      await ev(() => document.querySelector('#sheetActions .act.main').click());
    }
    ok('every step is shown to the end', steps.length >= 6 && steps.every((x) => x[1]) && (await T()).phase === 'done', [steps, await T()]);
    ok('the boat hangs at first, then swims and leaves', boats[0] && Math.hypot(...boats[0]) < 0.05 && boats.some((b) => b[1] < -15 && Math.hypot(b[0], b[2]) < 1) && boats[boats.length - 1][0] > 10, boats);
    await begin('count', 3);
    let f = await fits();
    ok('every button fits', f.n >= 5 && f.cut.length === 0 && f.wide <= 0, f);
    let end = await follow('tell');
    await t.p.waitForTimeout(1200);
    ok('one is missing, and that is found by counting, without a mistake', end[2] === 0 && await ev(() => { const m = window.__USE_APP.explore.training.view.machine; return m.gathered && m.heads === 8 && m.tags === 8; }), end);
    const there = (await shown()).crew.filter(([, x, y, z]) => x > -49.5 && x < -46.5 && y < 0.3 && z > 17.9 && z < 21.8);
    ok('eight people stand there, each in an own place', there.length === 8 && new Set(there.map((p) => p.slice(1).join())).size === 8, there);
    await t.shot('muster-people');
    await ev(() => window.__USE_APP.i18n.setLang('en'));
    await t.p.waitForTimeout(500);
    v = await T(); f = await fits();
    ok('the language changes in the middle, and the English buttons fit too', v.step === 'tell' && !/[а-яё]/i.test(v.text) && f.cut.length === 0 && f.wide <= 0, [v, f]);
    end = await follow('-');
    ok('it ends well and is remembered', end[0] === 'done' && end[2] === 0 && await ev(() => window.__USE_APP.explore.training.progress.get('muster', 'count')), end);
    await begin('drill', 5); end = await follow('-'); ok('the empty boat goes down and comes up again by following the help', end[0] === 'done' && end[2] === 0, end);
    await begin('leave', 7);
    f = await fits();
    ok('the buttons in the boat fit', f.n >= 9 && f.cut.length === 0 && f.wide <= 0, f);
    end = await follow('-');
    await t.p.waitForTimeout(900);
    const away = await shown();
    ok('and everybody leaves by following the help', end[0] === 'done' && end[2] === 0 && away.boat[0] > 20 && away.boat[1] < -15, [end, away.boat]);
    await t.shot('muster-away');
    await begin('watch', 3);
    ok('the assessment gives no help', await ev(() => window.__USE_APP.explore.training.view.help === null), await T());
    await ev(() => window.__USE_APP.explore.training.leave());
    await t.p.waitForTimeout(1500);
    v = await T();
    const back = await shown(), moved = back.crew.filter(([id, ...at]) => { const h = home.crew.find((c) => c[0] === id); return !h || Math.hypot(...at.map((x, i) => x - h[i + 1])) > 0.3; });
    ok('leaving takes the drawing away, and boat and people are back in their places', !v.ops && !v.running && v.side === 0 && moved.length === 0 && Math.hypot(...back.boat) < 0.05, [v, back.boat, moved]);
    await ev(() => window.__USE_APP.explore.openItem('hs-pf-lifeboats', { speak: false }));
    ok('and the card of the lifeboats offers the exercise', await t.until(() => /Operate/.test(document.getElementById('sheet').innerText), 20000).then(() => true, () => false), await T());
    ok('no errors in the exercise with the lifeboat', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('helideck')) { // a helicopter lands on the platform (1h.7f3)
    t = await open({}, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await t.ready('offshore');
    const ev = (f, a) => t.p.evaluate(f, a), { T, follow, begin, fits } = exercise(t, 'helideck');
    /** Where the helicopter is, counted like the platform; and the crew. */
    const shown = () => ev(() => { const { scene } = window.__USE_APP, hull = scene.root.getObjectByName('flyer'), r = (v) => Math.round(v * 100) / 100; return { heli: hull && hull.visible ? hull.position.toArray().map(r) : null, crew: scene.people.filter((p) => p.id && p.id.startsWith('pf-crew') && !p.route).map((p) => [p.id, r(p.pos.x), r(p.pos.y), r(p.pos.z)]) }; });
    ok('the start page offers the helideck', await ev(() => document.querySelector('[data-start="helideck"]').getClientRects().length > 0), await t.state());
    await ev(() => window.__USE_APP.scene.goTo('platform'));
    await t.p.waitForTimeout(600);
    const home = await shown();
    ok('no helicopter is there before the exercise', home.heli === null, home.heli);
    await t.p.click('[data-start="helideck"]');
    await t.p.waitForTimeout(400);
    ok('its lessons are listed', await ev(() => document.querySelectorAll('#sheet [data-lesson]').length) === 7, await T());
    await begin('works', 2);
    let v = await T();
    ok('the first begins on the platform, with the drawing', v.running && v.ops === 'helideck' && v.station === 'platform' && v.side === 1, v);
    const steps = [], ways = [];
    for (let k = 0; k < 9 && (await T()).phase !== 'done'; k++) {
      steps.push(await ev(() => { const x = window.__USE_APP.explore, v = x.training.view; for (let i = 0; i < 1500 && x.training.training.demo; i++) x.tick(0.1); return [v.step.id, x.training.training.demo === null]; }));
      await t.p.waitForTimeout(1500);
      ways.push((await shown()).heli);
      await t.shot('helideck-' + steps[k][0]);
      await ev(() => document.querySelector('#sheetActions .act.main').click());
    }
    ok('every step is shown to the end', steps.length === 8 && steps.every((x) => x[1]) && (await T()).phase === 'done', [steps, await T()]);
    ok('the helicopter waits in the air, stands on the deck, and leaves', ways[0] && ways[0][1] > 28 && ways[4] && Math.hypot(ways[4][0] - 28.45, ways[4][1] - 21.9, ways[4][2]) < 0.05 && ways[7] && ways[7][1] > 26, ways);
    await begin('ready', 3);
    let f = await fits();
    ok('every button fits', f.n >= 9 && f.cut.length === 0 && f.wide <= 0, f);
    let end = await follow('clear');
    await t.p.waitForTimeout(1500);
    const atMonitors = (await shown()).crew.filter(([, x, y, z]) => Math.abs(y - 20.9) < 0.1 && Math.min(Math.hypot(x + 52.65, z - 11.8), Math.hypot(x + 52.55, z - 4.35)) < 0.4); // counted in the world
    ok('everything is ready without a mistake, and two people stand at the monitors', end[2] === 0 && atMonitors.length === 2, [end, await shown()]);
    await t.shot('helideck-ready');
    await ev(() => window.__USE_APP.i18n.setLang('en'));
    await t.p.waitForTimeout(500);
    v = await T(); f = await fits();
    ok('the language changes in the middle, and the English buttons fit too', v.step === 'clear' && !/[а-яё]/i.test(v.text) && f.cut.length === 0 && f.wide <= 0, [v, f]);
    end = await follow('-');
    ok('it lands and is remembered', end[0] === 'done' && end[2] === 0 && await ev(() => window.__USE_APP.explore.training.progress.get('helideck', 'ready')), end);
    await begin('no', 5); end = await follow('-'); ok('it is sent away when somebody walks out, and lands the second time', end[0] === 'done' && end[2] === 0 && await ev(() => window.__USE_APP.explore.training.view.machine.rounds === 1), end);
    await begin('people', 4);
    f = await fits();
    ok('the buttons for the passengers fit', f.n >= 6 && f.cut.length === 0 && f.wide <= 0, f);
    end = await follow('-');
    ok('the passengers change and it leaves by following the help', end[0] === 'done' && end[2] === 0, end);
    await begin('watch', 3);
    ok('the assessment gives no help', await ev(() => window.__USE_APP.explore.training.view.help === null), await T());
    await ev(() => window.__USE_APP.explore.training.leave());
    await t.p.waitForTimeout(1500);
    v = await T();
    const back = await shown(), moved = back.crew.filter(([id, ...at]) => { const h = home.crew.find((c) => c[0] === id); return !h || Math.hypot(...at.map((x, i) => x - h[i + 1])) > 0.3; });
    ok('leaving takes drawing and helicopter away, and everybody is back in place', !v.ops && !v.running && v.side === 0 && moved.length === 0 && back.heli === null, [v, back.heli, moved]);
    await ev(() => window.__USE_APP.explore.openItem('hs-pf-helideck', { speak: false }));
    ok('and the card of the helideck offers the exercise', await t.until(() => /Operate/.test(document.getElementById('sheet').innerText), 20000).then(() => true, () => false), await T());
    ok('no errors in the exercise at the helideck', errorsOf().length === 0, errorsOf());
    await t.end();
  }
  if (parts.includes('place')) { // putting the rig in place (1h.3b)
    t = await open({}, { 'use.environment': 'offshore', 'use.lang': 'ru' });
    await t.ready('offshore');
    const ev = (f, a) => t.p.evaluate(f, a);
    const T = () => ev(() => { const x = window.__USE_APP.explore.training, v = x.view, s = window.__USE_APP.scene; return { running: x.running, lesson: x.training && x.training.lesson, step: v && v.step && v.step.id, phase: v && v.phase, ops: s.ops.running, pose: s.ops.pose, station: s.station, time: s.time, side: document.querySelectorAll('.ops-side').length }; });
    const follow = (step) => ev((id) => {
      const E = window.__USE_APP.explore, run = E.training.training, H = run.def.module.hints;
      for (let n = 0; n < 9000 && run.phase === 'run' && run.def.lesson.steps[run.index].id !== id; n++) { const h = H[run.helpKey]; if (h && h.cmd && n % 3 === 0) E.training.act(h.cmd, h.arg); E.tick(0.1); }
      return [run.phase, run.index, run.mistakes, run.helpKey];
    }, step);
    const poseIs = (want) => t.until((w) => { const p = window.__USE_APP.scene.ops.pose; return p && Object.entries(w).every(([k, v]) => Math.abs(p[k] - v) < 0.05); }, 60000, want).then(() => true, () => false);
    const seen = () => ev(() => { const l = []; window.__USE_APP.scene.root.traverse((o) => { if (o.isMesh) { let v = true, d = 0; for (let q = o; q; q = q.parent) { v = v && q.visible; d += 1; } l.push([o.name, v, d, o.count === undefined ? '' : o.count].join()); } }); return l.sort().join('|'); });
    ok('the start page offers it at sea', await ev(() => document.querySelector('[data-start="place"]').getClientRects().length > 0), await t.state());
    await ev(() => window.__USE_APP.scene.setTime('night'));
    await t.p.click('[data-start="place"]');
    await t.p.waitForTimeout(400);
    ok('its five lessons are listed', await ev(() => document.querySelectorAll('#sheet [data-lesson]').length) === 5, await T());
    await t.shot('place-menu');
    await t.p.click('#sheet [data-lesson="stand"]');
    ok('the first exercise begins with a rig that floats beside the platform', await t.until(() => window.__USE_APP.explore.training.running).then(() => true, () => false) && await poseIs({ away: 14, hull: -16.5 }), await T());
    let v = await T();
    ok('by daylight, whatever the learner has chosen', v.ops === 'jackup' && v.station === 'rig' && v.side === 1 && v.time === 'night' && await ev(() => window.__USE_APP.scene.timeHeld && document.getElementById('xTime').disabled), v);
    const fits = () => ev(() => { const b = [...document.querySelectorAll('.ctl .act')].filter((e) => e.getClientRects().length); return { n: b.length, cut: b.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().height < 40).map((e) => e.textContent), wide: document.documentElement.scrollWidth - innerWidth }; });
    let f = await fits();
    ok('every button fits', f.n >= 8 && f.cut.length === 0 && f.wide <= 0, f);
    await t.p.waitForTimeout(800);
    await t.shot('place-afloat');
    const side = () => ev(() => { const r = document.querySelector('.ops-side').getBoundingClientRect(), b = document.getElementById('topBar').getBoundingClientRect(); return { w: r.width, h: r.height, below: r.top >= b.bottom, in: r.right <= innerWidth && r.bottom <= innerHeight && (document.getElementById('sheet').getBoundingClientRect().left > r.right || document.getElementById('sheet').getBoundingClientRect().top >= r.bottom), label: document.querySelector('.ops-side').getAttribute('aria-label'), covered: [...document.querySelectorAll('#opsLabels .part')].filter((e) => e.style.visibility !== 'hidden').flatMap((e) => (e.classList.contains('bare') ? [e.firstChild] : [e.firstChild, e.lastChild])).filter((e) => { const q = e.getBoundingClientRect(); return q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }).length }; });
    let s = await side();
    ok('the drawing from the side stands free of buttons and labels', s.below && s.in && s.covered === 0 && /сбоку/.test(s.label), s);
    await t.p.click('.ops-side');
    await t.p.waitForTimeout(300);
    const big = await side();
    ok('a tap makes it larger, another one small again', big.w > s.w * 1.5 && big.in && big.covered === 0, [s, big]);
    await t.shot('place-drawing');
    await t.p.click('.ops-side');
    const before = await camera();
    let end = await follow('legs');
    ok('it comes in and the picture follows', end[1] === 1 && end[2] === 0 && await poseIs({ away: 0, hull: -16.5 }), [end, await T()]);
    ok('the camera rides along', (await camera()).some((x, i) => Math.abs(x - before[i]) > 1), [before, await camera()]);
    end = await follow('work');
    ok('it stands on its legs and lifts itself a little', end[0] === 'run' && end[2] === 0, end);
    end = await follow('end');
    ok('the first guided lesson ends without a mistake, the rig at its working height', end[0] === 'done' && end[2] === 0 && await poseIs({ away: 0, hull: 0, legs: 0 }), [end, await T()]);
    await t.p.waitForTimeout(800);
    await t.shot('place-stands');
    await ev(() => window.__USE_APP.explore.training.start('jackup', 'over', null, 3));
    await t.until(() => { const x = window.__USE_APP.explore.training; return x.training && x.training.lesson === 'over' && x.view; });
    ok('the second one begins with the cantilever pulled in', await poseIs({ away: 0, hull: 0, reach: 0, side: 0 }), await T());
    end = await follow('lock');
    ok('cantilever and drill floor come over slot number one', end[2] === 0 && await poseIs({ reach: 16, side: 3 }), [end, await T()]);
    await t.p.waitForTimeout(1200);
    await t.shot('place-slot');
    await ev(() => window.__USE_APP.i18n.setLang('en'));
    await t.p.waitForTimeout(500);
    ok('the language changes in the middle, and nothing else', await ev(() => { const x = document.getElementById('sheet').innerText + [...document.querySelectorAll('#opsLabels .part')].map((e) => e.textContent).join(); return /skid lock/i.test(x) && !/[а-яё]/i.test(x); }) && (await T()).step === 'lock', await T());
    f = await fits();
    ok('the English buttons fit too', f.cut.length === 0 && f.wide <= 0, f);
    end = await follow('end');
    ok('it is locked, and conductor and pressure control equipment stand below the drill floor', end[0] === 'done' && end[2] === 0 && await poseIs({ set: 1 }), [end, await T()]);
    ok('the result is remembered', await ev(() => window.__USE_APP.explore.training.progress.get('jackup', 'over')), await T());
    await t.p.waitForTimeout(500);
    await t.shot('place-done');
    await ev(() => window.__USE_APP.explore.training.start('jackup', 'drill', null, 5));
    await t.until(() => { const x = window.__USE_APP.explore.training; return x.training && x.training.lesson === 'drill' && x.view; });
    ok('the assessment names a slot and gives no help', await ev(() => { const v = window.__USE_APP.explore.training.view; return v.help === null && /No\. \d/.test(v.readouts.find((r) => r.id === 'wanted').text); }), await T());
    await ev(() => window.__USE_APP.explore.training.leave());
    await t.p.waitForTimeout(900);
    v = await T();
    ok('leaving puts the rig back and takes the drawing away', !v.ops && !v.running && v.side === 0 && v.pose === null && v.time === 'night' && await ev(() => !window.__USE_APP.scene.timeHeld && !document.getElementById('xTime').disabled), v);
    const whole = await seen(), was = await ev(() => { const d = window.__USE_APP.scene.root.getObjectByName('move_hull'); return [d.visible, d.parent.position.toArray()]; });
    ok('nothing stays moved', !was[0] && was[1].every((x) => x === 0), was);
    await ev(() => window.__USE_APP.explore.training.start('jackup', 'practice', null, 1));
    await t.until(() => window.__USE_APP.explore.training.running);
    await t.p.waitForTimeout(600);
    ok('nobody can walk on a rig that moves', await ev(() => document.getElementById('xWalk').hidden));
    await ev(() => window.__USE_APP.explore.training.leave());
    await t.p.waitForTimeout(900);
    ok('after the second time, too, every part of the rig is where it was', await seen() === whole);
    ok('and one can walk on it again', await ev(() => { const d = window.__USE_APP.scene.director; const on = d.enterWalk({ x: 30, y: 0, z: -14, yaw: 0 }); const y = d.walker.y; d.leaveWalk(); return Boolean(on) && Math.abs(y) < 0.3; }));
    await ev(() => { window.__USE_APP.explore.training.start('jackup', 'practice', null, 1); });
    await t.until(() => window.__USE_APP.explore.training.running);
    await ev(() => window.__USE_APP.environment.set('onshore'));
    ok('Onshore can be entered from the middle of it', await t.ready('onshore') && await ev(() => !window.__USE_APP.explore.training.running && !document.querySelector('.ops-side')), await t.state());
    ok('no errors in the positioning exercise', errorsOf().length === 0, errorsOf());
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
    ok(`quality ${q}: everything that was asked for arrives, and the note about loading goes away`, await t.until(() => window.__USE_DIAG.load().complete, 420000), await t.p.evaluate(() => window.__USE_DIAG.load().stages.map((s) => [s.id, s.state, s.share])));
    ok(`quality ${q}: sea and seabed are drawn`, perf.tier === q && perf.calls >= 5 && perf.calls < 40 && errorsOf().length === 0, [perf, errorsOf()]);
    await t.end();
  }
  await close();
  console.log(failed() ? failed() + ' check(s) failed' : 'all checks passed');
  process.exit(failed() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

/** What every exercise on the platform needs: its state, doing it by following the help, beginning a lesson, and whether the buttons fit. */
function exercise(t, module) {
  const ev = (f, a) => t.p.evaluate(f, a);
  const T = () => ev(() => { const x = window.__USE_APP.explore.training, v = x.view, s = window.__USE_APP.scene; return { running: x.running, lesson: x.training && x.training.lesson, step: v && v.step && v.step.id, phase: v && v.phase, ops: s.ops.running, station: s.station, side: document.querySelectorAll('.ops-side').length, text: document.getElementById('sheet').innerText.slice(0, 160) }; });
  const follow = (step) => ev((id) => {
    const E = window.__USE_APP.explore, run = E.training.training, H = run.def.module.hints;
    for (let n = 0; n < 6000 && run.phase === 'run' && run.def.lesson.steps[run.index].id !== id; n++) { const h = H[run.helpKey]; if (h && h.cmd && n % 4 === 0) E.training.act(h.cmd, h.arg); E.tick(0.1); }
    return [run.phase, run.index, run.mistakes, run.helpKey];
  }, step);
  const begin = async (lesson, seed) => { await ev(([l, s, m]) => { window.__USE_APP.explore.training.start(m, l, null, s); }, [lesson, seed, module]); return t.until((l) => { const x = window.__USE_APP.explore.training; return x.training && x.training.lesson === l && x.view; }, 60000, lesson).then(() => true, () => false); };
  const fits = () => ev(() => { const b = [...document.querySelectorAll('.ctl .act')].filter((e) => e.getClientRects().length); return { n: b.length, cut: b.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().height < 40).map((e) => e.innerText), wide: document.documentElement.scrollWidth - innerWidth }; });
  return { T, follow, begin, fits };
}
