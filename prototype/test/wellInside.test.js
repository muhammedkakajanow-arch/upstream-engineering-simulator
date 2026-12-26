import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { INTERVALS, WELL_LENGTH, planAt, wellAt } from '../src/geo/model.js';
import { PARTS, PER_UNIT, SHOE, WELL, column, createSubsurface, mdAt, mudPoint, partPoints, wellAtDepth, yAt } from '../src/scene/subsurface.js';
import { LEVELS } from '../src/app/geology.js';
import { CONTENT, allPlaces } from '../src/learn/content.js';
import { parseRequest } from '../src/learn/assistant.js';
import { DEFAULT_LANG, LANGS, missing, setLang, t } from '../src/i18n/i18n.js';

afterEach(() => setLang(DEFAULT_LANG, { persist: false }));
const DEPTHS = [4, 30, 150, 400, SHOE - 5, SHOE + 5, 900, 1200, WELL_LENGTH];

describe('the well from inside', () => {
  it('has the depths of the geological model', () => {
    expect(yAt(0)).toBe(WELL.top);
    expect(yAt(WELL_LENGTH)).toBeCloseTo(WELL.bottom, 9);
    for (const md of DEPTHS) expect(mdAt(yAt(md))).toBeCloseTo(md, 6);
    expect(PER_UNIT).toBeGreaterThan(40);
    expect(SHOE).toBeLessThan(WELL_LENGTH * 0.7); // open hole is left below the casing
  });
  it('crosses the same rocks in the same order, without a gap', () => {
    const pieces = column();
    expect([...new Set(pieces.map((p) => p.i))]).toEqual(INTERVALS.map((v) => v.i));
    expect(pieces[0].y0).toBe(WELL.top);
    pieces.slice(1).forEach((p, k) => expect(p.y0).toBeCloseTo(pieces[k].y1, 9));
    for (const v of INTERVALS.slice(1)) expect(pieces.some((p) => Math.abs(p.y0 - yAt(v.from)) < 1e-9)).toBe(true);
    for (const p of pieces) expect(p.r).toBe(p.y1 >= WELL.shoe - 1e-9 ? WELL.casingR + 0.26 : p.y1 >= WELL.bottom - 1e-9 ? WELL.holeR : 0);
  });
  it('gets its casing only when the hole is deep enough', () => {
    expect(partPoints(wellAtDepth(SHOE - 5)).casing).toBeUndefined();
    expect(partPoints(wellAtDepth(SHOE + 5)).casing).toBeDefined();
    expect(wellAtDepth(400).holeR).toBeGreaterThan(wellAtDepth(1200).holeR); // a smaller bit goes on below the shoe
    for (const id of Object.keys(partPoints())) expect(PARTS).toContain(id);
  });
  it('never has the bit deeper than the hole or the collars above the ground', () => {
    for (const md of DEPTHS) for (const at of DEPTHS) {
      const v = wellAtDepth(md, at);
      expect(v.bitBottom).toBeGreaterThanOrEqual(v.bottom - 1e-9);
      expect(v.collars).toBeLessThanOrEqual(WELL.top);
    }
  });
  it('keeps the mud inside the hole at every depth', () => {
    for (const md of DEPTHS) {
      const v = wellAtDepth(md);
      for (let u = 0; u < 1; u += 0.01) for (const j of [-1, 0, 1]) {
        const p = mudPoint(u, 1, j, v);
        expect(p.y).toBeLessThanOrEqual(WELL.top + 1e-9);
        expect(p.y).toBeGreaterThanOrEqual(v.bitBottom - 0.11);
        expect(Math.abs(p.x)).toBeLessThan(v.holeR);
      }
    }
  });
  it('can be built and drilled deeper without a graphics card', () => {
    const w = createSubsurface(null);
    for (const md of DEPTHS) {
      w.setDepth(md);
      w.update(0.1, 1, true);
      expect(w.depth).toBeCloseTo(Math.max(4, md), 6);
      const box = new THREE.Box3().setFromObject(w.group);
      expect(Number.isFinite(box.min.y) && Number.isFinite(box.max.y)).toBe(true);
    }
    w.setDepth(900, 1200); // the bit cannot be below the bottom
    expect(w.bitDepth).toBe(900);
  });
  it('was planned a little differently', () => {
    const off = (md) => { const a = wellAt(md), b = planAt(md); return Math.hypot(a.x - b.x, a.d - b.d); };
    expect(off(100)).toBe(0); // straight down there is nothing to swing
    let most = 0;
    for (let md = 0; md <= WELL_LENGTH; md += 5) most = Math.max(most, off(md));
    expect(most).toBeGreaterThan(15); // can be seen in the block
    expect(most).toBeLessThan(40); // and stays close
  });
});

describe('the way to the ground below', () => {
  it('has a name, a text and a view for every part and level, in both languages', () => {
    for (const { id } of LANGS) {
      setLang(id, { persist: false });
      missing.clear();
      for (const p of PARTS) for (const f of ['name', 'short', 'text']) expect(t(`geology.hole.parts.${p}.${f}`).length, p + f).toBeGreaterThan(2);
      for (const [level] of LEVELS) { t('geology.levels.' + level); t('geology.levels.about.' + level); }
      expect([...missing]).toEqual([]);
      expect(t('geology.levels.about.hole')).toMatch(/[Nn]ot to scale|не в масштабе/);
    }
  });
  it('starts at the wellhead, the preventers and the string too', () => {
    for (const env of ['onshore', 'offshore']) {
      const ids = new Set(allPlaces(CONTENT[env]).map((i) => i.id)), rock = CONTENT[env].rock;
      for (const [id, view] of Object.entries(rock)) { expect(ids.has(id), id).toBe(true); expect(['rocks', 'well', 'hole', 'bit']).toContain(view); }
      expect(Object.values(rock)).toContain('hole');
    }
  });
  it.each([['en', 'show me the wellbore'], ['en', 'look inside the well'], ['ru', 'покажи ствол скважины'], ['ru', 'покажи скважину изнутри']])('is found by a request (%s: %s)', (lang, text) => {
    setLang(lang, { persist: false });
    const r = parseRequest(text, { lang });
    expect([r.intent, r.value]).toEqual(['geology', 'hole']);
    expect(r.reply.length).toBeGreaterThan(5);
  });
});
