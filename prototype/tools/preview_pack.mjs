// Makes a browser preview of the web build for a host that serves only common web file types (ROADMAP 1l).
// usage: node tools/preview_pack.mjs [dist] [out]   (defaults: dist, dist-preview)
//
// Such a host answers 415 for .glb, .bin, .ktx2 and .hdr. This copies the build and stores each of those files as
// base64 text beside its name (model.glb -> model.glb.txt). A short script in the copied index.html gives fetch()
// the original bytes back when the page asks for model.glb, so the application itself is not changed.
// The normal web build and the Android build do not use this.
import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const PACKED = ['glb', 'bin', 'ktx2', 'hdr'];

/** The script put first in <head>: it must run before the application's own module. */
export const SHIM = `<script>(() => {
  const EXT = /\\.(${PACKED.join('|')})$/i, get = window.fetch.bind(window);
  const bytes = (b64) => {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64);
    const s = atob(b64), out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  };
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? String(input) : input.url, location.href);
    if (url.origin !== location.origin || !EXT.test(url.pathname)) return get(input, init);
    const packed = new URL(url.pathname + '.txt' + url.search, url);
    const r = await get(packed, init && init.signal ? { signal: init.signal } : undefined);
    if (!r.ok) return r;
    const b = bytes((await r.text()).trim());
    return new Response(b, { status: 200, headers: { 'content-type': 'application/octet-stream', 'content-length': String(b.length) } });
  };
})();</script>`;

function walk(dir, fn) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, fn); else fn(p);
  }
}

export function pack(src = 'dist', out = 'dist-preview') {
  rmSync(out, { recursive: true, force: true });
  cpSync(src, out, { recursive: true });
  let n = 0;
  walk(out, (p) => {
    const ext = p.split('.').pop().toLowerCase();
    if (!PACKED.includes(ext)) return;
    writeFileSync(p + '.txt', readFileSync(p).toString('base64'));
    rmSync(p);
    n++;
  });
  const html = join(out, 'index.html'), page = readFileSync(html, 'utf8');
  if (!/<head[^>]*>/i.test(page)) throw new Error('index.html has no <head>');
  const search = '<meta name="claude:search" content="A browser preview of the Upstream Engineering Simulator, a 3D training simulator of an onshore oilfield: a land drilling rig, producing wells with a beam pump, an electric submersible pump and a jet pump, and a well service site. One walks, drives a field pickup and works a crane, slickline, coiled tubing and a workover rig from the operator seat.">';
  writeFileSync(html, page.replace(/<head[^>]*>/i, (h) => h + '\n' + SHIM).replace(/<\/title>/i, (t) => t + '\n' + search));
  return n;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const n = pack(process.argv[2], process.argv[3]);
  console.log(`packed ${n} files`);
}
