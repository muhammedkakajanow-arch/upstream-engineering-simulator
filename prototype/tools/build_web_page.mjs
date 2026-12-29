// Turns dist/ into a folder that can be published as a hosted web page (a claude.ai artifact):
//   npm run build && node tools/build_web_page.mjs <out-dir>
// The host puts the page into its own <html>, so page.html holds only the content of head and body.
// The host serves binary files such as .glb only inside the owner's organisation. The page therefore
// carries them as Base64 text (<name>.txt), and a few lines in front of the application decode them
// while they arrive, so that progress and the stall watchdog keep working. The application itself
// and the Android app are unchanged and do not use this.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const out = process.argv[2];
if (!out) throw new Error('usage: node tools/build_web_page.mjs <out-dir>');
const dist = new URL('../dist/', import.meta.url).pathname;
if (existsSync(out) && !existsSync(join(out, 'page.html')) && readdirSync(out).length) throw new Error(out + ' holds other files');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const dir of ['assets', 'assets3d']) cpSync(join(dist, dir), join(out, dir), { recursive: true });

const BINARY = /\.(glb|bin|hdr|ktx2|wasm)$/;
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
for (const f of files(out)) if (BINARY.test(f)) { writeFileSync(f + '.txt', readFileSync(f).toString('base64')); rmSync(f); }

function decodeBinaries() { // runs in the page
  const real = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url || String(input);
    if (!/^(?!blob:|data:).*\.(glb|bin|hdr|ktx2|wasm)$/.test(url)) return real(input, init);
    const signal = (init && init.signal) || (input && input.signal) || undefined;
    const res = await real(url + '.txt', { signal });
    if (!res.ok || !res.body) return res;
    const latin = new TextDecoder('latin1');
    let rest = '';
    const bytes = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
    const body = res.body.pipeThrough(new TransformStream({
      transform(chunk, c) { const s = rest + latin.decode(chunk), n = s.length - (s.length % 4); rest = s.slice(n); if (n) c.enqueue(bytes(s.slice(0, n))); },
      flush(c) { if (rest) c.enqueue(bytes(rest)); },
    }));
    return new Response(body, { status: 200, headers: { 'Content-Type': 'application/octet-stream' } });
  };
}

const html = readFileSync(join(dist, 'index.html'), 'utf8');
const pick = (re) => { const m = re.exec(html); if (!m) throw new Error('not found in index.html: ' + re); return m[1]; };
const head = pick(/<head>([\s\S]*?)<\/head>/), body = pick(/<body[^>]*>([\s\S]*?)<\/body>/);
const style = /<style>[\s\S]*?<\/style>/.exec(head)[0];
const js = pick(/<script type="module"[^>]*src="([^"]+)"/), css = pick(/<link rel="stylesheet"[^>]*href="([^"]+)"/);
writeFileSync(join(out, 'page.html'), `<title>Upstream Engineering Simulator</title>
<meta name="claude:search" content="Interactive 3D simulator of a land drilling rig: walk or fly around the site, operate the mud pump, shale shaker, drawworks and top drive, tanks, blowout preventers and the driller's console, tours, game and self-check, and the ground below the rig: rock layers, folds, fault, oil trap, drill bit in the rock, cores. English and Russian. 3D-тренажёр буровой площадки на русском и английском. Training illustration, Class C.">
<meta name="claude:viewport-fit-sides" content="cover">
${style}
<link rel="stylesheet" href="${css}">
<script>document.body && (document.body.dataset.step = 'home'); (${decodeBinaries})();</script>
${body.trim()}
<script type="module" src="${js}"></script>
`);
const list = files(out).map((f) => relative(out, f));
console.log(`${list.length} files in ${out}`);
