// Browser check of the connection of optional add-ons (ROADMAP, section OUTBREAK, D1): the way in and
// out, failures on purpose, memory, and the training progress.
//   npm run build && node tools/check_addons.cjs            normal build: failures of a made-up add-on
//   USE_DIST=dist-outbreak node tools/check_addons.cjs      edition with the game: the same and the game itself
//   PART=faults or PART=game runs one half, so that both can run side by side
const { start, ok, parts, failed } = require('./check_kit.cjs');

const part = parts('faults,game');

(async () => {
  const { open, close } = await start();
  const t = await open({}, { 'use.lang': 'ru', 'use.quality': 'low' });
  ok('the simulator starts', await t.ready('onshore'), t.errors);
  const cards = await t.p.evaluate(() => [...document.querySelectorAll('[data-addon]')].map((b) => b.dataset.addon));
  const withGame = cards.includes('outbreak');
  console.log(withGame ? '     edition with the game' : '     normal edition');
  ok('the start page offers add-ons only when there are some', withGame || (cards.length === 0 && await t.p.evaluate(() => document.getElementById('homeAddons').hidden)), cards);
  ok('no code of the game was fetched at the start', !t.s.seen.some((u) => /outbreak/i.test(u)), t.s.seen.filter((u) => /outbreak/i.test(u)));
  const store = () => t.p.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage).filter(([k]) => !k.startsWith('use.dlc.')).sort())));
  const mem = async () => { await t.p.waitForTimeout(400); return t.p.evaluate(() => { for (let i = 0; i < 4; i++) window.gc(); return { ...window.__USE_APP.scene.memory, heap: performance.memory.usedJSHeapSize }; }); };
  const home = () => t.p.evaluate(() => ({ step: document.body.dataset.step, open: document.body.classList.contains('addon-open'), root: Boolean(document.querySelector('.addon-root')), overlay: document.getElementById('overlay').getClientRects().length > 0, env: window.__USE_APP.scene.environment, active: window.__USE_APP.addons.active, time: window.__USE_APP.scene.time, error: window.__USE_DIAG.sceneError, addon: window.__USE_DIAG.addonError || null }));
  const isHome = (h) => h.step === 'home' && !h.open && !h.root && h.overlay && h.env === 'onshore' && !h.active && h.time === 'day' && !h.error;
  const progress = await store(), atStart = await mem();

  // failures on purpose, with an add-on made up here; its world really takes the stage
  await t.p.evaluate(() => {
    const world = (fault) => (shell, { tracker }) => ({
      surfaces: [], place: { overview: { pos: [5, 5, 5], target: [0, 0, 0] }, portrait: { pos: [5, 5, 5], target: [0, 0, 0] }, startWalk: { x: 0, y: 0, z: 0, yaw: 0 } },
      async load() { shell.arrive(tracker); shell.ready(); return true; },
      after() { if (fault === 'picture') throw new Error('picture'); },
    });
    for (const fault of ['fetch', 'open', 'step', 'frame', 'picture']) window.__USE_APP.addons.list.push({
      id: 'test-' + fault, title: { en: 'x', ru: 'x' }, about: { en: 'x', ru: 'x' },
      load: async () => { if (fault === 'fetch') throw new Error(fault); return { async open(host) {
        host.root.textContent = 'x';
        const tr = { run: (id, fn) => fn(() => {}, () => {}), mark() {} };
        await host.scene.load({ environment: 'test', guest: world(fault), tracker: tr });
        host.scene.setTime('night', 0);
        if (fault === 'open') throw new Error(fault);
        return { step() { if (fault === 'step') throw new Error(fault); }, frame() { if (fault === 'frame') throw new Error(fault); }, close() { throw new Error('close'); } };
      } }; },
    });
  });
  for (const fault of part.includes('faults') ? ['fetch', 'open', 'step', 'frame', 'picture'] : ['frame']) {
    await t.p.evaluate((f) => { delete window.__USE_DIAG.addonError; window.__USE_APP.addons.open('test-' + f); }, fault);
    const back = await t.until(() => window.__USE_DIAG.addonError && !window.__USE_APP.addons.active, 20000) && await t.ready('onshore');
    const h = await home();
    ok(`a failure in "${fault}" ends in the start page with the simulator on the stage`, back && isHome(h) && h.addon === `test-${fault}: ${fault}`, h);
  }
  const before = await mem(); // after a first way there and back: from here on nothing may be added
  t.errors.length = 0; // the failures above are reported on purpose
  await t.p.evaluate(() => { window.__USE_APP.addons.list.splice(0, window.__USE_APP.addons.list.length, ...window.__USE_APP.addons.list.filter((a) => !a.id.startsWith('test-'))); });

  if (withGame && part.includes('game')) {
    // left while it is still loading
    await t.p.evaluate(() => document.querySelector('[data-addon="outbreak"]').click());
    await t.until(() => document.querySelector('.addon-root [data-act="exit"]'), 20000);
    await t.p.evaluate(() => document.querySelector('.addon-root [data-act="exit"]').click());
    ok('leaving while it loads ends in the start page', await t.ready('onshore') && isHome(await home()), await home());
    for (let i = 0; i < 5; i++) {
      await t.p.evaluate(() => document.querySelector('[data-addon="outbreak"]').click());
      const inside = await t.until(() => window.__USE_APP.addons.running && window.__USE_APP.scene.environment === 'outbreak' && window.__USE_APP.scene.isReady(), 60000);
      await t.p.waitForTimeout(700);
      if (i === 0) {
        const seen = await t.p.evaluate(() => ({ others: [...document.body.children].filter((e) => !['SCRIPT', 'CANVAS'].includes(e.tagName) && e.id !== 'boot' && !e.classList.contains('addon-root') && e.getClientRects().length).map((e) => e.id || e.className), wide: document.documentElement.scrollWidth - innerWidth }));
        ok('the game has the screen for itself', inside && seen.others.length === 0 && seen.wide <= 0, seen);
        await t.shot('addon-open');
      }
      await t.p.evaluate(() => document.querySelector('.addon-root [data-act="exit"]').click());
      const back = await t.ready('onshore');
      if (!back || !isHome(await home())) ok('way out ' + (i + 1), false, await home());
    }
    ok('five ways in and out end in the start page', isHome(await home()), await home());
  }
  const after = await mem();
  ok('nothing piles up in the graphics memory', after.geometries <= before.geometries + 2 && after.textures <= before.textures + 2 && after.geometries <= atStart.geometries * 1.1, [atStart, before, after]);
  ok('language, quality and training progress are untouched', await store() === progress, [progress, await store()]);
  await t.p.evaluate(() => document.querySelector('[data-start="explore"]').click());
  await t.p.waitForTimeout(1200);
  ok('exploring works afterwards: markers, walking', await t.p.evaluate(async () => { const A = window.__USE_APP; A.explore.setWalk(true); await new Promise((r) => setTimeout(r, 1500)); return A.scene.director.mode === 'walk' && document.querySelectorAll('#hotspotLayer button').length > 10; }), await home());
  ok('no errors', t.errors.length === 0, t.errors);
  await t.end();
  await close();
  console.log(failed() ? failed() + ' failed' : 'all checks passed');
  process.exit(failed() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
