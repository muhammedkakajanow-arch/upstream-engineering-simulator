// Language check in a real browser (ROADMAP 1e.2): opens every screen in both languages at phone
// and desktop size and looks for texts of the other language, missing keys and cut-off buttons.
//   npm run build && npx vite preview --port 4173 &   node tools/check_languages.cjs [url] [shots-dir]
// ENV=offshore opens the screens of the offshore environment instead: cards, tours, game, self-check, lifting, geology.
// The whole check takes some minutes. ONLY=phone:site, phone:geology, phone:training, desktop:site … runs one part, so that parts can run side by side.
const { chromium } = require('playwright');
const path = require('path');
const base = process.argv[2] || 'http://localhost:4173/';
const shots = process.argv[3];
const [onlySize, onlyPart] = (process.env.ONLY || '').split(':');
const sea = process.env.ENV === 'offshore';
const partOf = (name) => (/^(training|lessons)/.test(name) ? 'training' : /^geology/.test(name) ? 'geology' : 'site');
let failed = 0;
const ok = (name, cond, info) => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };

/** Visible texts that do not belong to the language, and buttons whose text does not fit. */
function scan(lang) {
  const wrong = [], cut = [];
  const seen = (el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const el = w.currentNode.parentElement, s = w.currentNode.data.trim();
    if (!s || /^(SCRIPT|STYLE)$/.test(el.tagName) || !seen(el) || el.closest('.lang, .perf-hud, .seg, .yaz')) continue; // .yaz: a name, the same in every language
    if (lang === 'en' && /[А-Яа-яЁё]/.test(s)) wrong.push(s.slice(0, 60));
    if (lang === 'ru' && /[A-Za-z]{3,}/.test(s.replace(/Upstream Engineering Simulator|WebGL|Shift|psi/g, '')) && !/[А-Яа-яЁё]/.test(s)) wrong.push(s.slice(0, 60));
  }
  for (const el of document.querySelectorAll('[aria-label],[title],[placeholder]')) for (const a of ['aria-label', 'title', 'placeholder']) {
    const s = el.getAttribute(a);
    if (s && seen(el) && !el.closest('.lang') && (lang === 'en' ? /[А-Яа-яЁё]/ : /^[^А-Яа-яЁё]*[A-Za-z]{4,}[^А-Яа-яЁё]*$/).test(s) && s !== 'Upstream Engineering Simulator') wrong.push(a + '=' + s.slice(0, 60));
  }
  for (const b of document.querySelectorAll('button, .well-label')) if (seen(b) && !b.matches('.hotspot, .part') && b.scrollWidth > b.clientWidth + 2) cut.push(b.textContent.slice(0, 40) + ' ' + b.scrollWidth + '>' + b.clientWidth);
  const side = document.scrollingElement.scrollWidth > innerWidth + 1 ? ['page scrolls sideways'] : [];
  return { wrong, cut: [...cut, ...side], missing: [...window.__USE_APP.i18n.missing] };
}

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  for (const [size, viewport] of [['phone', { width: 360, height: 780 }], ['desktop', { width: 1100, height: 700 }]]) {
    if (onlySize && onlySize !== size) continue;
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', locale: 'ru-RU' });
    if (sea) await ctx.addInitScript(() => localStorage.setItem('use.environment', 'offshore'));
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto(base + '?debug&quality=minimal');
    await p.waitForFunction(() => window.__USE_DIAG && window.__USE_DIAG.assets === 'ready', null, { timeout: 240000 });
    await p.waitForTimeout(600);
    if (size === 'phone') ok('a new installation starts in English, whatever the device speaks', await p.evaluate((s) => document.documentElement.lang === 'en' && [...document.querySelectorAll('#homeTitle, #homeTitleOffshore')].find((e) => e.offsetHeight).textContent === (s ? 'Offshore field' : 'Drilling site'), sea));
    const x = (f, a) => p.evaluate(f, a);
    const wait = (ms = 450) => p.waitForTimeout(ms);
    const reset = () => x(() => { const e = window.__USE_APP.explore; if (e.state.view) document.getElementById('sheetClose').click(); });
    const goTo = async (id) => { await x((s) => window.__USE_APP.scene.goTo ? window.__USE_APP.explore.run(s) : 0, id === 'rig' ? 'go to the drilling rig' : 'go to the platform'); await p.waitForFunction((s) => window.__USE_APP.scene.station === s, id, { timeout: 60000 }); await wait(); };
    if (sea) await p.waitForFunction(() => window.__USE_APP.scene.stations.platform, null, { timeout: 120000 });
    const items = await x(() => [...window.__USE_APP.hotspots.byId.keys()]);
    const modules = await x(() => { window.__USE_APP.explore.training.openMenu(); const ids = [...document.querySelectorAll('[data-module]')].map((b) => b.dataset.module); document.getElementById('xHome').click(); return ids; });
    await wait();
    const land = {
      home: async () => { if (await x(() => document.body.dataset.step) !== 'home') throw new Error('not on the start page'); },
      briefing: () => x(() => document.getElementById('guidedModeBtn').click()),
      baseline: () => x(() => document.getElementById('beginBtn').click()),
      'guided step 2': () => x(() => { document.getElementById('guideAction').click(); document.getElementById('startPumpBtn').click(); }),
      'free play': () => x(() => { document.getElementById('homeBtn').click(); document.getElementById('freeModeBtn').click(); document.getElementById('startPumpBtn').click(); }),
      site: () => x(() => { document.getElementById('homeBtn').click(); document.getElementById('exploreModeBtn').click(); }),
      settings: () => x(() => document.getElementById('xSettings').click()),
      search: () => x(() => document.getElementById('xSearch').click()),
      ...Object.fromEntries(items.map((id) => ['card ' + id, () => x((i) => { window.__USE_APP.explore.openItem(i, { fly: false }); document.querySelector('#sheetBody details').open = true; }, id)])),
      'crew card': () => x(() => window.__USE_APP.explore.openCrew('crew-driller')),
      'pump cutaway': () => x(() => window.__USE_APP.explore.openPump()),
      'tour 1': async () => { await reset(); await x(() => window.__USE_APP.explore.startTour('mud-path')); },
      'tour underground': () => x(() => { while (!window.__USE_APP.hotspots.byId.get(window.__USE_APP.hotspots.open).underground) [...document.querySelectorAll('#sheetActions .main')].pop().click(); }),
      'tour end': () => x(() => { for (let i = 0; i < 20 && window.__USE_APP.explore.state.tour && !window.__USE_APP.explore.state.tour.done; i++) [...document.querySelectorAll('#sheetActions .main')].pop().click(); }),
      order: () => x(() => document.querySelector('#sheetActions .main').click()),
      'site tour': () => x(() => window.__USE_APP.explore.startTour('site-tour')),
      game: () => x(() => { window.__USE_APP.explore.startGame('normal'); }),
      'game hint': () => x(() => document.querySelector('#taskHud button').click()),
      'game end': () => x(() => { const e = window.__USE_APP.explore; for (let i = 0; i < 14 && e.state.game; i++) e.markerTap(e.state.game.tasks[e.state.game.index].item); }),
      quiz: () => x(() => window.__USE_APP.explore.startQuiz()),
      console: async () => { await x(() => { document.getElementById('xHome').click(); document.querySelector('[data-start="console"]').click(); }); await p.waitForFunction(() => window.__USE_APP.explore.training.running, null, { timeout: 60000 }); },
      helper: () => x(() => window.__USE_APP.explore.talk.show()),
      'helper answer': () => x(() => { const T = window.__USE_APP.explore.talk; T.show(); T.put(document.documentElement.lang === 'ru' ? 'Что такое шлам?' : 'What are cuttings?'); }),
      'helper list': () => x(() => { const T = window.__USE_APP.explore.talk; T.show(); T.list(); }),
      walking: async () => { await x(() => window.__USE_APP.explore.talk.close()); await reset(); await wait(300); },
      'training menu': () => x(() => window.__USE_APP.explore.training.openMenu()),
      'training report': () => x(() => document.querySelector('#sheetActions button').click()),
      ...Object.fromEntries(modules.flatMap((m) => [
        ['lessons ' + m, () => x((id) => window.__USE_APP.explore.training.openMenu(id), m)],
        ...['learn', 'guided', 'practice', 'assess'].map((mode) => ['training ' + m + ' ' + mode, async () => {
          const l = await x(([id, k]) => { window.__USE_APP.explore.training.openMenu(id); const b = [...document.querySelectorAll('[data-lesson]')].find((e) => e.querySelector('.' + k)); if (b) b.click(); return b ? b.dataset.lesson : null; }, [m, mode]);
          if (l) await p.waitForFunction((id) => { const t = window.__USE_APP.explore.training; return t.training && t.training.lesson === id; }, l, { timeout: 60000 });
          await x(() => { for (let i = 0; i < 30; i++) window.__USE_APP.explore.tick(0.1); const b = document.querySelector('.ctl .act'); if (b) b.click(); });
        }]),
      ])),
    };
    const explore = (f, a) => async () => { await reset(); await x(f, a); };
    const water = !sea ? null : {
      home: land.home,
      site: () => x(() => document.getElementById('exploreModeBtn').click()),
      settings: land.settings, search: land.search,
      'platform from above': async () => { await reset(); await goTo('platform'); },
      'under the platform': async () => { await x(() => document.getElementById('xDive').click()); await p.waitForFunction(() => window.__USE_APP.scene.diving); },
      'back on the rig': async () => { await x(() => document.getElementById('xDive').click()); await wait(); await goTo('rig'); },
      'under the rig': async () => { await x(() => document.getElementById('xDive').click()); await p.waitForFunction(() => window.__USE_APP.scene.diving); },
      ...Object.fromEntries(items.map((id) => ['card ' + id, async () => { await x((i) => window.__USE_APP.explore.openItem(i, { fly: false }), id); await p.waitForFunction((i) => window.__USE_APP.hotspots.open === i, id); await x(() => { document.querySelector('#sheetBody details').open = true; }); }])),
      'crew card': () => x(() => window.__USE_APP.explore.openCrew('crew-driller')),
      ...Object.fromEntries(['sea-tour', 'sea-mud', 'oil-path'].flatMap((id) => [
        ['tour ' + id, explore((k) => window.__USE_APP.explore.startTour(k), id)],
        ['tour end ' + id, async () => { for (let i = 0; i < 16; i++) { if (await x(() => { const t = window.__USE_APP.explore.state.tour; if (!t || t.done) return true; [...document.querySelectorAll('#sheetActions .main')].pop().click(); return false; })) break; await wait(350); } }],
        ...(id === 'sea-tour' ? [] : [['order ' + id, () => x(() => document.querySelector('#sheetActions .main').click())]]),
      ])),
      game: explore(() => window.__USE_APP.explore.startGame('normal')), 'game hint': land['game hint'], 'game end': land['game end'],
      quiz: explore(() => window.__USE_APP.explore.startQuiz()),
      helper: land.helper, 'helper answer': land['helper answer'], 'helper list': land['helper list'],
      walking: land.walking,
      ...Object.fromEntries(Object.entries(land).filter(([k]) => /^(training|lessons)/.test(k))),
    };
    const screens = water || land;
    const geo = (f, a) => async () => { await x(f, a); await p.waitForFunction(() => window.__USE_APP.explore.geology.running, null, { timeout: 60000 }); await wait(700); };
    Object.assign(screens, {
      'geology rocks': geo(() => window.__USE_APP.explore.geology.openBlock('rocks')),
      ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => ['geology rock ' + i, geo((unit) => window.__USE_APP.explore.geology.openBlock('rocks', { unit }), i)])),
      'geology list': geo(() => window.__USE_APP.explore.geology.openBlock('shapes')),
      ...Object.fromEntries(['anticline', 'syncline', 'fault', 'unconformity', 'trap'].map((s) => ['geology ' + s, geo((id) => window.__USE_APP.explore.geology.openShape(id), s)])),
      'geology well': geo(() => window.__USE_APP.explore.geology.openBlock('well')),
      'geology hole': geo(() => window.__USE_APP.explore.geology.openHole(1200)),
      'geology hole part': geo(() => window.__USE_APP.explore.geology.openHole(1200, { part: 'collars' })),
      'geology hole top': geo(() => window.__USE_APP.explore.geology.openHole(400, { zoom: 'top' })),
      'geology bit': async () => {
        await geo(() => window.__USE_APP.explore.geology.openDrill(409.7))();
        await x(() => { document.querySelector('#sheetBody details').open = true; for (let i = 0; i < 90; i++) window.__USE_APP.explore.geology.frame(0.05); });
      },
      'geology core': geo(() => window.__USE_APP.explore.geology.openCore(8)),
      'geology question': geo(() => document.querySelectorAll('#sheetBody .links .link')[0].click()),
    });
    const shoot = new Set(['home', 'settings', 'card hs-shaker', 'tour underground', 'console', 'free play', 'pump cutaway']);
    for (const [name, open] of Object.entries(screens)) {
      if (onlyPart && partOf(name) !== onlyPart) continue;
      await open();
      await wait(name.startsWith('card') ? 120 : 500);
      const res = {};
      for (const lang of ['en', 'ru', 'en']) {
        await x((l) => window.__USE_APP.i18n.setLang(l), lang);
        await wait(name.startsWith('card') ? 60 : 200);
        const r = await x(scan, lang);
        if (r.wrong.length || r.cut.length || r.missing.length) res[lang] = r;
        if (shots && shoot.has(name) && !(lang === 'en' && res.shot)) { await p.screenshot({ path: path.join(shots, `${size}-${name.replace(/ /g, '-')}-${lang}.jpg`), quality: 78 }); if (lang === 'en') res.shot = true; }
      }
      delete res.shot;
      if (Object.keys(res).length || !name.startsWith('card')) ok(size + ' · ' + name, !Object.keys(res).length, res);
    }
    ok(size + ' · all ' + items.length + ' cards', true);
    await x(() => window.__USE_APP.i18n.setLang('ru'));
    await p.reload();
    await p.waitForFunction(() => window.__USE_DIAG && window.__USE_DIAG.interactiveMs, null, { timeout: 120000 });
    ok(size + ' · the choice survives a restart', await x((s) => document.documentElement.lang === 'ru' && [...document.querySelectorAll('#homeTitle, #homeTitleOffshore')].find((e) => e.offsetHeight).textContent === (s ? 'Морской промысел' : 'Буровая'), sea));
    ok(size + ' · no page errors', errors.length === 0, errors);
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? failed + ' check(s) failed' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
