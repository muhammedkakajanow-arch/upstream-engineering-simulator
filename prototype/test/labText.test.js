import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { STEPS, createSession, dispatch, runSessionScript, tick, view } from '../src/sim/flowLab.js';
import { createFreePlay, dispatchFreePlay, runFreePlayScript, viewFreePlay } from '../src/sim/freePlay.js';
import { createState, snapshot } from '../src/sim/circulation.js';
import { labAction, labLog, labSteps, labSummary, labText, labView } from '../src/learn/labText.js';
import { LANGS, missing, raw, setLang, t } from '../src/i18n/i18n.js';

afterEach(() => { setLang('en', { persist: false }); expect([...missing]).toEqual([]); });
/** Runs the check once per language. */
const eachLang = (fn) => { for (const { id } of LANGS) { setLang(id, { persist: false }); fn(id); } };
const written = { en: /^[^А-Яа-яЁё{}]+$/, ru: /^[^{}]*[А-Яа-яЁё][^{}]*$/ }; // in the language, every placeholder filled

const full = [
  { at: 1, action: 'begin' }, { at: 2, action: 'confirm' }, { at: 3, action: 'spmUp' }, { at: 4, action: 'start' },
  { at: 40, action: 'continue' }, { at: 41, action: 'stop' }, { at: 80, action: 'continue' },
];
const until = (n, sec) => runSessionScript(full.slice(0, n), sec).session;

describe('simulation without language', () => {
  const files = ['circulation', 'flowLab', 'freePlay'];
  const source = Object.fromEntries(files.map((f) => [f, readFileSync(new URL('../src/sim/' + f + '.js', import.meta.url), 'utf8')]));
  it('imports nothing outside src/sim', () => {
    for (const f of files) for (const [, from] of source[f].matchAll(/from '([^']+)'/g)) expect(from, f).toMatch(/^\.\/\w+\.js$/);
  });
  it('uses exactly the keys that have a text', () => {
    const used = new Set(files.flatMap((f) => [...source[f].matchAll(/'((?:guided|free|event)\.\w+)'/g)].map((m) => m[1])));
    const texts = ['guided', 'free', 'event'].flatMap((g) => Object.keys(raw('lab.' + g)).map((k) => g + '.' + k));
    expect([...used].sort()).toEqual(texts.sort());
    expect(Object.keys(raw('lab.steps'))).toEqual(STEPS.map((s) => s.id));
  });
});

describe('texts of the driller panel', () => {
  it('turn feedback and events into sentences with their values', () => {
    const { session, results } = runSessionScript([{ at: 0, action: 'magic' }, { at: 0, action: 'begin' }, ...Array.from({ length: 7 }, () => ({ at: 1, action: 'spmUp' })), ...full.slice(1, 2), { at: 3, action: 'start' }], 6);
    expect(results.map(labText)).toEqual([
      'Unrecognized input “magic”.', 'Activity started.', ...[70, 80, 90, 100, 110, 120].map((n) => `Target set to ${n} SPM.`),
      'The illustrative control range ends at 120 SPM.', 'Baseline checked: everything is at rest.', 'Circulation started, target 120 SPM.',
    ]);
    expect(labLog(session.model.events, 2)).toEqual(['3 s · Circulation started (target 120 SPM)', '1 s · Target set to 120 SPM']);
    eachLang((lang) => { for (const r of results) expect(labText(r), r.key).toMatch(written[lang]); for (const line of labLog(session.model.events)) expect(line).toMatch(written[lang]); });
    expect(labText(null)).toBe('');
    expect(labLog([])).toEqual([]);
    const free = createFreePlay();
    for (const a of ['spmUp', 'spmDown', 'start', 'stop', 'fault', 'reset']) { dispatchFreePlay(free, a); eachLang((lang) => expect(labView(viewFreePlay(free)).feedback.text, a).toMatch(written[lang])); }
  });

  it('follow every phase in both languages', () => {
    const cases = [[until(0, 1), 'briefing', null], [until(1, 2), 'baseline', 'confirm'], [until(2, 3), 'start', null], [until(4, 5), 'rampUp', 'continue'], [until(6, 42), 'stop', 'continue'], [until(7, 81), 'complete', null]];
    eachLang((lang) => {
      for (const [session, stepId, act] of cases) {
        const before = JSON.stringify(session);
        const v = labView(view(session));
        expect(v.stepId).toBe(stepId);
        expect(v.heading, stepId).toMatch(written[lang]);
        expect(v.action ? v.action.act : null, stepId).toBe(act);
        if (v.phase === 'active') {
          expect(v).toMatchObject(labSteps()[v.stepNumber - 1] && { title: labSteps()[v.stepNumber - 1].title });
          expect(v.heading).toContain(v.title);
          for (const f of ['title', 'instruction', 'explanation']) expect(v[f], stepId + ' ' + f).toMatch(written[lang]);
          if (v.action) expect(v.action.label).toMatch(written[lang]);
        } else expect([v.title, v.instruction, v.explanation]).toEqual(['', '', '']);
        // the values of the simulation pass through unchanged, and the session is only read
        expect(v).toMatchObject({ ...view(session), feedback: view(session).feedback });
        expect(JSON.stringify(session)).toBe(before);
      }
      const free = labView(viewFreePlay(createFreePlay()));
      expect(free).toMatchObject({ heading: free.title, action: null, feedback: null });
      for (const f of ['title', 'instruction', 'explanation']) expect(free[f], f).toMatch(written[lang]);
      expect(labView({ phase: 'home', stepId: 'home', model: snapshot(createState()), feedback: null, completed: 0, summary: null }).heading).toBe(t('lab.heading.home'));
    });
  });

  it('offer the next action only when the model is ready', () => {
    const s = until(4, 5);
    expect(labAction(view(s))).toEqual({ act: 'continue', label: 'Waiting for the returns to catch up…', waiting: true });
    for (let i = 0; i < 1200 && !s.ready; i++) tick(s);
    expect(labAction(view(s))).toEqual({ act: 'continue', label: 'Continue', waiting: false });
    dispatch(s, 'continue');
    expect(labAction(view(s))).toEqual({ act: 'continue', label: 'Stop the pump to continue', waiting: true });
    dispatch(s, 'stop');
    expect(labAction(view(s)).label).toBe('Waiting for the returns to die away…');
    for (let i = 0; i < 1200 && !s.ready; i++) tick(s);
    expect(labAction(view(s)).waiting).toBe(false);
  });

  it('name buttons exactly as they are written on the panel', () => {
    eachLang((lang) => {
      const buttons = new Set(Object.values(raw('lab.button')));
      const texts = [...labSteps().map((s) => s.instruction), raw('lab.freePlay').instruction, ...Object.values(raw('lab.guided'))];
      const quoted = texts.flatMap((x) => x.match(/(?<=[“«])[^”»{]{2,}(?=[”»])/g) || []);
      expect(quoted.length, lang).toBeGreaterThan(6);
      for (const q of quoted) expect(buttons, lang + ' ' + q).toContain(q);
    });
  });

  it('list the results of the finished activity with units', () => {
    const v = view(until(7, 81));
    expect(labSummary(null)).toEqual([]);
    const rows = labSummary(v.summary);
    expect(rows[0]).toEqual(['Target pump rate', '70 SPM']);
    expect(rows[1]).toEqual(['Steady flow in', '280 gpm']);
    expect(rows[rows.length - 1]).toEqual(['Inputs rejected as out of order', '0']);
    expect(labSummary({ ...v.summary, pitDipBbl: undefined })[7][1]).toBe('—');
    eachLang((lang) => { for (const [name] of labSummary(v.summary)) expect(name).toMatch(written[lang]); });
    expect(Object.keys(raw('lab.summary'))).toHaveLength(rows.length);
  });

  it('keep the caveats and stay free of claims about real rigs', () => {
    const says = { en: [/illustrative/i, /no operating instructions/], ru: [/условн/i, /нет .*указаний для работы/] };
    eachLang((lang) => {
      for (const s of labSteps()) expect(s.title + s.instruction + s.explanation, s.id).toMatch(says[lang][0]);
      expect(raw('lab.freePlay').explanation).toMatch(says[lang][1]);
    });
  });
});

describe('language change during a session', () => {
  it('changes the texts and nothing else', () => {
    const run = (script, sec, mid) => { const s = runSessionScript(script, sec).session; if (mid) setLang(mid, { persist: false }); return s; };
    const s = run(full.slice(0, 4), 20);
    const saved = JSON.stringify(s);
    expect(saved).not.toMatch(/[А-Яа-яЁё]| (the|pump) /);
    const en = labView(view(s));
    setLang('ru', { persist: false });
    const ru = labView(view(s));
    expect(JSON.stringify(s)).toBe(saved);
    expect(ru.feedback).toMatchObject({ ok: en.feedback.ok, key: en.feedback.key, params: en.feedback.params });
    expect(ru.feedback.text).toBe('Циркуляция запущена, задано 70 ход/мин.');
    expect(ru.model).toEqual(en.model);
    // the same script gives the same session in either language
    expect(runSessionScript(full, 90)).toEqual((setLang('en', { persist: false }), runSessionScript(full, 90)));
    const free = [{ at: 0, action: 'spmUp' }, { at: 1, action: 'start' }, { at: 9, action: 'stop' }];
    const a = runFreePlayScript(free, 20);
    setLang('ru', { persist: false });
    expect(runFreePlayScript(free, 20)).toEqual(a);
  });
});
