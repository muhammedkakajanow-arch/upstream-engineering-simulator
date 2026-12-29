// The helper beside the learner (ROADMAP 1h.8): prepared questions, the list of commands, what it knows during an exercise.
import { afterEach, describe, it, expect } from 'vitest';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { OFFSHORE_HOTSPOTS } from '../src/learn/offshoreCatalogue.js';
import { CONTENT } from '../src/learn/content.js';
import { INTENTS, parseRequest, REPLIES, seePhrase } from '../src/learn/assistant.js';
import { QUESTIONS, seeOf } from '../src/learn/questions.js';
import { endsLesson, lessonNow, lessonSpeech, partsOf } from '../src/learn/coach.js';
import { unspeakable } from '../src/learn/speakable.js';
import { MODULES, moduleFor } from '../src/ops/index.js';
import { act, advance, createTraining, tickTraining, trainingView } from '../src/ops/training.js';
import { DEFAULT_LANG, LANGS, missing, raw, setLang, t } from '../src/i18n/i18n.js';

afterEach(() => { setLang(DEFAULT_LANG, { persist: false }); });
const canOperate = (id) => Boolean(moduleFor(id));
const land = (more) => ({ canOperate, ...more });
const sea = (station, more) => ({ list: OFFSHORE_HOTSPOTS, station, offers: CONTENT.offshore.offers, tours: CONTENT.offshore.asked, canOperate, ...more });
const PLACES = { land: [land], sea: [(m) => sea('rig', m), (m) => sea('platform', m)] };

describe.each(LANGS.map((l) => l.id))('prepared questions, %s', (lang) => {
  it('each has a question that is understood and an answer that can be read aloud', () => {
    setLang(lang, { persist: false });
    expect(Object.keys(raw('assistant.answers')).sort()).toEqual(Object.keys(QUESTIONS).sort());
    for (const id of Object.keys(QUESTIONS)) {
      const { ask, text } = raw('assistant.answers.' + id);
      for (const at of [land(), sea('rig'), sea('platform')]) expect(parseRequest(ask, at), ask).toMatchObject({ intent: 'answer', value: id, reply: text });
      expect([unspeakable(ask, lang), unspeakable(text, lang)], id).toEqual([false, false]);
      // no figures, no promise, no order for real work
      expect(text, id).not.toMatch(/\d|you must|always do|необходимо выполнить/i);
      for (const sentence of text.split(/(?<=[.!?])\s+/)) expect(sentence.split(/\s+/).length, sentence).toBeLessThanOrEqual(28);
    }
  });
  it('what an answer offers to show can be shown there', () => {
    setLang(lang, { persist: false });
    for (const id of Object.keys(QUESTIONS)) for (const [list, station] of [[HOTSPOTS, null], [OFFSHORE_HOTSPOTS, 'rig'], [OFFSHORE_HOTSPOTS, 'platform']]) {
      const see = seeOf(id, Boolean(station)), phrase = seePhrase(id, list, station);
      if (!see) { expect(phrase).toBe(null); continue; }
      const r = parseRequest(phrase, station ? sea(station) : land());
      expect(r.intent, id + ': ' + phrase).toBe(see.item ? 'show' : 'geology');
      const kind = (x) => x.replace(/^hs-(ju|pf)-/, ''); // living quarters: those of the installation where the learner is
      if (see.item) expect(kind(r.itemId), phrase).toBe(kind(see.item));
    }
  });
  it('everything on the list of commands is understood where it is offered', () => {
    setLang(lang, { persist: false });
    for (const [group, c] of Object.entries(raw('assistant.commands'))) for (const [where, contexts] of Object.entries(PLACES)) for (const make of contexts) for (const say of c[where]) {
      const lesson = group === 'lesson', now = lesson ? lessonNow(trainingView(createTraining(moduleFor('hs-mud-pump-1'), 'bringOnLine', { seed: 1 }))) : { lesson: false, screen: 'Here.', task: 'Tap.' };
      const r = parseRequest(say, make({ now, openItem: where === 'sea' ? 'hs-ju-bop' : 'hs-mud-pump-1', inTour: false, lastReply: 'Before.' }));
      expect(INTENTS).toContain(r.intent);
      expect(r.intent, say + ' (' + where + ')').not.toBe('unknown');
    }
    expect([...missing]).toEqual([]);
  });
  it('the hints of the window are understood too', () => {
    setLang(lang, { persist: false });
    const h = raw('ui.talk.hints'), now = lessonNow(trainingView(createTraining(moduleFor('hs-mud-pump-1'), 'bringOnLine', { seed: 1 })));
    for (const s of h.place.onshore) expect(parseRequest(s, land()).intent, s).not.toBe('unknown');
    for (const s of h.place.offshore) for (const st of ['rig', 'platform']) expect(parseRequest(s, sea(st)).intent, s).not.toBe('unknown');
    for (const s of [...h.item, h.exercise]) expect(parseRequest(s, land({ openItem: 'hs-mud-pump-1' })).intent, s).not.toBe('unknown');
    expect(h.lesson.map((s) => parseRequest(s, land({ now, lastReply: 'x' }))).map((r) => [r.intent, r.value].filter(Boolean).join(' '))).toEqual(['now task', 'now why', 'repeat']);
    expect(h.tour.map((s) => parseRequest(s, land({ inTour: true, lastReply: 'x' })).intent)).toEqual(['next', 'repeat']);
  });
});

describe('what the helper knows during an exercise', () => {
  const say = (text, now, more) => parseRequest(text, land({ now, openItem: 'hs-mud-pump-1', ...more }));

  it('every lesson of every machine can tell what is on the screen and what to do', () => {
    for (const { id: lang } of LANGS) {
      setLang(lang, { persist: false });
      for (const m of Object.values(MODULES)) for (const l of m.lessons) {
        const run = createTraining(m, l.id, { seed: 2 });
        tickTraining(run);
        const n = lessonNow(trainingView(run), { textFrom: m.textFrom }), about = [lang, m.id, l.id].join(' ');
        expect(n.task.length, about).toBeGreaterThan(8);
        expect(n.screen.length, about).toBeGreaterThan(n.lesson ? 12 : 0);
        for (const s of [n.task, n.screen]) expect(s, about).not.toMatch(/undefined|null|\{|ops\.|\.\.|\s{2}/);
        expect(n.parts.length, about).toBeGreaterThan(2);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('tells parts apart whose names differ in a small word only', () => {
    setLang('en', { persist: false });
    const n = lessonNow(trainingView(createTraining(moduleFor('hs-pf-wells'), 'works', { seed: 2 })));
    const part = (text) => { const r = parseRequest(text, land({ now: n })); return r.intent === 'part' ? r.value : r.intent; };
    expect(part('what is the main header valve')).toBe('main');
    expect(part('what is the test header valve')).toBe('test');
    expect(part('what does the gauge behind the choke show')).toBe('after_gauge');
    expect(part('explain the gauge before the choke')).toBe('before_gauge');
    expect(part('what is the choke')).toBe('choke');
    expect(part('test me')).toBe('quiz');
    expect(part('what is a header valve')).not.toBe('test'); // both fit: no guess
  });
  it('names each part of the machine by the words on the screen', () => {
    for (const { id: lang } of LANGS) {
      setLang(lang, { persist: false });
      const ask = { en: 'what is the ', ru: 'что такое ' }[lang];
      let known = 0, all = 0;
      for (const m of Object.values(MODULES)) {
        const n = { ...lessonNow(trainingView(createTraining(m, m.lessons[0].id, { seed: 2 })), { textFrom: m.textFrom }) };
        for (const p of n.parts) { all += 1; const r = parseRequest(ask + p.name, land({ now: n })); if (r.intent === 'part' && r.value === p.id) { known += 1; expect(r.reply).toBe(p.name + '. ' + p.text); } else expect(r.intent, lang + ' ' + p.name).not.toBe('unknown'); }
      }
      expect(known / all, lang).toBeGreaterThan(0.9);
    }
  });

  it('says what is missing, why something was wrong, and goes on only when the step is done', () => {
    const run = createTraining(moduleFor('hs-mud-pump-1'), 'bringOnLine', { seed: 1 });
    tickTraining(run);
    let n = lessonNow(trainingView(run));
    expect(say('what do I do now?', n)).toMatchObject({ intent: 'now', value: 'task', reply: trainingView(run).help });
    expect(say('what did I do wrong?', n).reply).toBe(REPLIES.noMistake);
    expect(say('next', n)).toMatchObject({ intent: 'next', value: 'open' });
    expect(say('next', n).reply).toContain(REPLIES.stepOpen);
    n = { ...n, why: 'The pump has no way for the mud.', next: true };
    expect(say('why?', n).reply).toBe('The pump has no way for the mud.');
    expect(say('next', n)).toEqual({ intent: 'next', reply: REPLIES.next });
    // "it" is the part of the step, questions about drilling still work, figures and steps for real work stay refused
    expect(say('what is it?', n)).toMatchObject({ intent: 'part', value: n.part.id });
    expect(say('what is a kick?', n)).toMatchObject({ intent: 'answer', value: 'kick' });
    expect(say('what should I do if the well kicks', n)).toMatchObject({ intent: 'unknown', value: 'procedure' });
    // a bare "stop" stops the voice, not the exercise
    expect(say('stop', n)).toMatchObject({ intent: 'stop', value: 'reading' });
    expect(say('leave the exercise', n).value).toBeUndefined();
  });

  it('nothing outside a lesson pretends to know about mistakes', () => {
    const now = { lesson: false, screen: 'A pump.', task: 'Tap a machine.' };
    expect(say('what did I do wrong?', now).reply).toBe(REPLIES.notNow);
    expect(say('what is on the screen?', now).reply).toBe('A pump.');
    expect(say('what do I do now?', now).reply).toBe('Tap a machine.');
    expect(parseRequest('what do I do now?', land()).intent).not.toBe('now'); // the caller gave no present moment
  });

  it('a request that leads elsewhere never ends an exercise by itself', () => {
    for (const i of ['show', 'tour', 'find-game', 'quiz', 'walk', 'console', 'operate', 'exercises', 'geology', 'station', 'dive', 'overview']) expect(endsLesson(i), i).toBe(true);
    for (const i of ['explain', 'who', 'answer', 'now', 'part', 'next', 'stop', 'repeat', 'help', 'unknown', 'voice-slower', 'night']) expect(endsLesson(i), i).toBe(false);
  });

  it('parts of related machines count too, each once', () => {
    const own = partsOf('mudPump'), both = partsOf('mudPump', ['mudPump']);
    expect(both).toEqual(own);
    expect(own.every((p) => p.name && p.text)).toBe(true);
  });
});

describe('what is read aloud during an exercise', () => {
  it('a new step once, a refusal at once, news of the machine after it', () => {
    const run = createTraining(moduleFor('hs-mud-pump-1'), 'bringOnLine', { seed: 1 });
    tickTraining(run);
    let v = trainingView(run), s = lessonSpeech(v);
    expect(s).toMatchObject({ text: v.say.text, urgent: true });
    expect(lessonSpeech(v, s).text).toBe('');
    // something that is refused or unwise
    const tries = v.controls.flatMap((c) => c.actions.map((a) => [a.cmd, a.arg]));
    for (const [cmd, arg] of tries) { act(run, cmd, arg); v = trainingView(run); if (v.mistakes + v.refused) break; }
    expect(v.mistakes + v.refused).toBeGreaterThan(0);
    const wrong = lessonSpeech(v, s);
    expect(wrong.urgent).toBe(true);
    expect(wrong.text.startsWith(v.feedback.text)).toBe(true);
    expect(lessonSpeech(v, wrong).text).toBe('');
  });
  it('comments wait for silence unless they warn', () => {
    const v = { say: null, mistakes: 0, refused: 0, learned: [], feedback: null, comments: [{ id: 4, text: 'The valve is open.', warn: false }] };
    expect(lessonSpeech(v, { comment: 3 })).toMatchObject({ text: 'The valve is open.', urgent: false, comment: 4 });
    expect(lessonSpeech({ ...v, comments: [{ id: 5, text: 'Pressure is rising.', warn: true }] }, { comment: 4 })).toMatchObject({ urgent: true });
    expect(lessonSpeech(v, { comment: 4 }).text).toBe('');
  });
});
