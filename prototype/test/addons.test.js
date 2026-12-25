// The connection of optional add-ons (ROADMAP, section OUTBREAK, D1): empty in the normal build, and
// whatever goes wrong inside an add-on stays there.
import config from '../vite.config.js';
import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADDONS } from '../src/core/addons.js';
import { createAddonStore, createAddons } from '../src/app/addons.js';
import { FIXED_DT } from '../src/sim/circulation.js';

const files = (dir) => readdirSync(new URL('../' + dir, import.meta.url), { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.(js|json|css)$/.test(f.name)).map((f) => (f.parentPath || f.path) + '/' + f.name);

describe('the normal build', () => {
  it('has no add-on', () => { expect(ADDONS).toEqual([]); });
  it('knows the folder of the game in one place only', () => {
    const list = [...files('src'), new URL('../index.html', import.meta.url).pathname];
    expect(list.length).toBeGreaterThan(80);
    expect(list.filter((f) => /dlc\/|outbreak/i.test(readFileSync(f, 'utf8')) && !/src\/core\/addons\.js$/.test(f)).filter((f) => !/src\/app\/addons\.js$/.test(f))).toEqual([]);
    expect(readFileSync(new URL('../src/app/addons.js', import.meta.url), 'utf8')).not.toMatch(/dlc\//);
  });
});

describe('running an add-on', () => {
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });
  const setUp = (game, load) => {
    const log = [], closed = [];
    let host = null;
    const module = { open: async (h) => { host = h; log.push('open'); return typeof game === 'function' ? game(h) : game; } };
    const addons = createAddons({
      list: [{ id: 'x', load: load || (async () => module) }],
      makeHost: (item, give) => ({ ...give }), onOpen: () => log.push('stage'), onClose: (item, error) => { closed.push(error && error.message); },
    });
    return { addons, log, closed, host: () => host };
  };
  it('gives it fixed steps and one call per picture', async () => {
    const calls = { step: [], frame: 0, draw: 0 };
    const { addons, log } = setUp({ step: (dt) => calls.step.push(dt), frame: () => { calls.frame += 1; } });
    expect(await addons.open('x')).toBe(true);
    expect(log).toEqual(['stage', 'open']);
    for (let i = 0; i < 60; i++) addons.run(1 / 60, () => { calls.draw += 1; });
    expect(calls.step).toHaveLength(Math.round(1 / FIXED_DT));
    expect(new Set(calls.step)).toEqual(new Set([FIXED_DT]));
    expect([calls.frame, calls.draw]).toEqual([60, 60]);
  });
  it('does not open unknown ones or two at once', async () => {
    const { addons } = setUp({});
    expect(await addons.open('y')).toBe(false);
    await addons.open('x');
    expect(await addons.open('x')).toBe(false);
    expect([addons.active, addons.id]).toEqual([true, 'x']);
  });
  const bang = () => { throw new Error('bang'); };
  it('survives code that cannot be fetched, before anything has changed', async () => {
    const { addons, log, closed } = setUp({}, async () => bang());
    expect(await addons.open('x')).toBe(false);
    expect([log, closed, addons.active]).toEqual([[], ['bang'], false]);
  });
  it('survives a failure in open, step, frame, the picture and close', async () => {
    const cases = { open: () => bang(), step: { step: bang }, frame: { frame: bang }, draw: {} };
    for (const [where, game] of Object.entries(cases)) {
      const s = setUp(game);
      await s.addons.open('x');
      s.addons.run(0.2, where === 'draw' ? bang : () => {});
      expect([where, s.closed, s.addons.active]).toEqual([where, ['bang'], false]);
      expect(() => s.addons.run(0.2, bang)).not.toThrow(); // nothing runs any more
      expect(await s.addons.open('x')).toBe(where !== 'open'); // and it can be tried again
    }
    const s = setUp({ close: bang });
    await s.addons.open('x');
    s.addons.close();
    expect([s.closed, s.addons.active]).toEqual([[null], false]);
  });
  it('closes once when it asks for the way out or reports a failure', async () => {
    let close = 0;
    const s = setUp({ close: () => { close += 1; } });
    await s.addons.open('x');
    const host = s.host();
    host.exit(); host.exit(); host.fail(new Error('late'));
    expect([s.closed, close]).toEqual([[null], 1]);
    await s.addons.open('x');
    s.host().fail(new Error('bad'));
    expect([s.closed, close]).toEqual([[null, 'bad'], 2]);
  });
  it('frees what it made when the player leaves while it is still loading', async () => {
    let done, close = 0;
    const s = setUp(() => new Promise((ok) => { done = () => ok({ close: () => { close += 1; }, frame: bang }); }));
    const opening = s.addons.open('x');
    await vi.waitFor(() => expect(s.host()).not.toBe(null));
    s.addons.run(0.2);
    s.host().exit();
    done();
    expect(await opening).toBe(false);
    expect([s.closed, close, s.addons.active]).toEqual([[null], 1, false]);
  });
});

describe('the saves of an add-on', () => {
  const memory = (start = {}) => { const m = new Map(Object.entries(start)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
  it('are one entry of their own', () => {
    const s = memory({ 'use.lang': 'ru', 'use.quality': 'high' }), store = createAddonStore('x', s);
    expect(store.read()).toBe(null);
    expect(store.write({ at: 3 })).toBe(true);
    expect(store.read()).toEqual({ at: 3 });
    expect([...s.m.keys()]).toEqual(['use.lang', 'use.quality', 'use.dlc.x']);
    store.clear();
    expect([...s.m.keys()]).toEqual(['use.lang', 'use.quality']);
  });
  it('read as nothing when they are damaged, and blocked storage does no harm', () => {
    for (const bad of ['', '{', '3', '[]', 'null', '"x"']) expect(createAddonStore('x', memory({ 'use.dlc.x': bad })).read()).toBe(null);
    const blocked = createAddonStore('x', { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } });
    expect([blocked.read(), blocked.write({}), blocked.clear()]).toEqual([null, false, false]);
    expect(createAddonStore('x', null).read()).toBe(null);
  });
});

describe('the normal build', () => {
  it('replaces everything in dlc/ by an empty module, also what a file there only names; the other edition keeps it', () => {
    const plugin = config.plugins.flat().find((x) => x.name === 'use-no-addons');
    expect(plugin.apply).toBe('build');
    plugin.configResolved({ env: {} });
    const empty = plugin.resolveId('../../dlc/outbreak/index.js');
    expect(plugin.load(empty)).toBe('export default {};');
    expect(plugin.resolveId('../../dlc/outbreak/card.json')).toBe(empty);
    expect(plugin.resolveId('./shell.js')).toBe(null);
    plugin.configResolved({ env: { VITE_OUTBREAK: '1' } });
    expect(plugin.resolveId('../../dlc/outbreak/index.js')).toBe(null);
  });
});
