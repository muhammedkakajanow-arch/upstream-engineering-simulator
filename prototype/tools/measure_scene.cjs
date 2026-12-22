// Render-statistics probe used for docs/BENCHMARK-0.5.md (ROADMAP Stage 1b).
//
// Not part of the app or CI. Needs Playwright with Chromium available to Node
// (not a project dependency). Serve a production build first, e.g.
//     npm run build && npx vite preview --port 4173
// then
//     node tools/measure_scene.cjs http://localhost:4173/ <outDir> <label> [--shots [view,view,...]]
//
// For each viewport it opens Free Play with ?quality=medium, starts the pump, waits 8 s
// and records window.__USE_DIAG.perf (main-pass draw calls / triangles, plus shadowCalls /
// shadowTriangles for the shadow-map pass, counted separately since 1b.1b) and
// window.__USE_DIAG.details. --shots also saves close-up screenshots (?quality=high,
// UI hidden) from fixed cameras. In a container without a GPU this is SOFTWARE WebGL:
// call/triangle counts are valid, frame rates are NOT representative of any device.
const { chromium } = require('playwright');
const fs = require('fs');

const [, , base, out = 'measure-out', label = 'run', flag, only] = process.argv;
if (!base) {
  console.error('usage: node tools/measure_scene.cjs <baseUrl> [outDir] [label] [--shots]');
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });

// ?cam=px,py,pz,tx,ty,tz (three.js coordinates, metres)
const VIEWS = {
  pumps: '-4,6,30,-8,1.2,19',
  suction: '-0.5,2.6,19.0,-12,0.7,18',
  standpipe: '-11,10,-9,-4,6,-3',
  groundrun: '-11.5,2.6,8.5,-6.8,0.5,3',
  hopper: '-31.5,3.2,9.5,-26.5,1.2,14',
  // 1b.1b power and lighting
  power: '-12,5.5,-10,-22.5,0.8,2',
  riser: '-14,5,4,-6.5,3,-1.5',
  tankcables: '-12,5,3,-12,1.5,12.5',
  fuelwater: '-18,6,30,-27,1,19',
  mast: '24,16,20,0,24,0',
  cellar: '-2.5,2.2,7,0,4.5,0',
  poles: '-5,4,34,-12.5,8,27',
  // 1b.1c access completion
  tankstair: '17,6,22,9,1.6,14',
  walkway: '-8,9,21,-9,2.6,14',
  tankladder: '-34,5,20,-26,2.4,14.5',
  pumpwalk: '-4.5,4,28,-9.5,0.8,22',
  mastladder: '-12,13,-8,-2.5,12,-0.5',
  floorgates: '14,11,-10,6,7.3,-3',
  // 1b.1d clutter
  yard: '-2,9,-31,-11,0.8,-18.5',
  laydown: '25,7,33,17,0.6,22.5',
  floorclutter: '13,15,13,1,7.2,1',
  // 1b.2 weathering and markings
  wxtanks: '-6,3.5,26,-9,1.6,15.5',
  wxpumps: '-9,3,30,-13,1.3,22.5',
  wxfloor: '8,14,9,0,7,0',
  wxgen: '-15,3.5,2,-23,1.8,-1',
  wxsign: '-2,2.6,29.5,-0.6,1.3,24',
};
const ready = () => window.__USE_DIAG && window.__USE_DIAG.assets && window.__USE_DIAG.assets !== 'loading' && window.__USE_DIAG.sky;

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const result = { browser: await browser.version() };
  for (const [vp, size] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 412, height: 915 }]]) {
    const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(base + '?quality=medium', { waitUntil: 'load' });
    await page.waitForFunction(ready, null, { timeout: 180000 });
    await page.click('#freeModeBtn');
    await page.click('#startPumpBtn');
    await page.waitForTimeout(8000);
    const d = await page.evaluate(() => JSON.parse(JSON.stringify(window.__USE_DIAG)));
    result[vp] = { glRenderer: d.glRenderer, perf: d.perf, assets: d.assets, sky: d.sky, details: d.details, propsError: d.propsError || null, errors };
    await page.screenshot({ path: `${out}/${label}-${vp}.jpg`, quality: 80 });
    await page.close();
  }
  if (flag === '--shots') {
    const pick = only ? only.split(',') : Object.keys(VIEWS);
    for (const [name, cam] of Object.entries(VIEWS).filter(([n]) => pick.includes(n))) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      await page.goto(base + '?quality=high&cam=' + cam, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__USE_DIAG && window.__USE_DIAG.assets === 'ready' && window.__USE_DIAG.sky === 'ready', null, { timeout: 180000 });
      await page.evaluate(() => {
        document.getElementById('overlay').hidden = true;
        document.getElementById('panel').hidden = true;
        for (const e of document.querySelectorAll('.banner,.perf-hud')) e.style.display = 'none';
      });
      await page.waitForTimeout(6000);
      await page.screenshot({ path: `${out}/${label}-close-${name}.jpg`, quality: 82 });
      result['close-' + name] = await page.evaluate(() => window.__USE_DIAG.perf);
      await page.close();
    }
  }
  await browser.close();
  console.log(JSON.stringify(result, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
