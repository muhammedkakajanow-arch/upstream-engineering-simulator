// The helper by voice and by typing (ROADMAP 1h.8), with a stand-in for the speech engines of the device: what is asked is
// put in by the check, what would be read aloud is written down. Real voices and a real microphone need a real phone.
//   npm run build && npx vite preview --port 4173 &   node tools/check_assistant.cjs [url] [phone|desktop] [en|ru] [shots-dir]
// Q: tier (default minimal). PART: site (default) | foot (a lesson done on foot) | sea
const { chromium } = require('playwright');
const [base = 'http://localhost:4173/', size = 'phone', lang = 'en', shots] = process.argv.slice(2);
const part = process.env.PART || 'site', phone = size === 'phone', L = (en, ru) => (lang === 'ru' ? ru : en), tier = process.env.Q || 'minimal';
let failed = 0;
const ok = (name, cond, info) => { if (!cond) failed += 1; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(info))); };

/** Runs in the page before the application: voices of both languages, and a recogniser that hears window.__say. */
function speech() {
  window.__spoken = []; window.__say = []; window.__mic = { open: false, count: 0 };
  let timer = 0, now = null;
  const synth = { getVoices: () => [{ lang: 'en-US', localService: true, name: 'E' }, { lang: 'ru-RU', localService: true, name: 'R' }], addEventListener() {},
    cancel() { clearTimeout(timer); const u = now; now = null; if (u && u.onend) u.onend(); }, speak(u) { now = u; window.__spoken.push({ text: u.text, lang: u.lang, rate: u.rate }); timer = setTimeout(() => { now = null; u.onend(); }, window.__slow || 60); } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { window.__mic.open = true; window.__mic.count += 1; const s = window.__say.shift(); this.t = setTimeout(() => { if (s === undefined) return; if (s && s.error) this.onerror({ error: s.error }); else if (s) this.onresult({ results: [[{ transcript: s }]] }); this.end(); }, 120); }
    end() { window.__mic.open = false; this.onend(); }
    abort() { clearTimeout(this.t); if (window.__mic.open) this.end(); }
  };
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 760 }, deviceScaleFactor: shots ? 2 : 1, hasTouch: phone, isMobile: phone, reducedMotion: 'reduce' });
  await c.addInitScript(([l, e]) => { localStorage.setItem('use.lang', l); localStorage.setItem('use.environment', e); }, [lang, part === 'sea' ? 'offshore' : 'onshore']);
  await c.addInitScript(speech);
  const p = await c.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  const ev = (f, a) => p.evaluate(f, a), wait = (f, ms = 20000, a = null) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
  const shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}/talk-${size}-${lang}-${n}.jpg`, type: 'jpeg', quality: 86 }); };
  await p.goto(base.replace(/\/?$/, '/') + '?debug&quality=' + tier);
  await p.waitForFunction(() => window.__USE_APP && window.__USE_DIAG.assets === 'ready', null, { timeout: 240000 });
  await ev(() => document.querySelector('[data-start=explore]').click());
  await wait(() => document.body.dataset.step === 'explore');
  const talk = () => ev(() => { const T = window.__USE_APP.explore.training, el = document.getElementById('talk'), q = (s) => { const e = el.querySelector(s); return e ? e.innerText : ''; };
    return { open: !el.hidden, said: q('.talk-q'), answer: q('.talk-a'), chips: [...el.querySelectorAll('.chip')].map((e) => e.innerText), view: document.getElementById('sheet').hidden ? '' : document.getElementById('sheet').dataset.view, item: window.__USE_APP.hotspots.open, lesson: T.running ? T.training.lesson : '', module: T.running ? T.view.module : '', step: T.running && T.view.step ? T.view.step.index : -1, mic: window.__mic, spoken: window.__spoken.map((s) => s.text).join(' ') }; });
  const hush = () => ev(() => { window.__spoken.length = 0; });
  /** Taps the microphone and says something. */
  const sayIt = async (words) => { await hush(); await ev((w) => { window.__say.push(w); if (document.getElementById('talk').hidden) window.__USE_APP.explore.talk.show(); document.querySelector('#talk [data-mic]').click(); }, words); await wait(() => !document.getElementById('talk').classList.contains('listens')); await p.waitForTimeout(250); return talk(); };
  const type = async (words) => { await hush(); await ev(() => window.__USE_APP.explore.talk.show()); await p.fill('#talkInput', words); await p.press('#talkInput', 'Enter'); await p.waitForTimeout(300); return talk(); };
  /** The window is inside the picture, its buttons are large enough and whole. */
  const layout = () => ev(() => { const el = document.getElementById('talk'), box = (e) => e.getBoundingClientRect(), r = box(el), bs = [...el.querySelectorAll('button, input')], seen = box(el.querySelector('.talk-body'));
    return { out: r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5, small: bs.filter((e) => box(e).height < 43.5 || box(e).width < 43.5).map((e) => e.innerText || e.id), cut: bs.filter((e) => e.scrollWidth > e.clientWidth + 1 && e.tagName === 'BUTTON').map((e) => e.innerText), body: Math.round(seen.height) }; });
  const tidy = (l) => !l.out && !l.small.length && !l.cut.length && l.body > 30;

  const finish = async () => {
    ok('no errors', errors.length === 0, errors);
    await b.close();
    console.log(failed ? failed + ' checks failed' : 'all checks passed');
    process.exit(failed ? 1 : 0);
  };

  // ---- a lesson on foot: the button is in the lines of the lesson, the window does not end it
  if (part === 'foot') {
    await ev(() => { window.__USE_APP.explore.training.openMenu('mudPump', 'hs-mud-pump-1'); });
    await ev(() => document.querySelector('[data-how="byHand"]').click());
    await ev(() => document.querySelector('[data-lesson="bringOnLine"]').click());
    ok('a lesson on foot runs', await wait(() => window.__USE_APP.explore.training.onFoot && window.__USE_APP.explore.training.view, 60000));
    await p.waitForTimeout(400);
    const hud = await ev(() => { const bs = [...document.querySelectorAll('#taskHud button')].map((e) => { const r = e.getBoundingClientRect(); return [e.innerText || e.getAttribute('aria-label'), Math.round(r.left), Math.round(r.right), Math.round(r.top), r.height]; }), t = document.querySelector('#taskHud [data-talk]'); const r = t.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { bs, hit: Boolean(at && at.closest('[data-talk]')), out: bs.filter((x) => x[1] < 0 || x[2] > innerWidth).length }; });
    ok('its lines carry the helper', hud.hit && !hud.out, hud);
    await shot('foot');
    if (phone) for (const [width, height] of [[360, 740], [844, 390]]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(400);
      const n = await ev(() => { const box = document.getElementById('taskHud').getBoundingClientRect(), bad = [...document.querySelectorAll('#taskHud button')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > box.right - 4 || r.width < 41 || e.scrollWidth > e.clientWidth + 1; }).map((e) => e.innerText || e.className); window.__USE_APP.explore.talk.show(); return { bad, box: [box.left, box.right, box.top, box.bottom] }; });
      ok(`the lines and the window fit at ${width} x ${height}`, !n.bad.length && n.box[0] >= 0 && n.box[1] <= width && tidy(await layout()), [n, await layout()]);
      await shot('foot-' + width);
      await ev(() => window.__USE_APP.explore.talk.close());
    }
    if (phone) await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    await ev(() => document.querySelector('#taskHud [data-talk]').click());
    let f = await talk();
    ok('the window opens over it', f.open && f.lesson, f);
    ok('and fits', tidy(await layout()), await layout());
    f = await type(L('What do I do now?', 'Что мне делать?'));
    ok('it tells the step', f.lesson && f.answer.length > 15, f);
    await shot('foot-open');
    await ev(() => document.querySelector('#talk header .round').click());
    ok('closed, the lesson is there as before', await ev(() => { const h = document.getElementById('taskHud'); return !h.hidden && getComputedStyle(h).visibility === 'visible' && window.__USE_APP.explore.training.onFoot; }));
    return finish();
  }
  // ---- at sea
  if (part === 'sea') {
    await p.click('#xTalk');
    let f = await talk();
    ok('it opens at sea', f.open && f.chips.length >= 2 && tidy(await layout()), f);
    f = await type(L('Why does a jack-up stand above the water?', 'Почему самоподъёмная установка стоит над водой?'));
    ok('it explains the air below the hull', new RegExp(L('waves', 'волны')).test(f.answer) && f.chips.length === 1, f);
    f = await type(L('Show me the BOP', 'Покажи превентор'));
    ok('the preventer of this rig is shown', f.item === 'hs-ju-bop', f);
    f = await type(L('What is this equipment?', 'Что это за оборудование?'));
    ok('"this" is what was shown', f.item === 'hs-ju-bop' && f.answer.length > 30, f);
    f = await type(L('Take me under water', 'Под воду'));
    ok('under water by a word', await wait(() => window.__USE_APP.scene.diving), f);
    f = await type(L('Start the training exercise', 'Начни упражнение'));
    ok('the exercises are opened', f.view === 'ops-menu', f);
    await ev(() => { window.__USE_APP.explore.talk.show(); document.querySelector('#talk [data-list]').click(); });
    f = await talk();
    ok('the list is the one for the sea', f.chips.some((x) => new RegExp(L('under water|platform', 'вод|платформ')).test(x)) && tidy(await layout()), f.chips);
    await shot('sea');
    return finish();
  }

  // ---- opening
  ok('its button is on the main screen', await ev(() => { const r = document.getElementById('xTalk').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width >= 43 && Boolean(e && e.closest('#xTalk')); }));
  await p.click('#xTalk');
  let s = await talk(), l = await layout();
  ok('it opens and offers something to ask', s.open && s.answer.length > 10 && s.chips.length >= 2, s);
  ok('it does not listen by itself', s.mic.count === 0, s.mic);
  ok('window and buttons fit', tidy(l), l);
  await shot('open');

  // ---- by voice
  s = await sayIt(L('Explain the mud pump.', 'Объясни буровой насос.'));
  ok('a spoken question is written down and answered', s.said.length > 5 && s.item === 'hs-mud-pump-1' && s.answer.length > 20, s);
  ok('and the answer is spoken, although reading aloud is off', s.spoken.length > 20, s);
  ok('the microphone is closed again after one question', !s.mic.open && s.mic.count === 1, s.mic);
  s = await sayIt(L('What is it for?', 'Зачем это нужно?'));
  ok('"it" is the machine whose card is open', s.item === 'hs-mud-pump-1' && s.answer.length > 20 && s.open, s);
  s = await sayIt(L('What is a kick?', 'Что такое газонефтеводопроявление?'));
  ok('a prepared question about drilling is answered', new RegExp(L('unwanted|nobody wanted', 'нежелательный')).test(s.answer) && s.chips.length === 1, s);
  await shot('answer');
  const before = s.answer;
  s = await sayIt(L('Repeat the explanation.', 'Повтори объяснение.'));
  ok('it repeats', s.answer === before && s.spoken.length > 20, s);
  s = await sayIt(L('What should I do if the well kicks?', 'Что делать при проявлении?'));
  ok('it gives no steps for a real emergency', new RegExp(L('not an instruction', 'не инструкция')).test(s.answer), s);
  s = await sayIt('');
  ok('silence is said openly', s.answer.length > 10 && !s.said, s);
  s = await sayIt({ error: 'not-allowed' });
  ok('a forbidden microphone is explained, typing remains', new RegExp(L('Type', 'Напиш|наберите|текст', 'i')).test(s.answer) && await ev(() => Boolean(document.getElementById('talkInput'))), s);
  s = await sayIt(L('Speak slower', 'Говори медленнее'));
  ok('the speed changes by voice', await ev(() => window.__spoken.at(-1).rate < 0.9), s);
  await sayIt(L('Speak faster', 'Говори быстрее'));

  // ---- places
  s = await type(L('Show me the BOP', 'Покажи превентор'));
  ok('a typed command shows the place', s.item === 'hs-bop', s);
  ok('after a simple command the window closes by itself', await wait(() => document.getElementById('talk').hidden, 8000));
  s = await type(L('Find the drill bit', 'Найди долото'));
  ok('the bit is found', s.item === 'hs-bit', s);
  s = await type(L('Show me the geology', 'Покажи геологию'));
  ok('the rock below is opened', /^geo/.test(s.view), s);
  s = await type(L('Start the training exercise', 'Начни упражнение'));
  ok('the exercises are opened', s.view === 'ops-menu', s);

  // ---- in an exercise
  await ev(() => { window.__USE_APP.explore.talk.close(); document.querySelector('[data-module="mudPump"]').click(); });
  await ev(() => [...document.querySelectorAll('[data-lesson]')].find((e) => e.querySelector('.guided')).click());
  ok('a lesson runs', await wait(() => window.__USE_APP.explore.training.running, 60000));
  s = await type(L('What do I do now?', 'Что мне делать?'));
  ok('it says what the step asks for', s.lesson && s.answer.length > 15, s);
  l = await layout();
  ok('window and buttons fit beside the lesson', tidy(l), l);
  await shot('lesson');
  s = await type(L('What is the suction strainer?', 'Что такое фильтр на приёме?'));
  ok('it explains a part of this machine', s.answer.length > 30 && s.lesson, s);
  s = await type(L('Show me the geology', 'Покажи геологию'));
  ok('a request that would end the lesson does not end it', s.lesson && s.chips.length === 1, s);
  s = await type(L('What did I do wrong?', 'Что было не так?'));
  ok('nothing was wrong yet', s.lesson && s.answer.length > 10, s);
  await hush();
  await ev(() => { const T = window.__USE_APP.explore.training; document.querySelector('#talk .talk-v').click(); const v = T.view; const c = v.controls.find((x) => x.id === 'pump') || v.controls.find((x) => x.kind === 'toggle'); for (const x of [c, ...v.controls]) { T.act(x.actions[0].cmd, x.actions[0].arg); if (T.view.feedback && !T.view.feedback.ok) break; } });
  await p.waitForTimeout(400);
  const wrong = await ev(() => { const f = window.__USE_APP.explore.training.view.feedback; return f && f.text; });
  s = await talk();
  ok('with the voice on a refusal is spoken', Boolean(wrong) && s.spoken.includes(wrong.replace(/[«»“”"]/g, '').slice(0, 20)), [wrong, s.spoken]);
  s = await type(L('What did I do wrong?', 'Что было не так?'));
  ok('and explained on request', s.answer === wrong, [wrong, s.answer]);
  s = await type(L('stop', 'стоп'));
  ok('a bare "stop" does not end the lesson', Boolean(s.lesson), s);
  s = await type(L('Leave the exercise', 'Закончи упражнение'));
  ok('leaving it in so many words does', !s.lesson, s);

  // ---- everything that can be asked, the settings
  await ev(() => { window.__USE_APP.explore.talk.show(); document.querySelector('#talk [data-list]').click(); });
  s = await talk(); l = await layout();
  ok('the list shows commands and questions', s.chips.length > 45, s.chips.length);
  ok('and fits', tidy(l), l);
  await shot('list');
  await p.keyboard.press('Escape');
  ok('Escape closes the window', !(await talk()).open);
  await ev(() => document.getElementById('xSettings').click());
  await p.waitForTimeout(200);
  ok('the settings have speed, example and the rule for the microphone', await ev(() => document.querySelectorAll('#sheetBody [data-value="slow"], #sheetBody [data-value="fast"]').length === 2), 0);
  await hush();
  await ev(() => document.querySelector('#sheetBody [data-value="fast"]').click());
  await ev(() => [...document.querySelectorAll('#sheetBody .row button')][0].click());
  await p.waitForTimeout(150);
  ok('the example is read at the chosen speed', await ev(() => window.__spoken.length > 0 && window.__spoken.at(-1).rate > 1.1));
  await shot('settings');
  await ev(() => { document.getElementById('sheetClose').click(); window.__slow = 4000; window.__USE_APP.explore.openItem('hs-shaker'); });
  await p.waitForTimeout(300);
  ok('while something is read, a tap on the card stops it', await ev(() => { const was = document.body.classList.contains('speaking'); document.querySelector('#sheetActions .read').click(); return was && !document.body.classList.contains('speaking'); }));
  const waits = await ev(() => { window.__USE_APP.explore.startGame('easy'); return document.getElementById('xTalk').hidden; });
  ok('in the game it does not help', waits);
  return finish();
})().catch((e) => { console.error(e); process.exit(1); });
