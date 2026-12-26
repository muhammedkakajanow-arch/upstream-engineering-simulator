// Browser check: nobody and nothing passes through anybody (ROADMAP 1h.1), with the real keys on the real page.
//   npm run build && node tools/check_traffic.cjs [phone|desktop] [shots-dir]      PART=site, PART=sea (default: both)
const { start, ok, parts: chosen, failed } = require('./check_kit.cjs');
const parts = chosen('site,sea');

(async () => {
  const { open, close } = await start();
  let t;
  const put = (x, y, z, yaw) => t.p.evaluate(([a, b, c, d]) => {
    const { director: D } = window.__USE_APP.scene;
    if (D.mode !== 'walk') D.enterWalk({ x: a, y: b, z: c, yaw: d });
    Object.assign(D.walker, { x: a, y: b, z: c, yaw: d, vx: 0, vz: 0, eyeY: b + 1.68, pitch: 0 });
  }, [x, y, z, yaw]);
  // against one person or thing: forward for some seconds, by the clock of the page; what was the least distance?
  const against = (id, from) => t.p.evaluate(([k, back]) => new Promise((done) => {
    const { scene } = window.__USE_APP, T = scene.traffic, D = scene.director, b = T.bodies.get(k), a = back;
    const w = D.walker, L = b.hx ? 2.4 : 1.7;
    Object.assign(w, { x: b.x + Math.sin(a) * L, y: b.y, z: b.z + Math.cos(a) * L, yaw: a, vx: 0, vz: 0 });
    let least = 9, touched = false, frames = 0;
    const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyW', key: 'w', bubbles: true }));
    key('keydown');
    const look = () => { const q = T.bodies.get(k), d = Math.hypot(w.x - q.x, w.z - q.z); least = Math.min(least, d); if (w.touch && w.touch.id === k) touched = true; frames += 1; if (frames < 45) requestAnimationFrame(look); else { key('keyup'); done({ least: +least.toFixed(3), touched, moved: +Math.hypot(w.x - b.x, w.z - b.z).toFixed(2) }); } };
    requestAnimationFrame(look);
  }), [id, from]);

  if (parts.includes('site')) {
    t = await open({}, { 'use.lang': 'ru' }, 'minimal');
    await t.ready('onshore');
    await t.p.click('[data-start="explore"]');
    await t.p.waitForTimeout(600);
    // in front of the pickup, on its way
    const at = await t.p.evaluate(() => { const v = window.__USE_APP.scene.traffic.vehicles[0], q = v.way.at(v.dist + 22); return [q.x, q.z, q.tx, q.tz]; });
    await put(at[0], 0, at[1], Math.atan2(at[2], at[3]));
    ok('the pickup stops for the walker', await t.until(() => { const w = window.__USE_APP.scene.traffic.waiting; return w && w.id === 'pickup' && w.seconds > 1.5; }, 90000), await t.p.evaluate(() => window.__USE_APP.scene.traffic.vehicles[0].v));
    await t.until(() => /Машина ждёт/.test(document.getElementById('toast').textContent) && !document.getElementById('toast').hidden, 20000); // the page looks a few times a second
    const s = await t.p.evaluate(() => { const T = window.__USE_APP.scene.traffic, w = window.__USE_APP.scene.director.walker, b = T.bodies.get('pickup'); return { v: T.vehicles[0].v, gap: Math.hypot(b.x - w.x, b.z - w.z) - b.hx, text: document.getElementById('toast').hidden ? '' : document.getElementById('toast').textContent }; });
    ok('at a distance, and it says so in Russian', s.v === 0 && s.gap > 1.2 && s.gap < 5 && /Машина ждёт/.test(s.text), s);
    await t.shot('car');
    await put(at[0] - at[3] * 7, 0, at[1] + at[2] * 7, 0);
    ok('it drives on when the way is free', await t.until(() => window.__USE_APP.scene.traffic.vehicles[0].v > 1.5, 60000), at);
    const who = await t.p.evaluate(() => [...window.__USE_APP.scene.traffic.bodies].filter((b) => b.kind === 'person' && b.id !== 'player' && b.y < 0.1 && !b.vx && !b.vz).slice(0, 3).map((b) => b.id));
    for (const id of who) { const r = await against(id, 0.05); ok('nobody walks through ' + id, r.least > 0.52, r); }
    ok('no errors', !t.errors.length, t.errors);
    await t.end();
  }
  if (parts.includes('sea')) {
    t = await open({}, { 'use.environment': 'offshore', 'use.lang': 'en' }, 'minimal');
    await t.ready('offshore');
    await t.p.click('[data-start="explore"]');
    await t.p.waitForTimeout(600);
    await t.p.evaluate(() => { const b = window.__USE_APP.scene.traffic.bodies.get('of-crew-toolpusher'); window.__USE_APP.scene.director.enterWalk({ x: b.x, y: b.y, z: b.z + 2, yaw: 0 }); });
    let r = await against('of-crew-toolpusher', 0);
    ok('on the jack-up nobody walks through a person on a round', r.least > 0.52, r);
    ok('the platform is there', await t.until(() => window.__USE_APP.scene.stations.platform, 90000), 0);
    await t.p.evaluate(() => window.__USE_APP.scene.goTo('platform'));
    await t.until(() => window.__USE_APP.scene.station === 'platform' && window.__USE_APP.scene.nav);
    await t.p.waitForTimeout(500);
    const n = await t.p.evaluate(() => { const T = window.__USE_APP.scene.traffic; return [...T.bodies].map((b) => b.kind + ' ' + b.id); });
    ok('people and loads of the platform are solid', n.filter((x) => /^person/.test(x)).length >= 10 && n.filter((x) => /^load load_/.test(x)).length === 3 && n.filter((x) => /^load load-platform-/.test(x)).length === 2, n); // the crane's, and what one can carry
    const one = await t.p.evaluate(() => { const D = window.__USE_APP.scene.director, b = [...window.__USE_APP.scene.traffic.bodies].find((q) => q.kind === 'person'); if (D.mode !== 'walk') D.enterWalk({ x: b.x, y: b.y, z: b.z + 2, yaw: 0 }); return b.id; });
    r = await against(one, 0);
    ok('nor through one of the platform', r.least > 0.52, r);
    ok('no errors', !t.errors.length, t.errors);
    await t.end();
  }
  await close();
  process.exit(failed() ? 1 : 0);
})();
