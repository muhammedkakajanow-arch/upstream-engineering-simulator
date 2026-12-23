// Small deterministic machines for hands-on training (ROADMAP 1e.5). Pure logic: no DOM, no
// three.js, no clock, no randomness, no texts.
//
// PROTOTYPE CODE beside src/sim/circulation.js. This is NOT the simulation kernel of Stage 2 and
// makes no claim about its architecture (Gate A is closed). When the kernel exists, the module
// definitions are to be ported to it. ILLUSTRATIVE (Class C): the numbers in the modules are chosen
// for a believable response and are no data of real equipment.
//
// def: {
//   id,
//   initial: { ... },                               plain JSON data
//   commands: { name: { when?(s, arg) -> reject key or null, do(s, arg) } },
//   step(s, dt),                                    one fixed step, changes s
//   view(s) -> plain object                         what instruments and eyes can see; hidden causes
//                                                   (a fault, an anomaly) must stay out of it
// }
// Commands are the only way to change a machine from outside. A rejected command changes nothing
// except the log. The same commands at the same steps always give the same state.
import { FIXED_DT } from '../sim/circulation.js';

export { FIXED_DT };
const LOG_LIMIT = 600;

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const copy = (v) => JSON.parse(JSON.stringify(v));

/** overrides replace fields of def.initial; an unknown field is an error of the author, not of the learner. */
export function createMachine(def, overrides = {}) {
  for (const k of Object.keys(overrides)) if (!(k in def.initial)) throw new Error(`${def.id}: unknown state field ${k}`);
  const m = { id: def.id, n: 0, s: copy({ ...def.initial, ...overrides }), log: [] };
  Object.defineProperty(m, 'def', { value: def }); // not enumerable: JSON.stringify(m) is pure data
  return m;
}

/** Validates and applies one command. key: reject key, or null when accepted. */
export function dispatch(m, cmd, arg) {
  const c = own(m.def.commands, cmd) ? m.def.commands[cmd] : null;
  const key = !c ? 'unknown' : (c.when && c.when(m.s, arg)) || null;
  if (!key) c.do(m.s, arg);
  m.log.push({ n: m.n, cmd, ...(arg !== undefined && { arg }), ok: !key, ...(key && { key }) });
  if (m.log.length > LOG_LIMIT) m.log.shift();
  return { ok: !key, key };
}

/** One fixed step of the model. */
export function tick(m) {
  m.def.step(m.s, FIXED_DT);
  m.n += 1;
  return m;
}

export const viewOf = (m) => m.def.view(m.s);

/** Snapshot and return to it (going back in a lesson). The log stays. */
export const saveMachine = (m) => ({ n: m.n, s: copy(m.s) });
export function restoreMachine(m, saved) { m.n = saved.n; m.s = copy(saved.s); return m; }

// ---- helpers for the step functions of the modules
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const round = (v, digits = 0) => { const f = 10 ** digits; return Math.round(v * f) / f || 0; }; // || 0: no negative zero
/** v moves towards the target by at most delta. */
export const toward = (v, target, delta) => v + clamp(target - v, -delta, delta);
/** v follows the target with a first-order lag of `seconds`. */
export const follow = (v, target, seconds, dt) => v + (dt / (seconds + dt)) * (target - v);
export const smooth = (x, lo, hi) => { const k = clamp((x - lo) / (hi - lo), 0, 1); return k * k * (3 - 2 * k); };
/** The keys whose condition is true: keysOf([['starts', a && !b], ...]). */
export const keysOf = (pairs) => pairs.filter((p) => p[1]).map((p) => p[0]);
