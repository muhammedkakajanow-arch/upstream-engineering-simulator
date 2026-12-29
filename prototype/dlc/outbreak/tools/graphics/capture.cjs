// Stage B of the graphics pipeline: runs the real edition «Simulator + OUTBREAK» in a headless browser, takes the
// reference pictures with the game's own renderer and writes out the scene three.js has assembled.
//   npm run build:outbreak && node dlc/outbreak/tools/graphics/capture.cjs <out folder>
//   WAYS=below ONLY=room_pumps   a part of it, for work on the tool
// Nothing of the game is changed: three.js announces its scene and renderer to window.__THREE_DEVTOOLS__, and the
// game's own ?debug handle puts the player where a picture is taken. No outside service is used.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { chromium } = require('playwright');
const { WAYS, VIEWS } = require('./views.cjs');
const inPage = require('./serialize.cjs');

const root = path.join(__dirname, '..', '..', '..', '..', process.env.USE_DIST || 'dist-outbreak');
const out = path.resolve(process.argv[2] || 'outbreak-capture');
const W = 1280, H = 960;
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
const STORE = { sound: false, best: { electrician: 'in', count: '23', trace: true }, below: { save: null, best: { is: { stays: 'demir' }, hands: ['has:tag', 'count:23', 'rand:in', 'safe:tarr', 'safe:santos', 'calm:demir', 'line:radio', 'line:heli'] } } };

function hooks(store) {
  localStorage.setItem('use.lang', 'en');
  localStorage.setItem('use.quality', 'medium');
  localStorage.setItem('use.dlc.outbreak', JSON.stringify(store));
  const cap = (window.__cap = { view: null, scene: null, camera: null, renderer: null, frames: 0 });
  window.__THREE_DEVTOOLS__ = new EventTarget();
  window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => {
    const r = e.detail;
    if (!r || typeof r.render !== 'function' || r.__cap) return;
    r.__cap = true;
    const render = r.render.bind(r);
    r.render = (scene, camera) => {
      // while the scene is written out nothing is drawn: a drawn picture takes seconds without a graphics card
      if (cap.pause) return undefined;
      const game = scene.isScene && camera.isPerspectiveCamera && scene.getObjectByName('outbreak');
      if (game) {
        const v = cap.view;
        if (v) {
          const [ax, , az] = game.position.toArray();
          camera.position.set(v.pos[0] + ax, v.pos[1], v.pos[2] + az);
          camera.lookAt(v.at[0] + ax, v.at[1], v.at[2] + az);
          if (camera.fov !== v.fov) { camera.fov = v.fov; camera.updateProjectionMatrix(); }
          camera.updateMatrixWorld();
          scene.traverse((o) => {
            // the own body is always away; in the pictures of rooms nobody stands in front of the lens
            if (o.name === 'person_player' || (o.name === 'outbreak_people' && v.empty)) o.visible = false;
            else if (o.name === 'outbreak_people') o.visible = true;
            if (v.all && /^deck_/.test(o.name)) o.visible = true;
          });
        }
        Object.assign(cap, { scene, camera, renderer: r, frames: cap.frames + 1 });
      }
      return render(scene, camera);
    };
  });
}

async function main() {
  fs.mkdirSync(out, { recursive: true });
  for (const d of ['geo', 'tex', 'ORIGINAL']) fs.mkdirSync(path.join(out, d), { recursive: true });
  const srv = await serve();
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const layout = JSON.parse(fs.readFileSync(path.join(root, 'assets3d/offshore/platform_layout.json')));
  const failures = [], only = process.env.ONLY, ways = (process.env.WAYS || Object.keys(WAYS).join()).split(',');
  const takeWay = async (way) => {
    const started = Date.now(), errors = [];
    const context = await browser.newContext({ viewport: { width: W, height: H } });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 500)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 300)); });
    await page.exposeFunction('__save', (kind, name, base64) => fs.writeFileSync(path.join(out, kind, path.basename(name)), Buffer.from(base64, 'base64')));
    await page.addInitScript(hooks, STORE);
    await page.goto(srv.url + '?quality=medium&debug', { timeout: 600000 });
    // without a graphics card the first pictures of the game take minutes (its shaders are built by the processor)
    const until = (f, arg, ms = 1500000) => page.waitForFunction(f, arg, { timeout: ms, polling: 250 });
    const where = () => page.evaluate(() => ({ app: Boolean(window.__USE_APP), ready: Boolean(window.__USE_APP && window.__USE_APP.scene.isReady()), assets: window.__USE_DIAG && window.__USE_DIAG.assets, button: Boolean(document.querySelector('[data-addon="outbreak"]')), frames: window.__cap.frames }));
    const watch = setInterval(() => where().then((w) => console.log(way, 'loading', Math.round((Date.now() - started) / 1000), 's', JSON.stringify(w), errors.slice(-2).join(' | ').slice(0, 300))).catch(() => {}), 60000);
    try {
      await until(() => window.__USE_APP && window.__USE_APP.scene.isReady() && window.__USE_DIAG.assets === 'ready' && document.querySelector('[data-addon="outbreak"]'));
    } finally { clearInterval(watch); }
    console.log(way, 'loaded', Math.round((Date.now() - started) / 1000), 's');
    await page.evaluate(() => document.querySelector('[data-addon="outbreak"]').click());
    const button = `.addon-root [data-mode="${way}"] [data-act="new"]`, plain = '.addon-root [data-act="new"]';
    await until((s) => { const b = document.querySelector(s); return b && !b.disabled; }, way === 'investigation' ? plain : button);
    await page.evaluate((s) => document.querySelector(s).click(), (await page.$(button)) ? button : plain);
    await until(() => { const O = window.__USE_APP.outbreak; return O && O.game && O.stage && window.__USE_DIAG.assets === 'ready' && !document.querySelector('.ob-dark.on'); });
    // the story stands still and nothing is marked while the pictures are taken
    await page.evaluate(() => {
      const O = window.__USE_APP.outbreak, g = O.game;
      g.step = () => {}; g.target = () => null; g.state.threat.mode = 'away'; g.state.torch.on = false;
      document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '.addon-root{visibility:hidden!important}' }));
    });
    await page.waitForTimeout(1500);
    const rooms = await page.evaluate(() => {
      const P = window.__USE_APP.outbreak.stage.place;
      return P.rooms.map((m) => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return { id: m.name.replace(/^room_/, ''), min: b.min.toArray(), max: b.max.toArray() }; });
    });
    // what a chapter shows of the rooms: every room of its own place, the third and Survival only what differs
    const roomViews = [];
    const DECK_ROOMS = { control: 7.0, switchroom: 0.0 };
    for (const r of rooms) {
      const deck = r.id in DECK_ROOMS, floor = deck ? DECK_ROOMS[r.id] : way === 'below' ? -4.4 : 7.0;
      const [x0, , z0] = r.min, [x1, , z1] = r.max, w = x1 - x0, d = z1 - z0, eye = floor + 1.75;
      const inset = 0.42, long = d >= w;
      const a = long ? [x0 + inset + w * 0.04, eye, z0 + inset] : [x0 + inset, eye, z0 + inset + d * 0.04];
      const b = long ? [x1 - inset - w * 0.04, eye, z1 - inset] : [x1 - inset, eye, z1 - inset - d * 0.04];
      if (r.id === 'electrical') b[0] = x0 + inset + w * 0.3; // the other corner is filled by a cabinet
      const zone = deck ? 'deck' : 'quarters';
      const chapter = way === 'signal' || way === 'survival';
      if (!chapter || ['corridor', 'control', 'mess'].includes(r.id)) roomViews.push({ id: 'room_' + r.id, group: chapter ? 'chapters' : 'interiors', pos: a, at: [(x0 + x1) / 2 + (long ? 0 : w * 0.15), floor + 0.95, (z0 + z1) / 2 + (long ? d * 0.15 : 0)], fov: 74, zone, floor, empty: true });
      if (!chapter) roomViews.push({ id: 'room_' + r.id + '_detail', group: 'interiors', pos: b, at: [(x0 + x1) / 2 - w * 0.2, floor + 0.8, (z0 + z1) / 2 - d * 0.12], fov: 58, zone, floor, empty: true });
    }
    let views = [...VIEWS.filter((v) => v.ways.includes(way)), ...roomViews];
    if (only) views = views.filter((v) => only.split(',').includes(v.id));
    const taken = [];
    for (const view of views) {
      const name = `${way}__${view.id}`;
      try {
        await page.evaluate(([view, boat]) => {
          const O = window.__USE_APP.outbreak, s = O.game.state, inside = view.zone === 'quarters';
          window.__cap.view = view;
          s.zone = view.zone;
          // the player stands where the picture is taken (so that the game draws that room), outside on the deck
          const at = inside ? [view.pos[0], view.floor, view.pos[2]] : view.floor !== undefined ? [view.pos[0], view.floor, view.pos[2]] : [Math.min(13, Math.max(5, view.pos[0])), view.pos[1] > 6 ? 7.03 : view.pos[1] < -10 ? -17.6 : 0.03, Math.min(12, Math.max(-12, view.pos[2]))];
          O.put(at, 0);
          if (!inside) O.stage.boat(boat);
        }, [view, WAYS[way].boat]);
        const from = await page.evaluate(() => window.__cap.frames);
        await until((n) => window.__cap.frames >= n, from + 6, 600000);
        await page.waitForTimeout(600);
        const file = `ORIGINAL/${name}.png`;
        await page.screenshot({ path: path.join(out, file), timeout: 600000 });
        const shot = await page.evaluate(inPage.viewState);
        taken.push({ ...view, name, file, ...shot });
        console.log('shot', name, shot.visible.length, 'meshes', Math.round((Date.now() - started) / 1000) + ' s');
      } catch (e) {
        failures.push({ way, view: view.id, error: String(e.message || e).slice(0, 300) });
        console.log('FAILED', name, String(e.message || e).slice(0, 200));
      }
    }
    await page.evaluate(() => { window.__cap.view = null; window.__cap.pause = true; });
    const scene = await page.evaluate(inPage.scene);
    fs.writeFileSync(path.join(out, way + '.json'), JSON.stringify({ way, ...WAYS[way], rooms, layout, views: taken, errors, size: [W, H], seconds: Math.round((Date.now() - started) / 1000), ...scene }));
    console.log(way, taken.length, 'views,', scene.objects.length, 'objects,', Object.keys(scene.textures).length, 'textures,', errors.length, 'page errors');
    for (const e of errors) console.log('  page error:', e);
    await context.close();
  };
  for (const way of ways) {
    try { await takeWay(way); } catch (e) {
      failures.push({ way, view: '(all)', error: String(e.message || e).slice(0, 500) });
      console.log('FAILED', way, String(e.stack || e).slice(0, 800));
      for (const c of browser.contexts()) await c.close().catch(() => {});
    }
  }
  await browser.close();
  srv.stop();
  fs.writeFileSync(path.join(out, `capture_failures_${ways.join('_')}.json`), JSON.stringify(failures, null, 2));
  if (failures.length) process.exitCode = 1;
}
main().catch((e) => { console.error(e); process.exit(1); });
