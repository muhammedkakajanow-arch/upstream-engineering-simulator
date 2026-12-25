// Browser check of the game itself (ROADMAP, section OUTBREAK, D2): the start page, walking with a
// finger, every kind of thing that can be used, saving, being caught, the end, two languages, and that
// nothing sticks out of the screen.
//   npm run build:outbreak && USE_DIST=dist-outbreak node dlc/outbreak/check_game.cjs [phone|desktop] [folder for pictures]
//   PART=a (to the power board), PART=b (from the comms cabinet to the end), PART=c (up a ladder), PART=d (down again, both cameras, the crane),
//   PART=e (the people and the view from behind), PART=f, PART=g (the rooms of the quarters: light, what can be seen, what it costs; g also without power),
//   PART=h (control room, switch room and the decks), PART=i (cameras, searching, wedges, whoever comes along), PART=j (the second mode, «Survival»),
//   PART=k (chapter 2: from the start page down to the valve), PART=l (chapter 2: who walks there, the diesel, the end, back to chapter 1),
//   PART=m (chapter 3: the word, the mast, the call), PART=n (chapter 3: where people gather, the list, the vessel, the end); L=en, Q=medium
const { start, ok, parts, phone, failed } = require('../../tools/check_kit.cjs');

(async () => {
  const { open } = await start();
  const lang = process.env.L || 'ru', tier = process.env.Q || 'minimal';
  const t = await open({}, { 'use.lang': lang, 'use.quality': tier }, tier), p = t.p;
  ok('the simulator starts', await t.ready('onshore'), t.errors);
  const enter = async () => { await p.evaluate(() => document.querySelector('[data-addon="outbreak"]').click()); return t.until(() => { const b = document.querySelector('.addon-root [data-act="new"]'); return b && !b.disabled; }, 60000); };
  const tap = (sel) => p.evaluate((s) => { const b = document.querySelector('.addon-root ' + s); if (!b || b.disabled || !b.getClientRects().length) return false; b.click(); return true; }, sel);
  const S = () => p.evaluate(() => { const O = window.__USE_APP.outbreak, s = O.game && O.game.state; return s && { zone: s.zone, place: s.place, at: s.at, goal: s.goal, items: s.items, notes: s.notes, flags: Object.keys(s.flags).filter((k) => s.flags[k]), hidden: s.hidden, torch: s.torch.on, contacts: s.contacts, target: O.game.target(), shown: O.ui.shown }; });
  const put = async (at, yaw, zone) => { await p.evaluate(([a, y, z]) => { const O = window.__USE_APP.outbreak; if (z) O.game.state.zone = z; O.put(a, y); }, [at, yaw, zone]); await p.waitForTimeout(500); };
  const shown = (k) => t.until((x) => window.__USE_APP.outbreak.ui.shown === x, 8000, k);
  const holds = (f, ms = 12000) => t.until(new Function('const O = window.__USE_APP.outbreak, s = O && O.game && O.game.state; return Boolean(s && (' + f + '))'), ms); // no game while another place is loaded
  /** Presses the button of the game the way a finger or the key does. */
  const use = async (ms = 60) => { if (phone) { await p.evaluate(() => document.querySelector('.addon-root [data-act="use"]').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, bubbles: true }))); await p.waitForTimeout(ms); await p.evaluate(() => document.querySelector('.addon-root [data-act="use"]').dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, bubbles: true }))); } else { await p.keyboard.down('e'); await p.waitForTimeout(ms); await p.keyboard.up('e'); } };
  /** The sound of the game: f gets n = { state, levels, room, danger, speaks }. */
  const heard = (f, ms = 6000) => t.until(new Function('const n = window.__USE_APP.outbreak.sound.now; return Boolean(' + f + ')'), ms);
  const N = () => p.evaluate(() => { const o = window.__USE_APP.outbreak; return o && o.sound.now; });
  const fits = async (name) => { const wide = await p.evaluate(() => [...document.querySelectorAll('.addon-root button, .addon-root h1, .addon-root h2, .addon-root p')].filter((e) => e.getClientRects().length).filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 1; }).map((e) => e.textContent.slice(0, 40))); ok(name + ': everything fits the width', wide.length === 0, wide); await t.shot(name); };
  const options = async (...ids) => { for (const id of ids) { if (!(await shown('talk'))) return false; if (!(await tap(`[data-option="${id}"]`))) return false; await p.waitForTimeout(120); } return true; };
  /** How bright the picture is, 0..255. */
  const light = async () => { const png = (await p.screenshot({ type: 'png' })).toString('base64'); return p.evaluate(async (b) => { const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()), c = new OffscreenCanvas(48, 48), g = c.getContext('2d'); g.drawImage(i, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data; let s = 0; for (let k = 0; k < d.length; k += 4) s += d[k] * 0.3 + d[k + 1] * 0.6 + d[k + 2] * 0.1; return +(s / (d.length / 4)).toFixed(1); }, png); };

  /** The picture is not dark any more. */
  const clear = () => t.until(() => !document.querySelector('.ob-dark.on') && !window.__USE_APP.outbreak.ui.shown, 5000);
  /** Back to the simulator by the pause. */
  const leave = async () => { await clear(); await holds('O.game.state.t > 0.3'); if (phone) await tap('[data-act="pause"]'); else await p.keyboard.press('Escape'); await shown('pause'); return tap('[data-act="exit"]'); };

  ok('the start page of the game is ready', await enter(), t.errors);
  await fits('start');
  await tap('[data-act="new"]');
  const todo = parts('a,b,c,d,e,f,g,h,i,j,k,l,m,n');
  if (todo.includes('a')) await first();
  if (todo.includes('b')) await second();
  if (todo.includes('c') || todo.includes('d')) await ladders();
  if (todo.includes('e')) await people();
  if (todo.includes('f')) await rooms(['corridor', 'mess', 'drying', 'store', 'cabin1'], false);
  if (todo.includes('g')) await rooms(['corridor', 'lobby', 'cabin2', 'cabin3', 'cabin4'], true);
  if (todo.includes('h')) await decks();
  if (todo.includes('i')) await react();
  if (todo.includes('j')) await survival();
  if (todo.includes('k')) await below();
  if (todo.includes('l')) await belowEnd();
  if (todo.includes('m')) await signal();
  if (todo.includes('n')) await signalEnd();
  ok('no errors', t.errors.length === 0 && !(await p.evaluate(() => window.__USE_DIAG.addonError)), [t.errors, await p.evaluate(() => window.__USE_DIAG.addonError)]);
  console.log(failed() ? failed() + ' failed' : 'all checks passed');
  process.exit(failed() ? 1 : 0);

  async function first() {
  ok('the episode begins on the jetty', await holds('s.place === "jetty" && s.goal === "toControl"'), await S());
  ok('wind and sea are heard on the jetty', await heard('n.state === "running" && n.levels.sea > 0.2 && n.levels.wind > 0.05 && !n.levels.vent'), await N());
  const a0 = (await S()).at;
  if (phone) {
    const c = await p.context().newCDPSession(p), r = await p.evaluate(() => { const b = document.querySelector('.ob-stick').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r[0], y: r[1], id: 1 }] });
    await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r[0], y: r[1] - 45, id: 1 }] });
    await p.waitForTimeout(1500);
    await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r[0], y: r[1] - 45, id: 1 }, { x: 250, y: 300, id: 2 }] });
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else { await p.keyboard.down('w'); await p.waitForTimeout(1500); await p.keyboard.up('w'); }
  const a1 = (await S()).at;
  ok('the player walks', Math.hypot(a1[0] - a0[0], a1[2] - a0[2]) > 0.8, [a0, a1]);
  const yaw = () => p.evaluate(() => window.__USE_APP.scene.director.walker.yaw), y0 = await yaw();
  if (!phone) { await p.mouse.move(700, 300); await p.mouse.down(); await p.mouse.move(800, 300, { steps: 4 }); await p.mouse.up(); } else await p.evaluate(() => { const l = document.querySelector('.ob-look'), e = (n, x) => l.dispatchEvent(new PointerEvent(n, { pointerId: 9, clientX: x, clientY: 300, bubbles: true })); e('pointerdown', 100); e('pointermove', 200); e('pointerup', 200); });
  await p.waitForTimeout(400);
  ok('dragging turns the view', Math.abs((await yaw()) - y0) > 0.3, [y0, await yaw()]);
  await fits('hud');

  // conversation, card, save
  await put([9.9, 7.03, -6.4], 0);
  ok('Saar can be spoken to', (await S()).target?.id === 's-saar', await S());
  await use();
  ok('the talk opens', await shown('talk'), await S());
  ok('Saar is heard to speak, and the wind stays behind the door', await heard('n.speaks && n.levels.air > 0.05 && n.levels.wind < 0.1'), await N());
  await fits('talk');
  ok('the talk leads to the card and the first save', await options('line', 'part', 'ok') && await holds('s.items.includes("card") && s.goal === "toStore"') && await t.until(() => JSON.parse(localStorage.getItem('use.dlc.outbreak')).save, 3000), await S());
  await put([8.4, 7.03, -7.6], 1.57);
  await use();
  ok('the board opens', await shown('board'), await S());
  await fits('board');
  await tap('[data-person]');
  await fits('board-person');
  ok('a mark is kept', await tap('[data-mark="healthy"]') && await holds('Object.values(s.marks).includes("healthy")'));
  await tap('[data-act="back"]');
  await tap('[data-act="ok"]');
  await put([11.0, 7.03, -6.4], -1.57);
  await use();
  ok('a note opens and is kept', await shown('note') && await holds('s.notes.includes("log")'), await S());
  await fits('note');
  await tap('[data-act="ok"]');

  // through the door into the quarters
  await put([13.4, 7, 0], -1.57);
  await use();
  ok('the way into the quarters', await holds('s.zone === "quarters"') && await t.until(() => !document.querySelector('.ob-dark.on'), 5000), await S());
  await fits('lobby');
  ok('inside: ventilation instead of the sea', await heard('n.levels.vent > 0.05 && n.levels.sea < 0.05 && n.room.small > 0.2'), await N());
  await put([20.5, 7, 10.6], 1.57);
  await use();
  ok('the card opens the store', await holds('s.doors["d-store"].state === "open"'), await S());
  await put([16.3, 7, 10.6], 1.57);
  ok('the module lies there', (await S()).target?.id === 's-part', await S());
  await use();
  ok('taking it puts out the lights', await holds('s.items.includes("part") && s.flags.dark'), await S());
  ok('without power the ventilation falls silent', await heard('n.levels.vent === 0'), await N());
  const on0 = (await S()).torch;
  if (phone) await tap('[data-act="torch"]'); else await p.keyboard.press('f');
  await p.waitForTimeout(300);
  ok('the torch switches', (await S()).torch !== on0, await S());
  if (on0) { if (phone) await tap('[data-act="torch"]'); else await p.keyboard.press('f'); }
  await put([20.7, 7, 8.0], 0);
  await p.waitForTimeout(700);
  await fits('dark');

  // hiding, power, fire door
  await put([25.3, 7, 4.4], -2.3);
  const hide = (await S()).target;
  await use();
  ok('hiding', await holds('s.hidden'), [hide, await S()]);
  await p.waitForTimeout(400);
  await fits('hidden');
  await use();
  ok('coming out again', await holds('!s.hidden'), await S());
  await put([20.7, 7, 11.6], 3.14);
  await use();
  ok('the bolt of the fire door', await holds('s.flags.fireOpen'), await S());
  await p.waitForTimeout(300);
  await use();
  ok('out on the deck', await holds('s.zone === "deck"') && await t.until(() => !document.querySelector('.ob-dark.on'), 5000), await S());
  await put([11.0, 0, -6.1], 0);
  await use();
  ok('the power board opens', await shown('power'), await S());
  await fits('power');
  await tap('[data-line="light"]');
  await tap('[data-line="cams"]');
  ok('two lines get power', await tap('[data-act="apply"]') && await holds('s.flags.power && s.power.light && s.power.cams && !s.power.vent'), await S());

  }
  /** The view is changed in the pause (or with V). */
  async function fromBehind(on) {
    if (phone) { await tap('[data-act="pause"]'); await shown('pause'); await fits('pause-view'); await tap('[data-act="view"]'); await tap('[data-act="ok"]'); } else await p.keyboard.press('v');
    ok('the view ' + (on ? 'from behind' : 'through the own eyes'), await t.until((v) => window.__USE_APP.outbreak.director.third === v, 5000, on));
  }
  // the quarters (D3.3): every room by light and without, what can be seen, what it costs
  async function rooms(ids, power) {
  const spots = { corridor: [20.7, 9, 0], lobby: [15.6, 0.3, -1.57], mess: [18, 6.8, 0.7], store: [18.8, 9.1, 2.4], drying: [18.6, -7.2, 0.7], cabin1: [22.6, -8.6, -0.8], cabin2: [22.6, -4.2, -2.2], cabin3: [23.6, 1.2, -2.4], cabin4: [23, 8, -2.4] };
  const cost = () => p.evaluate(() => { const D = window.__USE_DIAG.perf, m = window.__USE_APP.scene.memory; return { calls: D.calls, triangles: D.triangles, geometries: m.geometries, textures: m.textures }; });
  const seen = () => p.evaluate(() => { const c = window.__USE_APP.outbreak.stage.place; return [...c.seen].map((i) => c.rooms[i].name.replace(/^.*_/, '')); });
  await p.evaluate(() => { const O = window.__USE_APP.outbreak; O.game.step = () => {}; O.game.state.threat.mode = 'away'; });
  const lit = {}, top = { calls: 0, triangles: 0 };
  let first = null;
  for (const id of ids) {
    const [x, z, yaw] = spots[id];
    await put([x, 7, z], yaw, 'quarters');
    await p.waitForTimeout(700); // the counters are renewed twice a second
    const c = await cost(), s = await seen();
    first = first || c;
    lit[id] = await light();
    top.calls = Math.max(top.calls, c.calls); top.triangles = Math.max(top.triangles, c.triangles);
    if (!s.includes(id) || s.length > 5 || lit[id] < 45) ok(`${id}: lit, and only what can be seen is drawn`, false, [lit[id], s]);
    await t.shot('room-' + id);
  }
  ok('the rooms with their lamps on: ' + ids.join(', '), Object.keys(lit).length === ids.length, lit);
  console.log('     ' + JSON.stringify({ light: lit, ...top }));
  ok('they are light enough for a phone: at most 100 draw calls and 150 000 triangles', top.calls > 3 && top.calls <= 100 && top.triangles <= 150000, top);
  if (power) {
  await p.evaluate(() => { const s = window.__USE_APP.outbreak.game.state; s.flags.dark = true; s.power = {}; s.torch.on = false; });
  const dark = {};
  for (const id of ['corridor', 'cabin2']) { const [x, z, yaw] = spots[id]; await put([x, 7, z], yaw); dark[id] = await light(); await t.shot('dark-' + id); }
  ok('without power it is dark', Object.entries(dark).every(([id, v]) => v < lit[id] * 0.45), dark);
  await p.evaluate(() => { window.__USE_APP.outbreak.game.state.torch.on = true; });
  await put([20.7, 7, 9], 0);
  await p.waitForTimeout(600);
  const torch = await light();
  ok('and the torch helps', torch > dark.corridor * 1.25, [dark.corridor, torch]);
  await t.shot('torch-corridor');
  }
  await p.waitForTimeout(600);
  const last = await cost();
  ok('nothing piles up on the way through the rooms', last.geometries <= first.geometries + 12 && last.textures <= first.textures + 2, [first, last]);
  }
  // the rooms on deck and what lies outside (D3.3b)
  async function decks() {
  const cost = () => p.evaluate(() => { const D = window.__USE_DIAG.perf, m = window.__USE_APP.scene.memory; return { calls: D.calls, triangles: D.triangles, geometries: m.geometries, textures: m.textures }; });
  const names = () => p.evaluate(() => { const c = window.__USE_APP.outbreak.stage.place; return [...c.seen].map((i) => c.rooms[i].name.replace(/^.*_/, '')); });
  await p.evaluate(() => { const O = window.__USE_APP.outbreak; O.game.state.torch.on = false; });
  const top = { calls: 0, triangles: 0 }, lit = {};
  let first = null;
  for (const [id, at, yaw, room] of [['control', [8.0, 7.03, -5.4], -0.6, 'control'], ['board', [9.7, 7.03, -6.9], 1.4, 'control'], ['switchroom', [8.7, 0.03, -5.4], -1.0, 'switchroom'], ['process', [9.0, 7, -0.4], -1.5, null], ['jetty', [5.4, -17.6, -14.2], 1.4, null]]) {
    await put(at, yaw, 'deck');
    await p.waitForTimeout(700);
    const c = await cost(), s = await names();
    first = first || c;
    top.calls = Math.max(top.calls, c.calls); top.triangles = Math.max(top.triangles, c.triangles);
    lit[id] = await light();
    if (room ? !s.includes(room) || lit[id] < 60 : id === 'jetty' && s.length) ok(`${id}: the right rooms, with their lamps on`, false, [s, lit[id]]);
    await t.shot('deck-' + id);
  }
  ok('the rooms on deck and the decks', Object.keys(lit).length === 5, lit);
  console.log('     ' + JSON.stringify({ light: lit, ...top }));
  ok('they are light enough for a phone: at most 110 draw calls and 330 000 triangles', top.calls > 3 && top.calls <= 110 && top.triangles <= 330000, top);
  // a locked door on the lowest deck (it could be walked through before D3.3b)
  await put([8.6, 0, -3.4], 0, 'deck');
  const push = await pusher(), z = () => p.evaluate(() => window.__USE_APP.outbreak.stage.player().z);
  const walk = async (to) => { await push(1); const there = await t.until((k) => window.__USE_APP.outbreak.stage.player().z < k, 9000, to); await p.waitForTimeout(1200); await push(0); return [there, +(await z()).toFixed(2)]; };
  const before = await walk(-3.9);
  ok('nobody walks through the locked door of the switch room', before[0] && before[1] > -4.4, before);
  await p.evaluate(() => { const O = window.__USE_APP.outbreak; O.game.state.doors['d-switch'].state = 'open'; O.put([8.6, 0, -3.4], 0); });
  await p.waitForTimeout(500);
  const after = await walk(-4.9);
  ok('and everybody through the open one', after[0], after);
  await p.waitForTimeout(600);
  const last = await cost();
  ok('nothing piles up on the way', last.geometries <= first.geometries + 14 && last.textures <= first.textures + 3, [first, last]);
  }
  // the place answers (D3.4b): the cameras, what can be searched, a wedge under a door, somebody who comes along
  /** Chapter 2 from the start page: it is open for whoever has finished the first. */
  async function toBelow() {
  await leave();
  await t.ready('onshore');
  await p.evaluate(() => localStorage.setItem('use.dlc.outbreak', JSON.stringify({ ...JSON.parse(localStorage.getItem('use.dlc.outbreak') || '{}'), best: { electrician: 'in', count: '23', trace: true } })));
  ok('the start page again', await enter());
  ok('with a result of chapter 1 it offers chapter 2', await p.evaluate(() => [...document.querySelectorAll('.addon-root .ob-mode')].filter((m) => m.querySelector('[data-act="new"]')).map((m) => m.dataset.mode).join()) === 'investigation,below,survival');
  await fits('chapters');
  await tap('[data-mode="below"] [data-act="new"]');
  ok('chapter 2 begins on the lower deck', await t.until(() => { const O = window.__USE_APP.outbreak, s = O.game && O.game.state; return Boolean(s && s.episode === 'below-1' && s.place === 'lower' && s.goal === 'toHatch'); }, 40000) && await clear(), await S());
  }
  /** Holds the button until f is true: pictures without a graphics chip are slower than the time of the game. */
  async function work(f, ms = 40000) {
  const button = (type) => p.evaluate((n) => document.querySelector('.addon-root [data-act="use"]').dispatchEvent(new PointerEvent(n, { pointerId: 7, bubbles: true })), type);
  if (phone) await button('pointerdown'); else await p.keyboard.down('e');
  const done = await holds(f, ms);
  if (phone) await button('pointerup'); else await p.keyboard.up('e');
  return done;
  }
  function costs() { return p.evaluate(() => { const D = window.__USE_DIAG.perf, m = window.__USE_APP.scene.memory; return { calls: D.calls, triangles: D.triangles, geometries: m.geometries, textures: m.textures }; }); }
  async function below() {
  await toBelow();
  const push = await pusher(), top = { calls: 0, triangles: 0 }, far = { calls: 0, triangles: 0 }, F = -4.4;
  const y = (f, ms = 25000) => t.until(new Function('const O = window.__USE_APP.outbreak, w = O.director.walker, s = O.game.state; return Boolean(' + f + ')'), ms);
  const look = async (list, most, zone) => { for (const [name, at, yaw] of list) { await put(at, yaw, zone); await t.shot('below-' + name); const c = await costs(); most.calls = Math.max(most.calls, c.calls); most.triangles = Math.max(most.triangles, c.triangles); } };
  await put([20.5, 0, -2.52], Math.PI);
  ok('the ladder in the open hatch', (await S()).target?.id === 'l-hatch', await S());
  await use();
  await y('w.ride && w.ride.phase === "climb"');
  await push(-1);
  ok('down it to the walkway below the deck', await y('!w.ride && Math.abs(w.y + 4.4) < 0.05'), await S());
  await push(0);
  ok('the way leads to the module', await holds('s.place === "under" && s.goal === "toNorth"'), await S());
  await look([['walkway', [19.3, F, -6], 2.6], ['south', [19.3, F, 8.5], 0.3], ['north', [16.0, F, -10.3], 1.57]], far, 'deck');
  await put([11.0, F, -9.7], Math.PI);
  await use();
  ok('the telephone at the door asks for a name', await shown('talk'), await S());
  await fits('below-hood');
  ok('and the door opens', await options('not', 'go') && await holds('s.flags.northOpen'), await S());
  await put([12.0, F, -9.5], Math.PI);
  await use();
  ok('into the passage', await holds('s.zone === "quarters" && s.place === "trunk"') && await clear(), await S());
  await put([12.0, F, 2.6], -1.57);
  ok('one can knock', (await S()).target?.id === 's-knock', await S());
  ok('and is let in', await work('s.flags.knocked'), await S());
  await put([13.3, F, 2.6], -0.5);
  await holds('s.place === "duty"');
  await use();
  ok('Brandt tells what is to be done', await options('diesel', 'ok') && await holds('s.flags["met:brandt"] && s.goal === "toWheel"'), await S());
  await put([13.6, F, 3.8], Math.PI);
  await use();
  ok('the list of the shift has six names', await shown('board') && await p.evaluate(() => document.querySelectorAll('.addon-root [data-person]').length) === 6, await S());
  await fits('below-list');
  await tap('[data-act="ok"]');
  await look([['duty', [13.2, F, 4.1], -0.8], ['trunk', [12.0, F, -7.0], Math.PI], ['generator', [10.6, F, -3.2], 0.6], ['electrical', [10.4, F, -1.6], 2.2], ['workshop', [10.6, F, 4.0], 0.9], ['tank', [13.4, F, -5.6], -0.9], ['compressor', [13.4, F, -1.4], -0.9], ['pumps', [7.6, F, 7.6], -1.35]], top, 'quarters');
  ok('the rooms are light enough for a phone: at most 100 draw calls and 150 000 triangles', top.calls > 3 && top.calls <= 100 && top.triangles <= 150000, top);
  // the valve below the walkway
  await p.evaluate(() => { const O = window.__USE_APP.outbreak, s = O.game.state; O.game.state.items.push('wheel'); s.flags.southOpen = true; });
  await put([14.6, F, 10.43], Math.PI, 'deck');
  ok('the ladder to the valve', (await S()).target?.id === 'l-valve', await S());
  await fits('below-ladder');
  await use();
  await y('w.ride && w.ride.phase === "climb"');
  await push(-1);
  ok('leads down to it', await y('!w.ride && Math.abs(w.y + 10) < 0.05'), await S());
  await push(0);
  await look([['valve', [15.6, -10, 12.5], 1.4]], far, 'deck');
  ok('and so are the walkways: at most 110 and 330 000', far.calls > 3 && far.calls <= 110 && far.triangles <= 330000, far);
  await put([14.6, -10, 12.6], 1.57);
  ok('the wheel fits', (await S()).target?.id === 's-valve', await S());
  ok('and opens the fuel', await work('s.flags.fuel && s.goal === "toAir" && !s.items.includes("wheel")'), await S());
  await leave();
  ok('back in the simulator', await t.ready('onshore') && await p.evaluate(() => !document.querySelector('.addon-root') && !window.__USE_APP.outbreak));
  ok('chapter 2 goes on where it was, and chapter 1 has kept its result', await enter() && await tap('[data-mode="below"] [data-act="continue"]') && await holds('s.episode === "below-1" && s.flags.fuel && s.place === "valve"', 40000) && await p.evaluate(() => JSON.parse(localStorage.getItem('use.dlc.outbreak')).best.electrician === 'in'), await S());
  await leave();
  ok('the simulator again', await t.ready('onshore'), t.errors);
  }
  async function belowEnd() {
  await toBelow();
  const F = -4.4, first = await costs();
  await p.evaluate(() => { Object.assign(window.__USE_APP.outbreak.game.state.flags, { knocked: true, northOpen: true, southOpen: true, 'met:brandt': true, 'calm:demir': true, 'told:bell': true }); });
  await put([13.6, F, 3.4], -0.9, 'quarters');
  ok('while one is with the shift, somebody begins to walk in the passage', await holds('s.threat.mode !== "away"', 40000), await S());
  await put([12.0, F, 1.25], -1.57);
  await use();
  ok('the telephone in the passage rings in any room', await options('tank', 'go') && await holds('s.fan && s.t > 0'), await S());
  await p.evaluate(() => { const O = window.__USE_APP.outbreak, s = O.game.state; Object.assign(s.threat, { mode: 'chase', x: 12.0, z: -1.2, room: 'trunk', calm: 0 }); O.put([12.0, -4.4, 0.6], 0); });
  await p.waitForTimeout(350);
  await t.shot('below-chase');
  ok('being caught costs time', await shown('caught') && (await S()).contacts === 1, await S());
  await fits('below-caught');
  await tap('[data-act="ok"]');
  ok('waking up with the shift', await holds('s.place === "duty"') && await clear(), await S());
  // the diesel
  await p.evaluate(() => { const s = window.__USE_APP.outbreak.game.state; Object.assign(s.flags, { fuel: true, air: true, barred: true }); });
  await put([10.0, F, -4.2], 0.4);
  await p.waitForTimeout(700);
  const dark = await light();
  await put([10.4, F, -6.75], 0);
  ok('the lever of the diesel', (await S()).target?.id === 's-start2', await S());
  ok('it runs, and the lamps burn', await work('s.flags.running && s.power.light'), await S());
  await put([10.0, F, -4.2], 0.4);
  await p.waitForTimeout(1500);
  const bright = await light();
  ok('the room is much brighter with them', bright > dark * 1.5, [dark, bright]);
  await t.shot('below-lit');
  await put([8.6, F, -0.9], 1.57);
  await use();
  ok('the panel offers four lines', await shown('power') && await p.evaluate(() => document.querySelectorAll('.addon-root [data-line]').length) === 4, await S());
  await fits('below-power');
  ok('two of them get power', await tap('[data-line="radio"]') && await tap('[data-line="heli"]') && await tap('[data-act="apply"]') && await holds('s.flags.power && s.power.radio && !s.power.crane && s.goal === "toBrandt"'), await S());
  await put([13.3, F, 2.6], -0.5);
  await holds('s.place === "duty"');
  await use();
  ok('Brandt asks who stays below', await shown('talk'), await S());
  await fits('below-final');
  ok('the end of the chapter', await options('novy', 'yes') && await shown('end'), await S());
  ok('tells what has become of everybody', await p.evaluate(() => { const l = [...document.querySelectorAll('.addon-root .ob-facts li')].map((e) => e.textContent); return l.length >= 5 && l.every((x) => x.length > 3 && !/[{}]|undefined/.test(x)) && [...document.querySelectorAll('.addon-root .ob-card p')].every((e) => e.textContent.length > 3); }), await p.evaluate(() => document.querySelector('.addon-root .ob-card').textContent));
  await fits('below-end');
  ok('the result is kept for the next chapter', await p.evaluate(() => { const b = JSON.parse(localStorage.getItem('use.dlc.outbreak')).below; return b.best && b.best.is.stays === 'novy' && b.best.hands.includes('line:radio') && b.save === null; }), await p.evaluate(() => localStorage.getItem('use.dlc.outbreak')));
  // from one place to the other and back: nothing of the first stays in the memory of the pictures
  await tap('[data-act="modes"]');
  await tap('[data-mode="investigation"] [data-act="new"]');
  ok('chapter 1 stands again at once', await holds('s.episode !== "below-1" && s.place === "jetty"', 40000) && await clear(), await S());
  await leave();
  await t.ready('onshore');
  ok('and so does chapter 2', await enter() && await tap('[data-mode="below"] [data-act="new"]') && await holds('s.episode === "below-1" && s.place === "lower"', 40000) && await clear(), await S());
  await p.waitForTimeout(800);
  const last = await costs();
  ok('nothing is left behind in the memory of the pictures', last.geometries <= first.geometries + 6 && last.textures <= first.textures + 4, [first, last]);
  await leave();
  ok('the simulator again', await t.ready('onshore'), t.errors);
  }
  /** Chapter 3 from the start page: it is open for whoever has finished the second. */
  async function toSignal() {
  await leave();
  await t.ready('onshore');
  await p.evaluate(() => localStorage.setItem('use.dlc.outbreak', JSON.stringify({ ...JSON.parse(localStorage.getItem('use.dlc.outbreak') || '{}'), best: { electrician: 'in', count: '23', trace: true }, below: { save: null, best: { is: { stays: 'demir' }, hands: ['has:tag', 'count:23', 'rand:in', 'safe:tarr', 'safe:santos', 'calm:demir', 'line:radio', 'line:heli'] } } })));
  ok('the start page again', await enter());
  ok('with a result of chapter 2 it offers chapter 3', await p.evaluate(() => [...document.querySelectorAll('.addon-root .ob-mode')].filter((m) => m.querySelector('[data-act="new"]')).map((m) => m.dataset.mode).join()) === 'investigation,below,signal,survival');
  await fits('chapters3');
  await tap('[data-mode="signal"] [data-act="new"]');
  ok('chapter 3 begins at the control room, with the two lines of chapter 2', await t.until(() => { const O = window.__USE_APP.outbreak, s = O.game && O.game.state; return Boolean(s && s.episode === 'signal-1' && s.goal === 'toSaar' && s.power.radio && s.power.heli && s.t > 0.2); }, 40000) && await clear(), await S());
  }
  async function see(list, most, zone = 'deck') { for (const [name, at, yaw] of list) { await put(at, yaw, zone); await p.waitForTimeout(300); await t.shot('signal-' + name); const c = await costs(); most.calls = Math.max(most.calls, c.calls); most.triangles = Math.max(most.triangles, c.triangles); } }
  function boatAt() { return p.evaluate(() => window.__USE_APP.outbreak.stage.boatAt); }
  async function signal() {
  await toSignal();
  const push = await pusher(), top = { calls: 0, triangles: 0 }, R = 19.4, M = 26.5;
  const y = (f, ms = 30000) => t.until(new Function('const O = window.__USE_APP.outbreak, w = O.director.walker, s = O.game.state; return Boolean(' + f + ')'), ms);
  const off = await boatAt();
  ok('the vessel lies off, in sight of the decks', off && off[2] > 60, off);
  await p.evaluate(() => { const s = window.__USE_APP.outbreak.game.state, a = s.people.saar.at; window.__USE_APP.outbreak.put([a[0] - 1.2, a[1], a[2]], -1.57); });
  await p.waitForTimeout(500);
  ok('Saar waits for the player', (await S()).target?.id === 's-saar', await S());
  await use();
  ok('she asks for a word only the player knows', await options('learn', 'b', 'go') && await holds('s.flags.word && s.items.includes("wordb") && s.goal === "toMast"'), await S());
  if (phone) await tap('[data-act="notebook"]'); else await p.keyboard.press('n');
  ok('it is written on a slip in the notebook', await shown('notebook') && await p.evaluate(() => Boolean(document.querySelector('.addon-root [data-item="wordb"]'))), await S());
  await fits('signal-notebook');
  await tap('[data-act="ok"]');
  await see([['top', [9.6, 14, 14.2], 3.3], ['roof', [22.5, R, 4.6], 2.2], ['dome', [21.0, R, -6.4], 1.8]], top);
  await put([16.5, R, 8.35], Math.PI);
  ok('the ladder of the mast', (await S()).target?.id === 'l-mast' && (await S()).target?.end === 'foot', await S());
  await fits('signal-ladder');
  await use();
  ok('the player holds it', await y('w.ride && w.ride.phase === "climb"'), await S());
  await push(1);
  ok('and climbs to the platform', await y('!w.ride && Math.abs(w.y - ' + M + ') < 0.06'), await S());
  await push(0);
  ok('which is a place of its own', await holds('s.place === "mast"'), await S());
  await see([['mast', [16.6, M, 10.3], 3.4]], top);
  await put([16.75, M, 9.95], Math.PI / 2);
  ok('the torn cable', (await S()).target?.id === 's-feeder', await S());
  ok('is joined while the button is held', await work('s.flags.fed'), await S());
  await put([16.75, M, 10.3], Math.PI / 2);
  await holds('O.game.target() && O.game.target().id === "s-mast"');
  await use();
  ok('the vessel answers', await shown('talk'), await S());
  await fits('signal-call');
  ok('somebody of that name is on board already', await options('who', 'paper', 'list', 'go') && await holds('s.flags.contact && !s.flags.aloud && s.goal === "gather"'), await S());
  ok('Tan stands at the foot of the ladder', await holds('s.people.tan.mode === "mast"'), await S());
  await put([16.5, M, 9.75], 0);
  ok('the way down', (await S()).target?.id === 'l-mast' && (await S()).target?.end === 'top', await S());
  await use();
  await y('w.ride && w.ride.phase === "climb"');
  await push(-1);
  ok('back on the roof', await y('!w.ride && Math.abs(w.y - ' + R + ') < 0.05'), await S());
  await push(0);
  await see([['tan', [16.7, R, 7.9], -2.4]], top);
  ok('the roof and the mast are light enough for a phone: at most 110 draw calls and 330 000 triangles', top.calls > 3 && top.calls <= 110 && top.triangles <= 330000, top);
  console.log('     ' + JSON.stringify(top));
  await leave();
  ok('back in the simulator', await t.ready('onshore') && await p.evaluate(() => !document.querySelector('.addon-root') && !window.__USE_APP.outbreak));
  ok('chapter 3 goes on where it was', await enter() && await tap('[data-mode="signal"] [data-act="continue"]') && await holds('s.episode === "signal-1" && s.flags.contact && s.items.includes("wordb")', 40000), await S());
  await leave();
  ok('the simulator again', await t.ready('onshore'), t.errors);
  }
  async function signalEnd() {
  await toSignal();
  const first = await costs(), top = { calls: 0, triangles: 0 };
  await p.evaluate(() => { const s = window.__USE_APP.outbreak.game.state; Object.assign(s.flags, { 'met:saar': true, word: true, fed: true, contact: true }); s.values.word = 'a'; s.items.push('worda'); Object.assign(s.people.tan, { mode: 'muster', zone: 'deck', at: [22.4, 0, 11.6] }); });
  await see([['muster', [21.5, 0, 12.8], 0], ['muster2', [26.0, 0, 9.6], 1.35]], top);
  ok('people stand at the muster', await holds('s.place === "muster" && s.flags["seen:muster"]') && await t.until(() => window.__USE_APP.outbreak.stage.people.cast.filter((a) => a.id !== 'player').length >= 9, 15000), await S());
  ok('all of them together are light enough for a phone', top.calls > 3 && top.calls <= 110 && top.triangles <= 330000, top);
  console.log('     ' + JSON.stringify(top));
  await p.evaluate(() => { const s = window.__USE_APP.outbreak.game.state, a = s.people.idris.at; window.__USE_APP.outbreak.put([a[0] + 1.1, a[1], a[2]], 1.57); });
  await holds('O.game.target() && O.game.target().id === "s-idris"');
  await use();
  ok('Idris can check whose voice it is', await options('check') && await shown('talk'), await S());
  await fits('signal-idris');
  ok('Tan is asked', await options('tan') && await shown('talk'), await S());
  ok('and one can stop', await t.until(() => { const b = document.querySelector('.addon-root [data-option="go"]') || document.querySelector('.addon-root [data-option="more"]') || document.querySelector('.addon-root [data-option="none"]'); if (b) b.click(); return !window.__USE_APP.outbreak.ui.shown; }, 8000), await S());
  // the list on the board of the control room
  await put([8.4, 7.03, -7.6], Math.PI / 2);
  ok('the board in the control room', (await S()).target?.id === 's-board', await S());
  await use();
  ok('shows whoever can be named', await shown('board') && await p.evaluate(() => document.querySelectorAll('.addon-root [data-person]').length) >= 12, await S());
  await fits('signal-board');
  const mark = async (who, m) => (await tap(`[data-person="${who}"]`)) && (await tap(`.ob-marks [data-mark="${m}"]`)) && (await holds(`s.marks.${who} === "${m}"`)) && tap('[data-act="back"]');
  for (const [who, m] of [['brandt', 'aboard'], ['idris', 'aboard'], ['havlik', 'cabin']]) ok(`${who}: ${m}`, await mark(who, m), await p.evaluate(() => document.querySelector('.addon-root .ob-card').innerHTML.slice(0, 900)));
  await fits('signal-marks');
  await tap('[data-act="ok"]');
  await put([11.0, 7.03, -9.6], -1.57);
  await holds('O.game.target() && O.game.target().id === "s-radio"');
  await use();
  ok('the list goes out by radio', await options('read', 'yes', 'go') && await holds('s.flags.sent && s.goal === "toBoat"'), await S());
  ok('and the vessel comes', await t.until(() => { const b = window.__USE_APP.outbreak.stage.boatAt; return b && b[2] < 60; }, 40000), await boatAt());
  await see([['jetty', [2.4, -17.6, -13.8], 1.05]], top);
  // whoever stands on her deck comes with her: at every moment within reach of her middle, never on the water
  const along = await p.evaluate(() => new Promise((done) => {
    const O = window.__USE_APP.outbreak, far = [];
    const id = setInterval(() => {
      const b = O.stage.boatAt, c = O.stage.people.cast.find((a) => a.id === 'norden');
      if (b && c) far.push(Math.hypot(c.at[0] - b[0], c.at[2] - b[2]));
      if (O.game.state.flags.berthed || far.length > 1500) { clearInterval(id); done([far.length, Math.max(...far)]); }
    }, 60);
  }));
  ok('the one in blue comes with her, standing on her deck', along[0] > 3 && along[1] < 1.2, along);
  ok('somebody in blue stands on her deck once she lies at the jetty', await t.until(() => { const O = window.__USE_APP.outbreak, b = O.stage.boatAt; return b && b[2] < -17 && O.stage.people.cast.some((a) => a.id === 'norden'); }, 120000), await boatAt());
  await see([['quay', [-0.6, -17.6, -13.6], 0.75]], top);
  ok('the jetty as well', top.calls <= 110 && top.triangles <= 330000, top);
  await put([-3.4, -17.6, -13.9], 0.6);
  await holds('O.game.target() && O.game.target().id === "s-boat"');
  await use();
  ok('the master asks for the word', await shown('talk'), await S());
  await fits('signal-word');
  ok('the right word, and a cabin', await options('a', 'cabin', 'yes') && await shown('end'), await S());
  ok('the end tells what has become of everybody', await p.evaluate(() => { const e = document.querySelector('.addon-root .ob-card'), l = [...e.querySelectorAll('.ob-facts li')].map((x) => x.textContent); return l.length >= 4 && l.every((x) => x.length > 3) && !/[{}]|undefined|null/.test(e.textContent); }), await p.evaluate(() => document.querySelector('.addon-root .ob-card').textContent));
  await fits('signal-end');
  ok('and is kept', await p.evaluate(() => { const b = JSON.parse(localStorage.getItem('use.dlc.outbreak')).signal; return b.best && b.best.is.fate === 'cabin' && b.save === null; }), await p.evaluate(() => localStorage.getItem('use.dlc.outbreak')));
  await tap('[data-act="modes"]');
  await tap('[data-mode="investigation"] [data-act="new"]');
  ok('chapter 1 stands again at once', await holds('s.episode !== "signal-1" && s.place === "jetty"', 40000) && await clear(), await S());
  await leave();
  await t.ready('onshore');
  ok('and so does chapter 3', await enter() && await tap('[data-mode="signal"] [data-act="new"]') && await holds('s.episode === "signal-1" && s.goal === "toSaar"', 40000) && await clear(), await S());
  await p.waitForTimeout(800);
  const last = await costs();
  ok('nothing is left behind in the memory of the pictures', last.geometries <= first.geometries + 6 && last.textures <= first.textures + 4, [first, last]);
  await leave();
  ok('the simulator again', await t.ready('onshore'), t.errors);
  }
  async function survival() {
  await leave();
  ok('the start page again', await t.ready('onshore') && await enter());
  ok('it offers both ways to play', await p.evaluate(() => [...document.querySelectorAll('.addon-root .ob-mode')].map((m) => m.dataset.mode).join()) === 'investigation,below,signal,survival');
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('use.dlc.outbreak') || '{}').save || null);
  await tap('[data-mode="survival"] [data-act="new"]');
  ok('Survival begins in the control room with a clock that runs', await holds('s.episode === "incident-1-survival" && s.place === "control" && s.left < 599 && s.left > 560') && await clear(), await S());
  const strip = () => p.evaluate(() => { const e = document.querySelector('.ob-strip'); return !e || e.hidden ? null : { time: e.querySelector('b').textContent, hearts: e.querySelectorAll('.on').length, kit: [...e.querySelectorAll('[data-kit]')].map((k) => k.dataset.kit).join(), text: e.textContent }; });
  const s0 = await strip();
  ok('the strip shows the time, the strength, who is out and what one carries', s0 && /^9:\d\d$/.test(s0.time) && s0.hearts === 3 && s0.kit === 'wedge' && s0.text.includes('0/4'), s0);
  await fits('survival-hud');
  // whom to look for
  if (phone) await tap('[data-act="notebook"]'); else await p.keyboard.press('n');
  ok('the notebook names the four, and one can choose', await shown('notebook') && await p.evaluate(() => document.querySelectorAll('.addon-root [data-act="aim"]').length) === 4 && await tap('[data-person="kool"]') && await holds('s.aim === "kool"'), await S());
  await fits('survival-people');
  await tap('[data-act="ok"]');
  ok('the task follows', await holds('s.goal === "p-kool"'), await S());
  // the vessel waits
  await put([-2.6, -17.6, -14.2], 0.3, 'deck');
  await t.shot('survival-boat');
  ok('the vessel lies at the jetty', await p.evaluate(() => window.__USE_APP.outbreak.stage.boatAt !== null), await p.evaluate(() => window.__USE_APP.outbreak.stage.boatAt));
  // a red bottle, used
  await p.evaluate(() => { const O = window.__USE_APP.outbreak, s = O.game.state; Object.assign(s.threat, { mode: 'patrol', x: 20.7, z: 12, room: 'corridor', pause: 999, calm: 60 }); s.hunt = 1e6; O.ui.hush(); });
  await put([15.6, 7, 0.4], 2.4, 'quarters');
  await holds('s.place === "lobby"');
  ok('the red bottle in the lobby can be taken', (await S()).target?.id === 'x-spray1', await S());
  await use();
  ok('one has it, and it is gone from the wall', await holds('s.kit.spray === 1 && s.done.includes("x-spray1")') && await t.until(() => (document.querySelector('.ob-strip [data-kit="spray"]') || 0) && window.__USE_APP.outbreak.stage.place.gone.length === 1, 4000), await strip());
  await p.evaluate(() => { const O = window.__USE_APP.outbreak, s = O.game.state; O.put([20.7, 7, 4], Math.PI); Object.assign(s.threat, { mode: 'chase', x: 20.7, z: 9, room: 'corridor', pause: 0, calm: 0 }); });
  ok('with it close, the second button is the cloud', await t.until(() => { const b = document.querySelector('.addon-root [data-act="alt"]'); return b && b.getClientRects().length > 0 && b.dataset.kind === 'spray'; }, 6000), await S());
  if (phone) await tap('[data-act="alt"]'); else await p.keyboard.press('q');
  ok('it stands in the powder and loses the player', await holds('s.threat.mode === "lost" && !s.kit.spray', 4000), await p.evaluate(() => window.__USE_APP.outbreak.game.state.threat));
  await p.waitForTimeout(250);
  await t.shot('survival-cloud');
  // caught: one tears loose
  await p.evaluate(() => { const O = window.__USE_APP.outbreak, s = O.game.state; Object.assign(s.threat, { mode: 'chase', x: s.at[0], z: s.at[2] + 0.6, room: s.place, pause: 0, calm: 0, wait: 0 }); });
  ok('one tears loose and is weaker', await holds('s.health === 2 && !O.ui.shown', 8000) && await t.until(() => document.querySelectorAll('.ob-strip .on').length === 2, 4000), await strip());
  await fits('survival-hurt');
  // out of breath
  await p.evaluate(() => { const O = window.__USE_APP.outbreak; Object.assign(O.game.state.threat, { mode: 'patrol', x: 20.7, z: 12, room: 'corridor', pause: 999, calm: 60 }); O.game.state.breath = 0.02; O.put([9.0, 7, -1.2], 1.57); O.game.state.zone = 'deck'; });
  // the end by boat
  await put([-3.6, -17.6, -14.0], 0.4, 'deck');
  await holds('s.place === "jetty"');
  ok('one can go aboard', (await S()).target?.id === 'x-boat', await S());
  await use();
  ok('the master asks twice, then the vessel leaves', await options('leave', 'yes') && await shown('end'), await S());
  await fits('survival-end');
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('use.dlc.outbreak')));
  ok('the result is kept, and Investigation keeps its own', kept.survival.best.how === 'boat' && kept.survival.save === null && JSON.stringify(kept.save || null) === JSON.stringify(before), kept);
  ok('once more: a new clock, and one sees it', await tap('[data-act="new"]') && await holds('s.left > 590 && !s.over && s.health === 3') && await clear(), await S());
  await holds('Boolean(s.done.includes("x-start2"))', 20000);
  await leave();
  ok('the start page tells the best result and goes on with the time that was left', await t.ready('onshore') && await enter() && await p.evaluate(() => { const m = document.querySelector('[data-mode="survival"]'), b = m.querySelector('[data-act="continue"]'); return Boolean(b) && /9:\d\d/.test(b.textContent) && /0/.test(m.querySelector('.ob-soft').textContent); }), await p.evaluate(() => document.querySelector('[data-mode="survival"]').textContent));
  await fits('survival-start');
  ok('and Investigation is as it was', await tap('[data-mode="investigation"] [data-act="new"]') && await holds('s.episode === "incident-1" && s.left === null && s.place === "jetty"') && await clear() && await strip() === null && await p.evaluate(() => window.__USE_APP.outbreak.stage.place.gone.length === 0), await S());
  }
  async function react() {
  const cast = (id) => p.evaluate((i) => window.__USE_APP.outbreak.stage.people.cast.find((a) => a.id === i) || null, id);
  const hold = async (on) => { if (phone) await p.evaluate((n) => document.querySelector('.addon-root [data-act="use"]').dispatchEvent(new PointerEvent(n, { pointerId: 7, bubbles: true })), on ? 'pointerdown' : 'pointerup'); else if (on) await p.keyboard.down('e'); else await p.keyboard.up('e'); };
  const free = () => t.until(() => !window.__USE_APP.outbreak.ui.shown && !document.querySelector('.ob-dark.on'), 5000);
  await p.evaluate(() => { const O = window.__USE_APP.outbreak, s = O.game.state; O.ui.hush(); s.flags['met:saar'] = true; s.items.push('card'); });
  await put([12.0, 7.03, -9.7], -0.75, 'deck');
  ok('the screens of the cameras can be used', (await S()).target?.id === 's-cams', await S());
  await use();
  ok('a camera shows the corridor', await holds('s.watch === "north" && O.stage.inside') && await p.evaluate(() => !document.querySelector('.ob-cams').hidden && !document.querySelector('.ob-stick').getClientRects().length), await S());
  await p.waitForTimeout(700);
  ok('and somebody who stands at the wall', Boolean(await cast('thiel')), await cast('thiel'));
  await fits('cams');
  const cost = await p.evaluate(() => { const i = window.__USE_DIAG.perf || {}; return { calls: i.calls, triangles: i.triangles }; });
  ok('the picture of the camera costs no more than the rooms', cost.calls <= 100 && cost.triangles <= 150000, cost);
  ok('then nobody any more', await holds('s.flags["cam:north"]', 20000) && await t.until(() => !window.__USE_APP.outbreak.stage.people.cast.some((a) => a.id === 'thiel'), 5000), await cast('thiel'));
  ok('another camera', await tap('[data-cam="mess"]') && await holds('s.watch === "mess"'), await S());
  ok('the telephone under it rings', await tap('[data-act="ring"]') && await holds('s.fan && s.fan.id === "ring"') && await p.evaluate(() => document.querySelector('.addon-root [data-act="ring"]').disabled), await S());
  ok('away from the screen', await tap('[data-act="camsoff"]') && await holds('!s.watch && !O.stage.inside') && await t.until(() => { const O = window.__USE_APP.outbreak, w = O.director.walker, c = O.director.controls.object; return Math.hypot(c.position.x - w.x, c.position.z - w.z) < 0.6 && !document.querySelector('.ob.cam'); }, 5000), await S());

  await put([16.5, 7, -11.6], 0.0, 'quarters');
  ok('a locker can be searched', (await S()).target?.id === 'q-lockers', await S());
  await hold(true);
  ok('the button is held, then one has it', await holds('s.kit.wedge === 1', 25000), await S());
  await hold(false);
  await fits('search');
  await put([18.5, 7, 10.6], -1.57);
  ok('the wedge is offered at the shut door', (await S()).target?.alt === 'wedge' && await t.until(() => document.querySelector('.addon-root [data-act="alt"]').getClientRects().length > 0, 4000), await S());
  await fits('wedge');
  if (phone) await tap('[data-act="alt"]'); else await p.keyboard.press('q');
  ok('it is under the door', await holds('s.wedges["d-store"] && !s.kit.wedge'), await S());
  await p.waitForTimeout(400);
  await use();
  ok('and out again', await holds('!s.wedges["d-store"] && s.kit.wedge === 1'), await S());
  if (phone) await tap('[data-act="notebook"]'); else await p.keyboard.press('n');
  ok('what one carries can be looked at', await shown('notebook') && await tap('[data-item="card"]') && await holds('s.flags["seen:card"]'), await S());
  await fits('examine');
  await tap('[data-act="back"]');
  await tap('[data-act="ok"]');
  await free();

  // the painter comes along, out through the lobby
  await p.evaluate(() => { const O = window.__USE_APP.outbreak, s = O.game.state; Object.assign(s.flags, { dark: true, power: true, fireOpen: true }); s.power = { ...s.power, light: true }; s.threat.mode = 'away'; O.ui.hush(); });
  await holds('s.people.santos.mode === "hide"');
  await put([24.4, 7, 2.2], -1.05);
  ok('somebody hides behind the bunk', (await S()).target?.id === 's-santos' && await t.until(() => window.__USE_APP.outbreak.stage.people.cast.some((a) => a.id === 'santos' && a.pose === 'hide'), 5000), [await S(), await cast('santos')]);
  await t.shot('react-hide');
  await use();
  ok('spoken to gently, he comes along', await options('name', 'come', 'go') && await holds('s.people.santos.mode === "follow"'), await S());
  await p.evaluate(() => { const s = window.__USE_APP.outbreak.game.state; s.threat.mode = 'away'; });
  await put([20.7, 7, 5.2], 0);
  await p.evaluate(() => { const s = window.__USE_APP.outbreak.game.state; s.people.santos.at = [20.7, 7, 6.4]; });
  const push = await pusher(), z0 = await p.evaluate(() => window.__USE_APP.outbreak.stage.player().z);
  await push(1);
  await t.until((k) => window.__USE_APP.outbreak.stage.player().z < k - 3.6, 12000, z0);
  await push(0);
  ok('he walks in the steps of the player', await holds('Math.hypot(s.people.santos.at[0] - s.at[0], s.people.santos.at[2] - s.at[2]) < 2.6 && s.people.santos.at[2] < 5', 9000), await p.evaluate(() => { const s = window.__USE_APP.outbreak.game.state; return [s.at, s.people.santos]; }));
  await put([15.2, 7, 0], 1.57);
  await p.evaluate(() => { const s = window.__USE_APP.outbreak.game.state; s.people.santos.at = [16.4, 7, 0]; });
  await use();
  ok('and out onto the deck', await holds('s.zone === "deck" && s.people.santos.zone === "deck" && ((s.people.santos.at = [12.98, 7, 9]), (s.people.santos.i = 6), true)') && await holds('s.flags["safe:santos"]', 45000), await p.evaluate(() => window.__USE_APP.outbreak.game.state.people.santos));
  }
  // the people (D3.2): who is there, what they do, the own figure
  async function people() {
  const cast = () => p.evaluate(() => Object.fromEntries(window.__USE_APP.outbreak.stage.people.cast.map((a) => [a.id, a])));
  const does = (id, pose, ms = 8000) => t.until(([i, k]) => { const a = window.__USE_APP.outbreak.stage.people.cast.find((x) => x.id === i); return Boolean(a) && a.pose === k; }, ms, [id, pose]);
  await put([9.9, 7.03, -5.4], 0, 'deck');
  let c = await cast();
  ok('the operator is at the desk, and the own body is there', c.saar && c.saar.pose === 'work' && c.saar.level < 2 && c.player && c.player.level === 3 && !c.rand && !c.thiel, c);
  await put([9.9, 7.03, -6.4], 0);
  await use();
  ok('spoken to, she turns round and talks', await shown('talk') && await t.until(() => { const a = window.__USE_APP.outbreak.stage.people.cast.find((x) => x.id === 'saar'); return a && a.pose === 'talk' && Math.cos(a.yaw) > 0.9; }, 9000), (await cast()).saar);
  await t.shot('people-talk');
  await p.evaluate(() => { const O = window.__USE_APP.outbreak; O.game.state.talk = null; O.ui.close(); O.game.state.flags.line = true; });
  await put([6.2, 7, 11.2], -1.3);
  ok('the crane operator waits far from the player', await does('vild', 'ward') || await does('vild', 'wait', 1000), await cast());
  await put([8.9, 7, -0.6], -0.2);
  ok('the electrician stands at the door', await does('rand', 'still'), await cast());
  await p.evaluate(() => { const O = window.__USE_APP.outbreak; O.game.step = () => {}; O.game.state.talk = { id: 'rand', node: 'hand' }; });
  ok('and shows the hand', await does('rand', 'show'), await cast());
  await p.waitForTimeout(900);
  await t.shot('people-hand');
  await p.evaluate(() => { const O = window.__USE_APP.outbreak, s = O.game.state; s.talk = null; Object.assign(s.threat, { mode: 'chase', x: 20.7, z: -3, yaw: 0.05, moved: 1 }); });
  await put([20.7, 7, 0.4], 0, 'quarters');
  ok('the one in the corridor has a body', await does('thiel', 'chase'), await cast());
  await t.shot('people-corridor');
  await p.evaluate(() => { window.__USE_APP.outbreak.game.state.threat.mode = 'away'; });
  await fromBehind(true);
  ok('the own figure is seen whole', await t.until(() => { const a = window.__USE_APP.outbreak.stage.people.cast.find((x) => x.id === 'player'); return a && a.level < 3; }, 5000), await cast());
  await t.shot('people-behind');
  await p.evaluate(() => { window.__USE_APP.outbreak.game.state.hidden = 'x'; });
  ok('from a hiding place one looks through the own eyes', await t.until(() => { const O = window.__USE_APP.outbreak; return !O.director.third && !O.stage.people.cast.some((a) => a.id === 'player'); }, 5000), await cast());
  await p.evaluate(() => { window.__USE_APP.outbreak.game.state.hidden = null; });
  ok('and afterwards from behind again', await t.until(() => window.__USE_APP.outbreak.director.third, 5000));
  await fromBehind(false);
  }
  async function pusher() {
  const cdp = phone && await p.context().newCDPSession(p), touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const stick = phone && await p.evaluate(() => { const b = document.querySelector('.ob-stick').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
  let held = false;
  /** The left finger on the stick, or the key; dir 1: up, -1: down, 0: let go. */
  return async (dir) => {
    if (!phone) { await p.keyboard.up('w'); await p.keyboard.up('s'); if (dir) await p.keyboard.down(dir > 0 ? 'w' : 's'); return; }
    if (held) await touch('touchEnd', []);
    held = Boolean(dir);
    if (dir) { await touch('touchStart', [{ x: stick[0], y: stick[1], id: 1 }]); await touch('touchMove', [{ x: stick[0], y: stick[1] - 45 * dir, id: 1 }]); }
  };
  }
  // ladders (D3.1): hatch, up and down with a stop, both cameras, and nothing is left behind
  async function ladders() {
  const W = () => p.evaluate(() => { const O = window.__USE_APP.outbreak, w = O.director.walker, c = O.director.controls.object, m = window.__USE_APP.scene.memory; return { y: w.y, phase: w.ride && w.ride.phase, on: O.game.ladder, back: Math.hypot(c.position.x - w.x, c.position.z - w.z), eye: c.position.y - w.y, memory: JSON.stringify(m) }; });
  const y = (f, ms = 20000) => t.until(new Function('const O = window.__USE_APP.outbreak, w = O.director.walker, s = O.game.state; return Boolean(' + f + ')'), ms);
  const push = await pusher();
  if (todo.includes('c')) {
  await put([10.4, 0, -1.0], -0.25);
  ok('the lever of the hatch', (await S()).target?.id === 's-hatch', await S());
  await use();
  ok('the hatch opens', await holds('s.flags.hatchOpen'), await S());
  await put([10.2, 0, -1.15], 0);
  ok('the button offers the way up', (await S()).target?.id === 'l-hatch' && (await S()).target?.end === 'foot', await S());
  await fits('ladder-foot');
  await use();
  ok('the player holds the ladder', await y('w.ride && w.ride.phase === "climb"'), await W());
  await push(1);
  ok('up', await y('w.y > 2.2'), await W());
  await push(0);
  // hands and feet find their rung first; counted in pictures, because on a busy machine the game is slower than the clock on the wall
  const stop = await p.evaluate(() => new Promise((done) => {
    const w = window.__USE_APP.outbreak.director.walker, from = w.y;
    let last = w.y, same = 0, n = 0;
    const look = () => { same = Math.abs(w.y - last) < 1e-6 ? same + 1 : 0; last = w.y; n += 1; if (same >= 10 || n > 900 || !w.ride) done({ y: w.y, from, pictures: n, pitch: w.ride && w.ride.ladder.pitch, foot: w.ride && w.ride.ladder.foot[1] }); else requestAnimationFrame(look); };
    requestAnimationFrame(look);
  }));
  const rungs = (stop.y - stop.foot) / stop.pitch - 0.5; // at rest the feet are on two neighbouring rungs, so the body is half a step above the lower one
  ok('a stop ends with both feet on a rung', Math.abs(rungs - Math.round(rungs)) < 0.02 && Math.abs(stop.y - stop.from) <= stop.pitch * 1.5, stop);
  await p.waitForTimeout(600);
  ok('and holds there', Math.abs((await W()).y - stop.y) < 0.001 && (await W()).phase === 'climb', [stop, await W()]);
  await fits('ladder-stop');
  if (phone) await tap('[data-act="pause"]'); else await p.keyboard.press('Escape');
  ok('the pause on the ladder', await shown('pause') && (await W()).on === 'l-hatch', await W());
  await tap('[data-act="ok"]');
  await push(1);
  ok('through the hatch onto the main deck', await y('!w.ride && Math.abs(w.y - 7) < 0.05'), await W());
  await push(0);
  await p.waitForTimeout(300);
  const at = (await S()).at;
  await push(-1);
  await p.waitForTimeout(700);
  await push(0);
  const on = (await S()).at;
  ok('and walks on', Math.hypot(on[0] - at[0], on[2] - at[2]) > 0.25 && Math.abs(on[1] - 7) < 0.1, [at, on]);
  }
  if (!todo.includes('d')) return;
  await p.evaluate(() => { window.__USE_APP.outbreak.game.state.flags.hatchOpen = true; });
  for (const third of [false, true]) {
    if (third) await fromBehind(true);
    await put([10.2, 7, -2.52], Math.PI);
    await use();
    ok('down from above' + (third ? ', seen from behind' : ''), await y('w.ride && w.ride.phase === "climb"'), await W());
    await push(-1);
    ok('  on the way down', await y('w.y < 3.6'), await W());
    const c = await W();
    ok('  the camera is ' + (third ? 'behind the climber' : 'in the eyes'), third ? c.back > 1 : c.back < 0.05 && Math.abs(c.eye - 1.6) < 0.1, c);
    ok('  and back on the lower deck', await y('!w.ride && Math.abs(w.y) < 0.05'), await W());
    await push(0);
  }
  await fromBehind(false);
  // the same way without waiting for the pictures: times ways up and down, then where the player is
  const fast = (id, end, times = 1) => p.evaluate(([l, e, n]) => {
    const O = window.__USE_APP.outbreak, d = O.director;
    for (let i = 0, from = e; i < n; i++, from = from === 'foot' ? 'top' : 'foot') { O.stage.climb(l, from); for (let k = 0; d.walker.ride && k < 3000; k++) { Object.assign(d.input, { forward: from === 'foot' ? 1 : -1, right: 0, run: false }); d.update(1 / 60); } }
    d.input.forward = 0;
    return { y: d.walker.y, ride: d.walker.ride };
  }, [id, end, times]);
  await p.waitForTimeout(500);
  const memory = (await W()).memory, many = await fast('l-hatch', 'foot', 40);
  await p.waitForTimeout(500);
  ok('forty climbs leave nothing in the memory of the pictures', many.ride === null && many.y === 0 && (await W()).memory === memory, [many, memory, (await W()).memory]);
  await put([3.66, 14, 12.4], 1.57);
  ok('the ladder of the crane', (await S()).target?.id === 'l-crane', await S());
  ok('up to its landing', Math.abs((await fast('l-crane', 'foot')).y - 20.08) < 0.05, await W());
  await put([3.25, 20.08, 13.9], 2.23);
  await use();
  ok('the notebook of the crane operator', await shown('note') && await holds('s.notes.includes("watch")'), await S());
  await fits('watch');
  await tap('[data-act="ok"]');
  }
  async function second() {
  // the cabinet, held
  await holds('s.goal === "toControl"');
  await p.evaluate(() => { const O = window.__USE_APP.outbreak; Object.assign(O.game.state.flags, { 'met:saar': true, dark: true, fireOpen: true }); O.game.state.items.push('card', 'part'); });
  await t.until(() => window.__USE_APP.outbreak.game.setPower(['light', 'cams']), 3000);
  await p.waitForTimeout(600);
  await put([20.7, 7, -11.6], 0, 'quarters');
  ok('the cabinet waits for the module', (await S()).target?.id === 's-cabinet', await S());
  const button = (type) => p.evaluate((n) => document.querySelector('.addon-root [data-act="use"]').dispatchEvent(new PointerEvent(n, { pointerId: 7, bubbles: true })), type);
  if (phone) await button('pointerdown'); else await p.keyboard.down('e');
  await holds('O.game.progress > 0.3');
  await fits('work');
  ok('holding the button repairs the line', await holds('s.flags.line && !s.items.includes("part")', 40000), [await S(), await p.evaluate(() => window.__USE_APP.outbreak.game.progress)]);
  if (phone) await button('pointerup'); else await p.keyboard.up('e');

  // caught, then leaving and going on
  await p.evaluate(() => { const O = window.__USE_APP.outbreak, s = O.game.state; Object.assign(s.threat, { mode: 'chase', x: 20.7, z: -9.6 }); O.put([20.7, 7, -11.2], 3.14); });
  await p.waitForTimeout(500);
  await t.shot('chase');
  ok('being caught costs time, not the game', await shown('caught') && (await S()).contacts === 1, await S());
  await fits('caught');
  await tap('[data-act="ok"]');
  ok('waking up in the lobby', await holds('s.place === "lobby"') && await t.until(() => !document.querySelector('.ob-dark.on'), 5000), await S());
  if (phone) await tap('[data-act="pause"]'); else await p.keyboard.press('Escape');
  ok('the pause', await shown('pause'), await S());
  await fits('pause');
  const v0 = await p.evaluate(() => window.__USE_APP.outbreak.sound.voices);
  ok('voices and sound can be switched off', await tap('[data-act="voices"]') && await p.evaluate((v) => window.__USE_APP.outbreak.sound.voices === !v, v0) && await tap('[data-act="voices"]') && await tap('[data-act="sound"]') && await p.evaluate(() => !window.__USE_APP.outbreak.sound.on && document.querySelector('.addon-root [data-act="voices"]').disabled) && await tap('[data-act="sound"]'));
  await p.evaluate(() => { window.__snd = window.__USE_APP.outbreak.sound; });
  await tap('[data-act="exit"]');
  ok('back in the simulator', await t.ready('onshore') && await p.evaluate(() => !document.querySelector('.addon-root') && !window.__USE_APP.outbreak));
  ok('and the sound of the game has ended', await p.evaluate(() => window.__snd.now.state === 'none'));
  ok('the game can be continued', await enter() && await tap('[data-act="continue"]') && await holds('s.flags.line && s.items.includes("card")'), await p.evaluate(() => localStorage.getItem('use.dlc.outbreak')));

  // the end
  await put([10.4, 7, -3.4], 1.4, 'deck');
  await p.waitForTimeout(600);
  await use();
  ok('the electrician at the door', await options('decide', 'in', 'go') && await holds('s.flags.decided'), await S());
  await put([11.0, 7.03, -9.6], -1.57);
  await p.waitForTimeout(300);
  await use();
  ok('the call to the shore', await options('tell', 'n22', 'end') && await shown('end'), await S());
  await fits('end');
  ok('played once more it begins at the jetty, and one sees it', await tap('[data-act="new"]') && await holds('s.place === "jetty" && s.t < 20 && !s.over') && await clear(), await S());
  await leave();
  ok('the simulator again', await t.ready('onshore'), t.errors);
  }
})().catch((e) => { console.error(e); process.exit(1); });
