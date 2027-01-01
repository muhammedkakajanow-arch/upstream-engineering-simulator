// Photographs one built edition in the real game, from fixed places, and counts what is drawn there.
//   USE_DIST=dist-outbreak-realism WAY=investigation node dlc/outbreak/realism/tools/shots.cjs <out folder>
//   QUALITY=medium|minimal, ONLY=a,b (some views), PHONE=1
// The game is not changed: three.js announces its renderer to window.__THREE_DEVTOOLS__, and the game's own
// ?debug handle puts the player where a picture is taken. The same way as check_game.cjs.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { WAYS, VIEWS, room } = require('./views.cjs');

const root = path.join(__dirname, '..', '..', '..', '..', process.env.USE_DIST || 'dist-outbreak');
const way = process.env.WAY || 'investigation', quality = process.env.QUALITY || 'medium', only = process.env.ONLY;
const out = path.resolve(process.argv[2] || 'shots');
// PHONE=1: as an upright phone with a sharp screen shows it, so that the resolution the game draws at is seen too
const PHONE = process.env.PHONE === '1';
const W = PHONE ? 393 : 1280, H = PHONE ? 852 : 720, SCALE = PHONE ? 2.75 : 1;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const serve = () => new Promise((res) => {
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, u === '/' ? 'index.html' : u);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'content-length': fs.statSync(f).size });
    fs.createReadStream(f).pipe(r);
  });
  srv.listen(0, () => res({ url: `http://localhost:${srv.address().port}/`, stop: () => { srv.close(); srv.closeAllConnections(); } }));
});

/** Results of the chapters before, so that every chapter is open: the same as check_game.cjs uses. */
const STORE = { sound: false, behind: true, best: { electrician: 'in', count: '23', trace: true }, below: { save: null, best: { is: { stays: 'demir' }, hands: ['has:tag', 'count:23', 'rand:in', 'safe:tarr', 'safe:santos', 'calm:demir', 'line:radio', 'line:heli'] } } };

function hooks([store, quality]) {
  localStorage.setItem('use.lang', 'en');
  localStorage.setItem('use.quality', quality);
  localStorage.setItem('use.dlc.outbreak', JSON.stringify(store));
  const cap = (window.__cap = { view: null, frames: 0, drawn: null });
  window.__THREE_DEVTOOLS__ = new EventTarget();
  window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => {
    const r = e.detail;
    if (!r || typeof r.render !== 'function' || r.__cap) return;
    r.__cap = true;
    const render = r.render.bind(r);
    r.render = (scene, camera) => {
      const game = scene.isScene && camera.isPerspectiveCamera && scene.getObjectByName('outbreak');
      const v = game && cap.view;
      if (v) {
        const [ax, , az] = game.position.toArray();
        camera.position.set(v.pos[0] + ax, v.pos[1], v.pos[2] + az);
        camera.lookAt(v.at[0] + ax, v.at[1], v.at[2] + az);
        if (camera.fov !== v.fov) { camera.fov = v.fov; camera.updateProjectionMatrix(); }
        camera.updateMatrixWorld();
        scene.traverse((o) => {
          if ((o.name === 'person_player' && !v.player) || (o.name === 'outbreak_people' && v.empty)) o.visible = false;
          else if (o.name === 'person_player') o.visible = true;
          else if (o.name === 'outbreak_people') o.visible = true;
          if (v.all && /^deck_/.test(o.name)) o.visible = true;
        });
      }
      const result = render(scene, camera);
      if (game) { cap.drawn = { calls: r.info.render.calls, triangles: r.info.render.triangles, textures: r.info.memory.textures, geometries: r.info.memory.geometries, programs: (r.info.programs || []).length }; cap.frames += 1; }
      return result;
    };
  });
}

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const srv = await serve();
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE })).newPage();
  const errors = [], started = Date.now(), seconds = () => Math.round((Date.now() - started) / 1000);
  page.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 500)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 1500)); });
  await page.addInitScript(hooks, [STORE, quality]);
  await page.goto(srv.url + `?quality=${quality}&debug&cinema=1${process.env.EXTRA || ""}`, { timeout: 600000 });
  // without a graphics card the first pictures of the game take minutes (its shaders are built by the processor)
  const until = (f, arg, ms = 2400000) => page.waitForFunction(f, arg, { timeout: ms, polling: 250 });
  const watch = setInterval(() => console.log('working', seconds(), 's', errors.length, 'errors'), 120000);
  await until(() => window.__USE_APP && window.__USE_APP.scene.isReady() && window.__USE_DIAG.assets === 'ready' && document.querySelector('[data-addon="outbreak"]'));
  console.log('loaded', seconds(), 's');
  await page.evaluate(() => document.querySelector('[data-addon="outbreak"]').click());
  const button = `.addon-root [data-mode="${way}"] [data-act="new"]`, plain = '.addon-root [data-act="new"]';
  await until((s) => { const b = document.querySelector(s); return b && !b.disabled; }, way === 'investigation' ? plain : button);
  await page.evaluate((s) => document.querySelector(s).click(), (await page.$(button)) ? button : plain);
  await until(() => { const O = window.__USE_APP.outbreak; return O && O.game && O.stage && window.__USE_DIAG.assets === 'ready' && !document.querySelector('.ob-dark.on'); });
  // the story stands still and nothing is marked while the pictures are taken
  await page.evaluate(() => {
    const g = window.__USE_APP.outbreak.game;
    g.step = () => {}; g.target = () => null; g.state.threat.mode = 'away'; g.state.torch.on = false;
    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '.addon-root{visibility:hidden!important}' }));
  });
  console.log('playing', seconds(), 's');
  // one picture of each room of the place, from a corner; where they are is read from the running game
  const rooms = await page.evaluate(() => window.__USE_APP.outbreak.stage.place.rooms.map((m) => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return { id: m.name.replace(/^room_/, ''), min: b.min.toArray(), max: b.max.toArray() }; }));
  const DECK_ROOMS = { control: 7.0, switchroom: 0.0 };
  const inRooms = rooms.filter((r) => way === 'investigation' || way === 'below' || ['corridor', 'mess'].includes(r.id)).map((r) => {
    const floor = r.id in DECK_ROOMS ? DECK_ROOMS[r.id] : way === 'below' ? -4.4 : 7.0, [x0, , z0] = r.min, [x1, , z1] = r.max, w = x1 - x0, d = z1 - z0, long = d >= w, inset = 0.42;
    const at = [(x0 + x1) / 2 + (long ? 0 : w * 0.15), floor + 0.95, (z0 + z1) / 2 + (long ? d * 0.15 : 0)];
    const pos = long ? [x0 + inset + w * 0.04, floor + 1.75, z0 + inset] : [x0 + inset, floor + 1.75, z0 + inset + d * 0.04];
    const view = room('room_' + r.id, 'interiors', [way], pos, at, floor, 74);
    return r.id in DECK_ROOMS ? { ...view, zone: 'deck' } : view;
  });
  let views = [...VIEWS.filter((v) => v.ways.includes(way)), ...inRooms];
  views.unshift({ id: 'worker_close', group: 'people', ways: [way], person: 1, turn: 0.45, fov: 52 }); // first: before the player is put elsewhere
  if (only) views = views.filter((v) => only.split(',').includes(v.id));
  const taken = [], failures = [];
  for (const view of views) {
    try {
      // a chapter may begin with nobody near: then there is no close look to take, which is no fault
      if (view.person && !(await page.evaluate((n) => window.__USE_APP.outbreak.stage.people.cast.filter((p) => p.id !== 'player').length >= n, view.person))) { console.log('nobody near', way); continue; }
      await page.evaluate(([view, boat]) => {
        const O = window.__USE_APP.outbreak, s = O.game.state;
        if (view.person) { // a close look at the nearest of those who are on the stage now
          const who = O.stage.people.cast.filter((p) => p.id !== 'player')[view.person - 1];
          const [x, y, z] = who.at, f = [Math.sin(who.yaw), Math.cos(who.yaw)], a = view.turn || 0;
          const d = [f[0] * Math.cos(a) + f[1] * Math.sin(a), f[1] * Math.cos(a) - f[0] * Math.sin(a)];
          view = { ...view, pos: [x + d[0] * 1.9, y + 1.5, z + d[1] * 1.9], at: [x, y + 1.1, z], zone: s.zone, floor: y };
        }
        const inside = view.zone === 'quarters';
        window.__cap.view = view;
        s.zone = view.zone;
        // the player stands where the picture is taken (so that the game draws that room), outside on the deck
        const at = view.floor !== undefined ? [view.pos[0], view.floor, view.pos[2]] : [Math.min(13, Math.max(5, view.pos[0])), view.pos[1] > 6 ? 7.03 : view.pos[1] < -10 ? -17.6 : 0.03, Math.min(12, Math.max(-12, view.pos[2]))];
        O.put(view.player || at, view.yaw || 0);
        if (!inside) O.stage.boat(boat);
      }, [view, WAYS[way].boat]);
      const from = await page.evaluate(() => window.__cap.frames);
      await until((n) => window.__cap.frames >= n, from + 5, 900000);
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(out, `${way}__${view.id}.png`), timeout: 900000 });
      taken.push({ id: view.id, group: view.group, ...(await page.evaluate(() => window.__cap.drawn)) });
      console.log('shot', view.id, JSON.stringify(taken[taken.length - 1]), seconds(), 's');
    } catch (e) {
      failures.push({ view: view.id, error: String(e.message || e).slice(0, 300) });
      console.log('FAILED', view.id, String(e.message || e).slice(0, 200));
    }
  }
  clearInterval(watch);
  const diag = await page.evaluate(() => ({ realism: window.__USE_DIAG.realism || null, gl: window.__USE_DIAG.glRenderer }));
  fs.writeFileSync(path.join(out, `${way}.json`), JSON.stringify({ way, quality, ...diag, views: taken, failures, errors, seconds: seconds() }, null, 1));
  console.log(way, taken.length, 'views', failures.length, 'failed', errors.length, 'errors', JSON.stringify(diag.realism));
  for (const e of errors) console.log('  error:', e.slice(0, 300));
  await browser.close();
  srv.stop();
  if (failures.length || !taken.length) process.exitCode = 1;
}
main().catch((e) => { console.error(e); process.exit(1); });
