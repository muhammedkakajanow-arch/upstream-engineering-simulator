// Best result per lesson (ROADMAP 1e.5). The storage is injected: localStorage in the app, a plain
// object in the tests, nothing at all in a private window. Results are a self-check of the learner,
// not a record of competence.
export const PROGRESS_KEY = 'use.ops.progress';
export const PROGRESS_VERSION = 1;

const idOf = (moduleId, lessonId) => moduleId + '/' + lessonId;
const NONE = Object.freeze({ done: false, stars: 0, tries: 0 });

function clean(data) {
  const lessons = {};
  if (data && data.version === PROGRESS_VERSION && data.lessons && typeof data.lessons === 'object') {
    for (const [id, r] of Object.entries(data.lessons)) {
      if (!r || typeof r !== 'object') continue;
      const whole = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v)) || 0));
      lessons[id] = { done: r.done === true, stars: whole(r.stars, 3), tries: whole(r.tries, 1e6) };
    }
  }
  return lessons;
}

/** storage: { getItem, setItem } or null. */
export function createProgress(storage = null) {
  let lessons = {};
  try { lessons = clean(JSON.parse(storage.getItem(PROGRESS_KEY))); } catch (e) { /* no storage or damaged data: start empty */ }
  const save = () => { try { storage.setItem(PROGRESS_KEY, JSON.stringify({ version: PROGRESS_VERSION, lessons })); return true; } catch (e) { return false; } };
  return {
    /** { done, stars, tries } of one lesson. */
    get: (moduleId, lessonId) => ({ ...(lessons[idOf(moduleId, lessonId)] || NONE) }),
    /** result: `result` of trainingView() (or null for a lesson that was left). Keeps the best. */
    record(moduleId, lessonId, result) {
      const id = idOf(moduleId, lessonId);
      const old = lessons[id] || NONE;
      lessons[id] = { done: old.done || Boolean(result && result.passed), stars: Math.max(old.stars, (result && result.passed && result.stars) || 0), tries: old.tries + 1 };
      save();
      return { ...lessons[id] };
    },
    /** { done, count, stars } over the lessons of a module. */
    summary(module) {
      const all = module.lessons.map((l) => lessons[idOf(module.id, l.id)] || NONE);
      return { done: all.filter((r) => r.done).length, count: all.length, stars: all.reduce((s, r) => s + r.stars, 0) };
    },
    clear() { lessons = {}; save(); },
  };
}
