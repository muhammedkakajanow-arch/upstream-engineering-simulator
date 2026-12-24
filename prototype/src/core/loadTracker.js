// Book-keeping of the start-up (ROADMAP 1e.1). Pure logic: what has to be loaded, what has arrived,
// what failed. The percentage is computed from files and bytes that really arrived and from
// processing steps that really ended; nothing is estimated from time.
//
// Stage: { id, required, after }; after: a stage without which this one is not even begun. Task: { id, stage, bytes (expected size, 0 for a processing step) }.
// A processing step counts like STEP_BYTES of download, so that the bar does not stand at the end
// while graphics are being prepared.
export const STEP_BYTES = 250000;

export function createLoadTracker(stages, tasks) {
  const list = tasks.map((t) => ({ bytes: 0, ...t, got: 0, state: 'waiting', error: null, retries: 0 }));
  const byId = new Map(list.map((t) => [t.id, t]));
  const listeners = new Set();
  const times = {};
  let retrying = null;
  const emit = () => { for (const fn of listeners) fn(api.snapshot()); };
  const get = (id) => { const t = byId.get(id); if (!t) throw new Error('unknown load task ' + id); return t; };
  const weight = (t) => t.bytes || STEP_BYTES;
  const share = (tasksOf) => {
    const part = tasksOf.filter((t) => t.state !== 'left-out');
    const all = part.reduce((s, t) => s + weight(t), 0);
    const got = part.reduce((s, t) => s + (t.state === 'done' ? weight(t) : t.state === 'failed' ? 0 : Math.min(t.got, weight(t))), 0);
    return all ? got / all : 1;
  };
  const stageState = (id) => {
    const part = list.filter((t) => t.stage === id && t.state !== 'left-out');
    if (part.some((t) => t.state === 'failed')) return part.some((t) => t.state === 'running') ? 'running' : 'failed';
    if (part.every((t) => t.state === 'done')) return 'done';
    return part.every((t) => t.state === 'waiting') ? 'waiting' : 'running';
  };
  // nothing more to come from a task: it ended, or it waits for a file which failed
  const lost = (id) => list.some((o) => o.stage === id && o.state === 'failed'), before = (id) => stages.find((s) => s.id === id).after;
  const settled = (t) => t.state === 'done' || t.state === 'failed' || t.state === 'left-out'
    || (t.state === 'waiting' && ((!t.bytes && lost(t.stage)) || lost(before(t.stage))));
  const api = {
    times,
    start(id) { const t = get(id); Object.assign(t, { state: 'running', got: 0, error: null }); emit(); },
    bytes(id, n) { get(id).got = n; emit(); },
    retry(id) { const t = get(id); t.retries += 1; retrying = id; emit(); },
    /** Leaves tasks out of the plan (a device that does not need them now); run() takes one back in. */
    leaveOut(ids) { for (const id of ids) if (get(id).state === 'waiting') get(id).state = 'left-out'; emit(); },
    done(id) { const t = get(id); t.state = 'done'; if (retrying === id) retrying = null; emit(); },
    fail(id, error) { const t = get(id); t.state = 'failed'; t.error = String((error && error.message) || error); if (retrying === id) retrying = null; emit(); },
    /** Runs fn(onBytes) as task id; returns its result or throws after recording the failure. */
    async run(id, fn) {
      api.start(id);
      try { const v = await fn((n) => api.bytes(id, n), () => api.retry(id)); api.done(id); return v; } catch (e) { api.fail(id, e); throw e; }
    },
    /** Notes when a milestone was first reached (ms since page start). */
    mark(name, at) { if (times[name] === undefined) times[name] = Math.round(at); },
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    share: (required) => share(list.filter((t) => stages.find((s) => s.id === t.stage).required === required)),
    snapshot() {
      const files = list.filter((t) => t.bytes && t.state !== 'left-out');
      return {
        stages: stages.map((s) => ({ ...s, state: stageState(s.id), share: share(list.filter((t) => t.stage === s.id)) })),
        requiredShare: api.share(true), optionalShare: api.share(false), share: share(list),
        filesDone: files.filter((t) => t.state === 'done').length, files: files.length,
        bytes: files.reduce((s, t) => s + (t.state === 'done' ? t.bytes : Math.min(t.got, t.bytes)), 0), totalBytes: files.reduce((s, t) => s + t.bytes, 0),
        failed: list.filter((t) => t.state === 'failed').map((t) => ({ id: t.id, stage: t.stage, error: t.error, required: stages.find((s) => s.id === t.stage).required })),
        retries: list.reduce((s, t) => s + t.retries, 0), retrying, complete: list.every(settled),
      };
    },
  };
  return api;
}
