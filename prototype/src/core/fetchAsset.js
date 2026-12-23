// Downloads one file with a stall watchdog and retries (ROADMAP 1e.1). A download that stops
// delivering bytes is aborted and started again, so no promise here can stay open for ever.
export const FETCH = { stallMs: 12000, tries: 3, waitMs: [400, 1500] };

export class AssetError extends Error {
  constructor(url, reason, cause) { super(url.split('/').pop() + ': ' + reason); this.name = 'AssetError'; this.url = url; this.reason = reason; this.cause = cause; }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function once(url, { stallMs, fetchImpl, onBytes, cache }) {
  const ctl = new AbortController();
  let timer = 0;
  let stalled;
  const stall = new Promise((_, reject) => { stalled = reject; });
  const arm = () => { clearTimeout(timer); timer = setTimeout(() => { stalled(new AssetError(url, 'no data for ' + Math.round(stallMs / 1000) + ' s')); ctl.abort(); }, stallMs); };
  const race = (p) => { p.catch(() => {}); return Promise.race([p, stall]); };
  stall.catch(() => {});
  try {
    arm();
    const r = await race(fetchImpl(url, { signal: ctl.signal, cache }));
    if (!r.ok) throw new AssetError(url, 'HTTP ' + r.status);
    if (!r.body || !r.body.getReader) return await race(r.arrayBuffer());
    const reader = r.body.getReader();
    const parts = [];
    let size = 0;
    for (;;) {
      arm();
      const { done, value } = await race(reader.read());
      if (done) break;
      parts.push(value);
      size += value.byteLength;
      onBytes(size);
    }
    const all = new Uint8Array(size);
    let at = 0;
    for (const p of parts) { all.set(p, at); at += p.byteLength; }
    return all.buffer;
  } finally { clearTimeout(timer); }
}

/** At most `n` jobs at a time. Without it, files queue inside the browser and look like stalled downloads on a slow line. */
export function limiter(n) {
  let busy = 0;
  const queue = [];
  const next = () => { if (busy < n && queue.length) { busy += 1; queue.shift()(); } };
  return (job) => new Promise((resolve, reject) => {
    queue.push(() => job().then(resolve, reject).finally(() => { busy -= 1; next(); }));
    next();
  });
}

/** Returns the bytes of the file. onBytes(received) reports progress, onRetry(attempt, error) a new try. */
export async function fetchAsset(url, { stallMs = FETCH.stallMs, tries = FETCH.tries, waitMs = FETCH.waitMs, onBytes = () => {}, onRetry = () => {}, fetchImpl = (...a) => fetch(...a) } = {}) {
  let last = null;
  for (let n = 1; n <= tries; n++) {
    if (n > 1) { onRetry(n, last); onBytes(0); await sleep(waitMs[Math.min(n - 2, waitMs.length - 1)]); }
    try { return await once(url, { stallMs, fetchImpl, onBytes, cache: n > 1 ? 'reload' : 'default' }); } catch (e) { last = e instanceof AssetError ? e : new AssetError(url, 'download failed', e); }
  }
  throw last;
}
