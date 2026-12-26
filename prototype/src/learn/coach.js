// What the helper knows about the present moment (ROADMAP 1h.8): ready sentences made from what is on the screen anyway,
// and the rules for speaking during an exercise. Pure: no DOM, no scene; the texts come in the selected language.
import { raw, t } from '../i18n/i18n.js';

const end = (s) => (/[.!?…»”]$/.test(s) ? s : s + '.');
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const join = (...parts) => parts.filter(Boolean).map(end).join(' ');

/** Names and texts of the parts of a machine: [{ id, name, text }]. textFrom: modules whose parts belong to it too. */
export function partsOf(module, textFrom = []) {
  const seen = new Set();
  return [module, ...textFrom].flatMap((m) => Object.entries(raw(`ops.${m}.parts`) || {})).filter(([id, p]) => p && p.name && p.text && !seen.has(id) && seen.add(id)).map(([id, p]) => ({ id, name: p.name, text: p.text }));
}

/**
 * During an exercise. v: trainingView of src/ops/training.js, wrong: the sentence for the last refused or mistaken action.
 * → { lesson, screen, task, why, next, back, part, parts } for parseRequest.
 */
export function lessonNow(v, { wrong = null, textFrom = [] } = {}) {
  const parts = partsOf(v.module, textFrom), done = v.phase === 'done';
  const asked = v.question && v.question.open ? v.question.text : null;
  const what = done ? v.outro || v.task : v.step ? v.step.text : v.task;
  const shown = v.readouts.filter((r) => r.name && r.text).slice(0, 3).map((r) => lower(r.name) + ': ' + r.text).join('; ');
  return {
    lesson: true,
    screen: join(v.title, v.step && !done ? v.step.title : null, what, shown && !done ? t('assistant.say.instruments', { list: shown }) : null),
    task: join(done ? t('assistant.replies.lessonDone') : v.help || what, asked),
    why: wrong, next: Boolean(v.can.next), back: Boolean(v.can.back),
    part: parts.find((p) => p.id === (v.step ? v.step.part : v.focus)) || null, parts,
  };
}

/** What may be done while an exercise runs; everything else would end it and is only named. */
const STAYS = new Set(['explain', 'who', 'answer', 'now', 'part', 'next', 'prev', 'stop', 'night', 'day', 'sound-on', 'sound-off', 'voice-on', 'voice-off', 'voice-slower', 'voice-faster', 'lang-en', 'lang-ru', 'repeat', 'help', 'unknown']);
export const endsLesson = (intent) => !STAYS.has(intent);

/**
 * What a voice says after a change in an exercise; the same words stand on the screen. was: what tell() returned the last time.
 * A refusal or a mistake comes first and at once; the text of a new step follows; news from the machine only into silence,
 * warnings always. → { text, urgent, ...memory }
 */
export function lessonSpeech(v, was = {}) {
  const wrongs = v.mistakes + v.refused, latest = v.comments[0], out = { said: v.say ? v.say.id : null, wrongs, comment: latest ? latest.id : 0, text: '', urgent: false };
  const parts = [];
  if (wrongs > (was.wrongs || 0) && v.feedback && v.feedback.text && (!v.feedback.ok || v.feedback.kind === 'mistake')) parts.push(v.feedback.text);
  const fresh = v.say && v.say.id !== was.said;
  if (fresh && v.say.text) parts.push(...v.learned.map((l) => l.text), v.say.text);
  if (!parts.length && latest && latest.id > (was.comment || 0)) return { ...out, text: latest.text, urgent: Boolean(latest.warn) };
  return { ...out, text: parts.join(' '), urgent: parts.length > 0 };
}
