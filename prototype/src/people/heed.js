// Somebody of the crew who is spoken to (pure; ROADMAP 1h.5): stops working, turns to the player, looks over what was
// brought and goes back to work. What the body does meanwhile is in ./acts.js; who says what is in ../app/meeting.js.
// p.base: where that person looks at work, while ./company.js may have turned it to somebody else.
import { turnTo } from './acts.js';

const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** p: figure of ../scene/crew.js. p.heed: { kind: 'face' | 'check' | 'back', home, yaw, left, speaks }; null: at work. */
export function attend(p) { p.heed = { kind: 'face', home: p.heed ? p.heed.home : p.base ?? p.yaw, yaw: p.yaw, left: 0, speaks: false }; }
/** Looks something over that stands in the direction yaw, for so many seconds. */
export function check(p, yaw, seconds) { if (!p.heed) attend(p); Object.assign(p.heed, { kind: 'check', yaw, left: seconds, speaks: false }); }
/** Back to work; somebody on a round just walks on. */
export function release(p) { if (!p.heed) return; if (p.route) p.heed = null; else Object.assign(p.heed, { kind: 'back', speaks: false }); }
/** At once, without turning back: something else leads this person now. */
export function dismiss(p) { if (!p.heed) return; if (!p.route) p.yaw = p.heed.home; p.heed = null; }
/** Every picture. to: heading from the person to the player, or null; speaks: a sentence is on. */
export function stepHeed(p, dt, to = null, speaks = false) {
  const h = p.heed;
  if (!h) return;
  if (h.kind === 'face') { if (to !== null) h.yaw = to; h.speaks = speaks; }
  if (h.kind === 'check' && (h.left -= dt) <= 0) { release(p); if (!p.heed) return; }
  if (h.kind === 'back') h.yaw = h.home;
  if (p.act !== 'desk' && (h.kind !== 'face' || off(h.yaw, p.yaw) > 0.12)) p.yaw = turnTo(p.yaw, h.yaw, dt, 3.2); // who sits at a desk only looks up
  if (h.kind === 'back' && off(h.home, p.yaw) < 0.03) { p.yaw = h.home; p.heed = null; }
}
