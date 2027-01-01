import { describe, it, expect, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fetchAsset, AssetError, limiter } from '../src/core/fetchAsset.js';
import { createLoadTracker, STEP_BYTES } from '../src/core/loadTracker.js';
import { planOf, ON_DEMAND, INSPECT_FILES } from '../src/core/loadPlan.js';
import { assetSizes } from '../tools/asset_sizes.mjs';
import SIZES from '../src/core/assetSizes.json';

const chunks = (...parts) => ({ ok: true, status: 200, body: { getReader() { let i = 0; return { read: () => (i < parts.length ? parts[i] === 'stall' ? new Promise(() => {}) : Promise.resolve({ done: false, value: new Uint8Array(parts[i++]) }) : Promise.resolve({ done: true })) }; } } });
const quick = { waitMs: [0, 0], stallMs: 30 };

describe('fetchAsset', () => {
  it('joins the pieces and reports progress', async () => {
    const seen = [];
    const buf = await fetchAsset('a/b.glb', { ...quick, fetchImpl: async () => chunks([1, 2], [3]), onBytes: (n) => seen.push(n) });
    expect([...new Uint8Array(buf)]).toEqual([1, 2, 3]);
    expect(seen).toEqual([2, 3]);
  });
  it('gives up on a stalled download and tries again', async () => {
    const answers = [chunks([1], 'stall'), new Promise(() => {}), chunks([7, 8])];
    const retries = [];
    const buf = await fetchAsset('b.glb', { ...quick, fetchImpl: () => Promise.resolve(answers.shift()), onRetry: (n, e) => retries.push([n, e.reason]) });
    expect([...new Uint8Array(buf)]).toEqual([7, 8]);
    expect(retries.map((r) => r[0])).toEqual([2, 3]);
    expect(retries[0][1]).toMatch(/no data/);
  });
  it('always ends: a download that never answers is an error, not a wait', async () => {
    await expect(fetchAsset('x/c.hdr', { ...quick, fetchImpl: () => new Promise(() => {}) })).rejects.toThrow(/c\.hdr: no data/);
    const f = vi.fn(async () => ({ ok: false, status: 404 }));
    await expect(fetchAsset('d.jpg', { ...quick, fetchImpl: f })).rejects.toBeInstanceOf(AssetError);
    expect(f).toHaveBeenCalledTimes(3);
    await expect(fetchAsset('e.jpg', { ...quick, fetchImpl: async () => { throw new TypeError('Failed to fetch'); } })).rejects.toThrow(/download failed/);
  });
  it('runs a limited number of downloads at a time, also after failures', async () => {
    let now = 0, most = 0;
    const lane = limiter(2);
    const job = (bad) => async () => { now += 1; most = Math.max(most, now); await new Promise((r) => setTimeout(r, 3)); now -= 1; if (bad) throw new Error('x'); return 1; };
    const r = await Promise.allSettled([job(), job(true), job(), job(true), job()].map(lane));
    expect(r.map((x) => x.status)).toEqual(['fulfilled', 'rejected', 'fulfilled', 'rejected', 'fulfilled']);
    expect(most).toBe(2);
  });
  it('aborts the request it gave up on', async () => {
    const signals = [];
    await expect(fetchAsset('f.glb', { ...quick, tries: 1, fetchImpl: (u, o) => { signals.push(o.signal); return new Promise(() => {}); } })).rejects.toThrow();
    expect(signals[0].aborted).toBe(true);
  });
});

describe('load tracker', () => {
  const make = () => createLoadTracker([{ id: 'a', required: true }, { id: 'b', required: false }], [{ id: 'f1', stage: 'a', bytes: 100 }, { id: 'f2', stage: 'a', bytes: 300 }, { id: 'x', stage: 'b', bytes: 50 }]);
  it('counts bytes that arrived, never more', () => {
    const t = make();
    t.start('f1');
    t.bytes('f1', 50);
    expect(t.snapshot().requiredShare).toBeCloseTo(0.125);
    t.bytes('f1', 5000);
    expect(t.snapshot().requiredShare).toBeCloseTo(0.25);
    t.done('f1');
    t.start('f2');
    expect(t.snapshot()).toMatchObject({ filesDone: 1, files: 3, bytes: 100, totalBytes: 450, complete: false });
    expect(t.snapshot().stages.map((s) => s.state)).toEqual(['running', 'waiting']);
  });
  it('reports failures, retries and the end', async () => {
    const t = make();
    await t.run('f1', async (b) => b(100));
    await expect(t.run('f2', async (b, again) => { again(); throw new Error('gone'); })).rejects.toThrow('gone');
    await t.run('x', async () => 1);
    expect(t.snapshot()).toMatchObject({ complete: true, retries: 1, retrying: null, failed: [{ id: 'f2', stage: 'a', error: 'gone', required: true }] });
    expect(t.snapshot().requiredShare).toBeCloseTo(0.25); // a failed file is not counted as loaded
    await t.run('f2', async () => 1);
    expect(t.snapshot()).toMatchObject({ failed: [], requiredShare: 1, complete: true });
  });
  it('comes to an end when a step has to wait for a file that failed, so that the retry is offered', async () => {
    const t = createLoadTracker([{ id: 'a', required: true }, { id: 'b', required: false }], [{ id: 'f', stage: 'a', bytes: 10 }, { id: 'g', stage: 'b', bytes: 10 }, { id: 'h', stage: 'b', bytes: 10 }, { id: 'build', stage: 'b' }]);
    await t.run('f', async () => 1);
    await expect(t.run('g', async () => { throw new Error('gone'); })).rejects.toThrow('gone');
    expect(t.snapshot().complete).toBe(false); // the other file is still to come
    await t.run('h', async () => 1);
    expect(t.snapshot()).toMatchObject({ complete: true, failed: [{ id: 'g' }] });
    await t.run('g', async () => 1);
    expect(t.snapshot().complete).toBe(false); // now the step can run
    await t.run('build', async () => 1);
    expect(t.snapshot()).toMatchObject({ complete: true, failed: [] });
  });
  it('a part that is not begun without another one does not keep the end waiting (vessel without platform)', async () => {
    const t = createLoadTracker([{ id: 'a', required: false }, { id: 'b', required: false, after: 'a' }], [{ id: 'f', stage: 'a', bytes: 10 }, { id: 'g', stage: 'b', bytes: 10 }, { id: 'build', stage: 'b' }]);
    await expect(t.run('f', async () => { throw new Error('gone'); })).rejects.toThrow('gone');
    expect(t.snapshot()).toMatchObject({ complete: true, failed: [{ id: 'f' }] });
    await t.run('f', async () => 1);
    expect(t.snapshot().complete).toBe(false); // now the second part is still to come
    await t.run('g', async () => 1);
    await t.run('build', async () => 1);
    expect(t.snapshot()).toMatchObject({ complete: true, failed: [] });
  });
  it('gives processing steps a weight and keeps the first time of a milestone', () => {
    const t = createLoadTracker([{ id: 'a', required: true }], [{ id: 'f', stage: 'a', bytes: STEP_BYTES }, { id: 'step', stage: 'a' }]);
    t.done('f');
    expect(t.snapshot().requiredShare).toBeCloseTo(0.5);
    t.mark('m', 5.4);
    t.mark('m', 9);
    expect(t.times.m).toBe(5);
  });
});

describe('loading plan', () => {
  it('covers every runtime asset once, with its real size', () => {
    expect(SIZES).toEqual(assetSizes()); // node tools/asset_sizes.mjs
    const plans = ['onshore', 'offshore'].map(planOf);
    for (const { files } of plans) expect(new Set(files).size).toBe(files.length);
    // not planned: the *_nav.json and bit_*.json files only hold numbers for the tests; ON_DEMAND is fetched later
    const unused = ['models/site_nav.json', 'offshore/jackup_nav.json', 'offshore/platform_nav.json', 'geology/bit_pdc.json', 'geology/bit_cone.json'];
    expect([...new Set(plans.flatMap((p) => p.files)), ...ON_DEMAND, ...INSPECT_FILES, ...unused].sort()).toEqual(Object.keys(SIZES).sort()); // the completions (1i): when the inspection view opens
    for (const { tasks, stages } of plans) for (const t of tasks) expect(stages.some((s) => s.id === t.stage), t.id).toBe(true);
  });
  it('asks for little before the rig can be used', () => {
    const { tasks: TASKS, stages: STAGES } = planOf('onshore');
    const need = TASKS.filter((t) => STAGES.find((s) => s.id === t.stage).required).reduce((s, t) => s + (t.bytes || 0), 0);
    const all = TASKS.reduce((s, t) => s + (t.bytes || 0), 0);
    expect(need / all).toBeLessThan(0.3);
  });
  it('needs no other server: the page and the styles name no external address', () => {
    for (const f of ['index.html', 'src/style.css']) {
      const text = readFileSync(fileURLToPath(new URL('../' + f, import.meta.url)), 'utf8');
      expect(text.match(/(?:src|href)="https?:|url\(\s*['"]?https?:|@import/g), f).toBeNull();
    }
    expect(existsSync(fileURLToPath(new URL('../src/boot.js', import.meta.url)))).toBe(true);
  });
});
