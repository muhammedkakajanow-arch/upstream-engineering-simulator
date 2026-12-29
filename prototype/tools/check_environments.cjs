// Browser check of the two environments (ROADMAP 1g.1): the choice, the separate loading, the way
// there and back, failures and memory.   npm run build && node tools/check_environments.cjs [phone|desktop] [shots-dir]
// The parts can run side by side: PART=switch, PART=quick, PART=failures, PART=rock (default: all).
const { start, ok, parts: chosen, failed } = require('./check_kit.cjs');
const parts = chosen('switch,quick,failures,rock');

(async () => {
  const { open, close } = await start();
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
  // The graphics card gets a shape when it is first in the picture: look at both installations before counting.
  const lookedAt = async () => {
    for (const id of ['platform', 'rig']) { await t.p.evaluate((s) => window.__USE_APP.scene.goTo(s), id); await t.p.waitForTimeout(900); }
    return (await t.state()).memory.geometries;
  };
  await t.p.waitForTimeout(600);
  await t.shot('home-onshore');
  const got = t.models().length;
  await t.p.evaluate(() => { window.__OLD = new WeakRef(window.__USE_APP.scene.nav); });
  await t.pick('offshore');
  ok('the loading screen names the offshore environment', /Буровая, платформа и судно/.test((await t.state()).boot.text), (await t.state()).boot);
  ok('the offshore environment opens', await t.ready('offshore'), [t.errors, await t.state()]);
  await t.p.waitForTimeout(700);
  v = await t.state();
  ok('Offshore is marked, remembered and shown', v.pressed === 'offshore' && v.stored === 'offshore' && v.title === 'Морской промысел', v);
  ok('language and quality are untouched', v.lang === 'ru' && await t.p.evaluate(() => localStorage.getItem('use.lang') === 'ru' && localStorage.getItem('use.quality') === 'low'), v);
  ok('only activities that exist offshore are offered', v.starts.join() === 'explore,sea-tour,sea-mud,oil-path,geology,bit,place,lift,wells,separator,export,compressor,safety,muster,helideck,game,quiz,report', v.starts);
  const landOnly = (list) => list.filter((f) => /props\/|models\/(rig_|site_)/.test(f)); // people, small parts and drilling machines serve both
  ok('no further model of the land rig was fetched', landOnly(t.models().slice(got)).length === 0, t.models().slice(got));
  const switched = await lookedAt();
  await t.shot('home-offshore');
  ok('nothing keeps the onshore world in memory', await t.p.evaluate(async () => { for (let i = 0; i < 8; i++) { window.gc(); await new Promise((r) => setTimeout(r, 60)); if (!window.__OLD.deref()) return true; } return false; }));
  await t.p.click('[data-start="explore"]');
  await t.p.waitForTimeout(2600);
  v = await t.state();
  ok('the loading notice is gone', await t.p.evaluate(() => document.getElementById('loadChip').hidden && window.__USE_DIAG.load().complete), await t.p.evaluate(() => window.__USE_DIAG.load()));
  ok('exploring offshore: its own markers and none of the land, search, and one can walk', v.step === 'explore' && v.markers === 37 && await t.p.evaluate(() => window.__USE_APP.hotspots.list.every((h) => /^hs-(ju|wh)-/.test(h.id))) && v.search && v.walk && v.nav && v.chip.toLowerCase() === 'море', v);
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
  ok('and fetches no model of the land rig', landOnly(t.models()).length === 0, t.models());
  const fresh = await lookedAt();
  ok('after a switch the graphics memory holds no more than after a direct start', Math.abs(switched - fresh) <= 3, [before.memory, switched, fresh]);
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
  // --- the ground of both environments (1g.7): built anew after every change, nothing piles up
  if (parts.includes('rock')) {
  t = await open({}, { 'use.environment': 'offshore' });
  await t.ready('offshore');
  const cdp = await t.p.context().newCDPSession(t.p); // the memory a page can read itself is a rounded value that hardly moves
  const mb = async () => { await t.p.evaluate(async () => { for (let i = 0; i < 6; i++) { window.gc(); await new Promise((r) => setTimeout(r, 60)); } }); return Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e5) / 10; };
  const seen = [];
  for (const env of ['offshore', 'onshore', 'offshore', 'onshore', 'offshore']) {
    if ((await t.state()).env !== env) { await t.p.evaluate((e) => window.__USE_APP.environment.set(e), env); await t.ready(env); }
    await t.p.evaluate(() => window.__USE_APP.explore.geology.openBlock());
    const there = await t.until(() => window.__USE_APP.scene.stage === 'geo', 60000);
    await t.p.waitForTimeout(900);
    const water = await t.p.evaluate(() => Boolean(window.__USE_APP.scene.geo.now.groups.geo.getObjectByName('water')));
    await t.until(() => window.__USE_DIAG.load().complete, 60000);
    seen.push({ env, there, water, ...(await t.state()).memory, mb: await mb() });
    await t.p.evaluate(() => window.__USE_APP.explore.geology.leave());
    await t.until(() => window.__USE_APP.scene.stage === 'surface');
  }
  console.log('     ' + seen.map((m) => `${m.env} ${m.geometries} geometries, ${m.textures} textures, ${m.mb} MB`).join(' | '));
  ok('the ground opens in both environments, with the sea only offshore', seen.every((m) => m.there && m.water === (m.env === 'offshore')), seen);
  ok('nothing of it piles up over five changes', seen[4].geometries <= seen[2].geometries + 3 && seen[3].geometries <= seen[1].geometries + 3 && seen[4].textures <= seen[2].textures + 2 && seen[4].mb < seen[2].mb + 3, seen);
  ok('no errors', t.errors.length === 0, t.errors);
  await t.end();
  }
  await close();
  console.log(failed() ? failed() + ' check(s) failed' : 'all checks passed');
  process.exit(failed() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
