import { describe, it, expect, afterEach, vi } from 'vitest';
import { MODULES, moduleView } from '../src/ops/index.js';
import { back } from '../src/ops/training.js';
import { LOCALES } from '../src/i18n/locales/index.js';
import { LANGS, missing, setLang, t as tr } from '../src/i18n/i18n.js';
import { unspeakable } from '../src/learn/speakable.js';
import { seededRng } from '../src/learn/rng.js';
import { act, advance, answer, createTraining, handIn, trainingView, wait } from './opsPlayer.js';

vi.setConfig({ testTimeout: 60000 });
afterEach(() => setLang('en', { persist: false }));
const leaves = (v, at = '', out = []) => { for (const [k, x] of Object.entries(v)) typeof x === 'object' ? leaves(x, at + '.' + k, out) : out.push([at + '.' + k, x]); return out; };
const OPS = (lang) => LOCALES[lang].ops;
/** Labels, units, state words and notes are read with the eyes only. */
const LABEL = /^\.(names|readouts|options|states|note|selfCheck|modes)(\.|$)|^\.parts\.\w+\.name$|^\.controls\./;

describe('texts of the working equipment', () => {
  it('have one entry per part, control, readout, lesson and step, and no spare ones', () => {
    for (const { id: lang } of LANGS) for (const m of MODULES) {
      const J = OPS(lang)[m.id], own = (m.textFrom || []).length === 0;
      const same = (a, b, what) => expect([...a].sort(), `${lang} ${m.id} ${what}`).toEqual([...b].sort());
      for (const k of ['title', 'purpose', 'note']) expect(J[k].length, m.id + ' ' + k).toBeGreaterThan(5);
      same(Object.keys(J.lessons), m.lessons.map((l) => l.id), 'lessons');
      for (const l of m.lessons) {
        const L = J.lessons[l.id];
        expect(L.title && L.intro && L.outro, `${lang} ${m.id} ${l.id}`).toBeTruthy();
        const steps = (l.steps || []).filter((s) => !s.textKey);
        same(Object.keys(L.steps || {}), steps.map((s) => s.id), l.id + ' steps');
        for (const s of steps) { const S = L.steps[s.id]; expect(S.title && S.text, s.id).toBeTruthy(); if (l.mode === 'guided') expect(S.why, s.id).toBeTruthy(); }
        if (l.mode === 'assess' && !l.rounds) expect(L.task, l.id).toBeTruthy();
        if (l.question && !l.rounds) expect(L.question && L.after, l.id).toBeTruthy();
      }
      const lists = m.lessons.filter((l) => l.discover).flatMap((l) => l.discover);
      const criteria = m.lessons.flatMap((l) => (l.criteria || []).map((c) => c.id));
      for (const c of criteria) expect(J.criteria[c] || OPS(lang).common.criteria[c], c).toBeTruthy();
      for (const c of Object.keys(J.criteria || {})) expect(criteria, m.id).toContain(c);
      if (own) {
        same(Object.keys(J.parts), m.parts, 'parts');
        same(Object.keys(J.names), m.controls.map((c) => c.id), 'names');
        same(Object.keys(J.controls), m.controls.flatMap((c) => [c.cmd, c.on, c.off, c.up, c.down].filter(Boolean)), 'controls');
        same(Object.keys(J.readouts), m.readouts.map((r) => r.id), 'readouts');
        same(Object.keys(J.discover), lists, 'discover');
        same(Object.keys(J.help || {}), Object.keys(m.hints), 'help');
      }
    }
  });
  it('are spoken well: whole sentences without digits, abbreviations and letters of the other language', () => {
    for (const { id: lang } of LANGS) for (const [ns, texts] of Object.entries(OPS(lang))) for (const [k, x] of leaves(texts)) {
      if (LABEL.test(k)) continue;
      expect(unspeakable(x.replace('{name}', ''), lang), `${lang} ${ns}${k}: ${x}`).toBe(false);
      if (!/\.(title|name)$|^\.verdict/.test(k)) expect(x, `${lang} ${ns}${k}`).toMatch(/^[A-ZА-ЯЁ].*[.?!]$/s);
      for (const sentence of x.split(/(?<=[.?!:])\s/)) expect(sentence.split(' ').length, `${lang} ${ns}${k}: ${sentence}`).toBeLessThanOrEqual(28);
    }
  });
  it('are labelled illustrative and claim no competence', () => {
    for (const { id: lang } of LANGS) {
      for (const m of MODULES) expect(OPS(lang)[m.id].note).toMatch(lang === 'ru' ? /класс C/ : /Class C/);
      expect(OPS(lang).common.selfCheck).toMatch(lang === 'ru' ? /не подтверждает квалификацию/ : /does not confirm any qualification/);
      const all = leaves(OPS(lang)).filter(([k]) => !/selfCheck/.test(k)).map((x) => x[1]).join('\n');
      expect(all).not.toMatch(/certif|competen|qualified|сертифи|компетен/i);
    }
  });
  it('make a list of lessons', () => {
    for (const { id } of LANGS) { setLang(id, { persist: false }); for (const m of MODULES) { const v = moduleView(m); expect(v.lessons.every((l) => l.title && l.intro && l.modeName)).toBe(true); } }
    expect([...missing]).toEqual([]);
  });
});

describe('the view under random use', () => {
  /** Places where a number is not finite, a text is not finished or a value is missing. */
  const flaws = (v, at, out = []) => {
    if (typeof v === 'number' ? !Number.isFinite(v) : typeof v === 'string' ? /undefined|NaN|\{\w+\}|^ops\.|\bnull\b/.test(v) : v === undefined) out.push(at + ': ' + v);
    else if (v !== null && typeof v === 'object') for (const k of Object.keys(v)) flaws(v[k], at + '.' + k, out);
    return out;
  };
  it('stays complete and finite for two hundred random players in both languages', () => {
    missing.clear();
    const lessons = MODULES.flatMap((m) => m.lessons.map((l) => [m, l]));
    const seen = {}, wrong = {};
    for (let seed = 1; seed <= 200; seed++) {
      const [m, l] = lessons[seed % lessons.length], rng = seededRng(seed * 7919), any = (list) => list[Math.floor(rng() * list.length)];
      const t = createTraining(m, l.id, { seed });
      let v = null;
      for (let k = 0; k < 40; k++) {
        const o = (v ? v.controls : []).flatMap((c) => c.actions);
        if (o.length && rng() < 0.85) { const a = any(o); act(t, a.cmd, a.arg); }
        if (rng() < 0.06) advance(t);
        if (rng() < 0.03) back(t);
        if (l.question && rng() < 0.06) answer(t, any(l.question.options));
        if (rng() < 0.02) handIn(t);
        wait(t, rng() * rng() * 9);
        setLang(any(LANGS).id, { persist: false });
        v = trainingView(t);
        expect(flaws(v, `${m.id}.${l.id}`)).toEqual([]);
        expect(Object.entries(v.scene.moves).filter(([name, x]) => typeof x !== 'number' || (name === 'lever' ? Math.abs(x) > 1 : !/^(drive|quill|drum)$/.test(name) && (x < 0 || x > 1)))).toEqual([]);
      }
      seen[m.id] = Object.assign(seen[m.id] || {}, t.seen); wrong[m.id] = Object.assign(wrong[m.id] || {}, t.harm);
    }
    expect([...missing]).toEqual([]);
    for (const m of MODULES) for (const k of Object.keys(seen[m.id])) expect(k in (OPS('en')[m.id].effects) || (m.textFrom || []).some((x) => k in OPS('en')[x].effects), m.id + ' ' + k).toBe(true);
  });
  it('gives each module the moves of its 3D model', () => {
    const want = {
      mudPump: ['suction_valve', 'discharge_valve', 'bleed_valve', 'relief', 'needle', 'drive', 'cover', 'lamp', 'rate'], tanks: ['tank1_suction', 'tank2_suction', 'tank3_suction', 'equalizer12', 'equalizer23', 'agitator1', 'agitator2', 'agitator3'],
      shaker: ['deck', 'tilt', 'feed_gate'], solids: ['apex1', 'apex2', 'head1', 'head2', 'speed', 'load', 'lamp1', 'lamp2', 'lamp_plug', 'feed', 'lamp_bowl', 'lamp_feed', 'lamp_fault'], hoist: ['drum', 'brake', 'block', 'quill', 'slips', 'lever', 'slips_switch', 'connect_switch', 'drive_knob', 'drive_lamp'], bop: ['annular', 'ram_pipe', 'ram_blind'],
      closing: ['lever_annular', 'lever_pipe', 'lever_blind', 'cover', 'bank', 'electric', 'air', 'store', 'on_annular', 'on_rams', 'lamp_run', 'lamp_air', 'annular', 'ram_pipe', 'ram_blind', ...['annular', 'pipe', 'blind'].flatMap((n) => [`lamp_${n}_open`, `lamp_${n}_shut`])],
      crane: ['slew', 'reach', 'hook'], jackup: ['away', 'hull', 'legs', 'reach', 'side'],
    };
    for (const [id, names] of Object.entries(want)) { const m = MODULES.find((x) => x.id === id); expect(Object.keys(trainingView(createTraining(m, 'practice')).scene.moves).sort(), id).toEqual([...names].sort()); }
    const mv = (id) => Object.keys(trainingView(createTraining(MODULES.find((x) => x.id === id), 'practice')).scene.moves);
    expect(mv('cabin').sort()).toEqual([...new Set([...mv('circulation'), ...mv('hoist')])].sort());
  });
});
