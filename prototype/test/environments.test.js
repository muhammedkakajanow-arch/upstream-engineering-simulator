import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { planOf } from '../src/core/loadPlan.js';
import { CONTENT, contentOf } from '../src/learn/content.js';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { createHotspotState, openHotspot, useCatalogue } from '../src/learn/hotspots.js';
import { createCameraDirector, ONSHORE_PLACE } from '../src/nav/cameraDirector.js';
import { OFFSHORE_PLACE } from '../src/scene/offshore/index.js';
import { CARRIED, ON_DEMAND, ON_PLATFORM } from '../src/scene/equipment.js';
import { MACHINES, SEA_LEVEL } from '../src/scene/offshore/layout.js';
import { DEFAULT_LANG, LANGS, getLang, setLang, t } from '../src/i18n/i18n.js';

// ROADMAP 1g.1: one application, two environments.
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
/** The module as after a start of the application with this storage. */
async function start(storage) {
  vi.stubGlobal('localStorage', storage);
  vi.resetModules();
  return import('../src/core/environments.js');
}
const source = (f) => readFileSync(fileURLToPath(new URL('../' + f, import.meta.url)), 'utf8');

describe('the choice of the environment', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it('is Onshore after a new installation and for everyone who used the application before', async () => {
    expect((await start(memory())).getEnvironment()).toBe('onshore');
    expect((await start(memory({ 'use.lang': 'ru', 'use.quality': 'high' }))).getEnvironment()).toBe('onshore');
    expect((await start(memory({ 'use.environment': 'moon' }))).getEnvironment()).toBe('onshore');
  });
  it('is remembered on the device and survives a restart', async () => {
    const store = memory();
    const a = await start(store);
    expect(a.setEnvironment('offshore')).toBe(true);
    expect((await start(store)).getEnvironment()).toBe('offshore');
    const b = await start(store);
    b.setEnvironment('onshore');
    expect((await start(store)).getEnvironment()).toBe('onshore');
  });
  it('works for the present visit when the storage is blocked', async () => {
    const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
    const e = await start(blocked);
    expect(e.getEnvironment()).toBe('onshore');
    expect(e.setEnvironment('offshore')).toBe(true);
    expect(e.getEnvironment()).toBe('offshore');
  });
  it('tells its listeners once per change and refuses what it does not know', async () => {
    const e = await start(memory());
    const seen = [];
    const off = e.onEnvironment((id) => seen.push(id));
    expect(e.setEnvironment('onshore')).toBe(false);
    expect(e.setEnvironment('nowhere')).toBe(false);
    e.setEnvironment('offshore');
    off();
    e.setEnvironment('onshore');
    expect(seen).toEqual(['offshore']);
  });
  it('touches nothing else on the device: language, quality and progress stay', async () => {
    const store = memory({ 'use.lang': 'ru', 'use.quality': 'low', 'use.progress': '{"a":1}' });
    const e = await start(store);
    e.setEnvironment('offshore');
    expect(store.getItem('use.lang')).toBe('ru');
    expect(store.getItem('use.quality')).toBe('low');
    expect(store.getItem('use.progress')).toBe('{"a":1}');
  });
});

describe('language and environment are independent', () => {
  beforeEach(() => setLang(DEFAULT_LANG, { persist: false }));
  afterEach(() => setLang(DEFAULT_LANG, { persist: false }));
  it('names both environments in every language', () => {
    for (const { id } of LANGS) {
      setLang(id, { persist: false });
      for (const e of ['onshore', 'offshore']) for (const k of [e, e + 'Text']) expect(t('ui.env.' + k)).not.toBe('ui.env.' + k);
      expect(t('ui.env.onshore')).not.toBe(t('ui.env.offshore'));
      expect(getLang()).toBe(id);
    }
  });
});

describe('separate loading', () => {
  it('fetches no offshore file onshore and no onshore model offshore', () => {
    const on = planOf('onshore').files, off = planOf('offshore').files;
    expect(on.filter((f) => f.startsWith('offshore/'))).toEqual([]);
    // the land rig, its site and its props stay on land
    expect(off.filter((f) => /^(props\/|models\/(rig_|site_))/.test(f))).toEqual([]);
    // what both have: surface pictures, the sky, small parts, people and the machines of a drilling rig
    for (const f of off.filter((x) => on.includes(x))) expect(f).toMatch(/^(textures|env|equipment|people)\/|^models\/(detail_kit|top_drive|crew)\.glb$/);
  });
  it('waits at sea for no machine that nothing asks for: a file which comes with an exercise only is known as such', () => {
    const asked = [...Object.keys(MACHINES), ...ON_PLATFORM, ...CARRIED];
    const names = [...new Set(planOf('offshore').filesOf('equipment').map((f) => f.match(/^equipment\/(\w+)\./)[1]))];
    expect(names.filter((n) => !asked.includes(n)).sort()).toEqual([...ON_DEMAND].sort());
  });
  it('keeps the offshore program out of the start', () => {
    for (const f of ['src/boot.js', 'src/main.js', 'src/scene/shell.js', 'src/scene/rig.js', 'src/app/explore.js']) expect(source(f), f).not.toMatch(/^import[^;]*offshore/m);
    expect(source('src/scene/shell.js')).toContain("await import('./offshore/index.js')");
  });
  it('has a required part, an entry step and a first picture in both plans', () => {
    for (const id of ['onshore', 'offshore']) {
      const { stages, tasks } = planOf(id);
      expect(stages.some((s) => s.required)).toBe(true);
      for (const step of ['app', 'world', 'first-picture']) expect(tasks.find((x) => x.id === step), id + ' ' + step).toBeTruthy();
      expect(new Set(tasks.map((x) => x.id)).size).toBe(tasks.length);
      for (const { id: l } of LANGS) { setLang(l, { persist: false }); for (const s of stages) expect(t('boot.stage.' + s.id)).not.toBe('boot.stage.' + s.id); }
      setLang(DEFAULT_LANG, { persist: false });
    }
    for (const f of planOf('offshore').files) expect(existsSync(fileURLToPath(new URL('../public/assets3d/' + f, import.meta.url))), f).toBe(true);
  });
});

describe('places and lessons', () => {
  it('keeps the onshore catalogue complete and gives every id to one environment', () => {
    expect(contentOf('onshore').hotspots).toBe(HOTSPOTS);
    const ids = Object.values(CONTENT).flatMap((c) => c.hotspots.map((h) => h.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('switches the markers and keeps what was viewed', () => {
    const s = createHotspotState(HOTSPOTS);
    openHotspot(s, HOTSPOTS[0].id);
    useCatalogue(s, contentOf('offshore').hotspots);
    expect(s.open).toBe(null);
    expect(openHotspot(s, HOTSPOTS[0].id).ok).toBe(false);
    useCatalogue(s, HOTSPOTS);
    expect(s.viewed.has(HOTSPOTS[0].id)).toBe(true);
    expect(s.byId.size).toBe(HOTSPOTS.length);
  });
});

describe('camera', () => {
  const canvas = () => ({ style: {}, addEventListener() {}, removeEventListener() {}, getRootNode: () => ({ addEventListener() {}, removeEventListener() {} }), clientWidth: 800, clientHeight: 500, ownerDocument: { addEventListener() {}, removeEventListener() {} } });
  it('takes the views and limits of the environment, and the old ones on the way back', () => {
    const camera = new THREE.PerspectiveCamera(42, 1.6, 0.1, 900);
    const d = createCameraDirector(camera, canvas());
    d.overview(0);
    expect(camera.position.toArray()).toEqual(ONSHORE_PLACE.overview.pos);
    d.setPlace(OFFSHORE_PLACE);
    d.overview(0);
    expect(d.controls.target.toArray()).toEqual(OFFSHORE_PLACE.overview.target);
    expect(d.controls.maxDistance).toBe(OFFSHORE_PLACE.far);
    d.setPlace(ONSHORE_PLACE);
    d.overview(0);
    expect(camera.position.toArray()).toEqual(ONSHORE_PLACE.overview.pos);
    expect(d.controls.maxDistance).toBe(260);
  });
  it('stays above the sea', () => {
    expect(OFFSHORE_PLACE.heightAt(0, 0)).toBeGreaterThan(SEA_LEVEL);
    expect(OFFSHORE_PLACE.overview.pos[1]).toBeGreaterThan(SEA_LEVEL);
  });
});
