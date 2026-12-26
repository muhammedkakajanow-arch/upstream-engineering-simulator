// Talking to the crew (ROADMAP 1h.5): whoever is spoken to stops, turns round and tells something about the own work, or
// asks for a thing that stands elsewhere; whoever gets it says thank you and looks it over. The lines are texts of
// locales/<lang>/talk.json, shown and read aloud. ILLUSTRATIVE (Class C): no work instruction, no real person.
import { crewCard } from '../learn/crewCatalogue.js';
import { NEAR, personNear } from '../hands/loads.js';
import { attend, check, dismiss, release, stepHeed } from '../people/heed.js';
import { turnTo } from '../people/acts.js';
import { raw, t } from '../i18n/i18n.js';
import { h } from '../ui/dom.js';

/** So far (m) the player may go before the talk is over; so long (s) somebody needs for a sentence without a voice. */
const APART = 3.4, READ = (text) => 1.2 + text.length * 0.055, LOOK_OVER = 5;
export const linesOf = (role) => raw('talk.say.' + role);

/**
 * things: ./loadHand.js; sheet: { show, shown, close, btn, say, about } of ./explore.js.
 * goal: what the player was asked to bring: a thing of ../hands/loads.js, or null.
 */
export function createMeeting({ scene, things, voice, sheet }) {
  const { director } = scene;
  let on = null; // { p, line: () => text, n, left }
  let goal = null;
  const next = new Map(); // which line somebody says next
  const checking = new Set(); // people who look over what was brought or turn back to their work

  const roomOf = (x, y, z) => (scene.place.rooms || []).findIndex((r) => x > r.x[0] && x < r.x[1] && y > r.y[0] - 0.3 && y < r.y[1] && z > r.z[0] && z < r.z[1]);
  /** The errand of somebody, while it is not done and its thing is not already in the hands. */
  const errandOf = (id) => scene.loads && scene.loads.list.find((d) => d.who === id && !d.done);

  function near(w) {
    if (on || w.ride) return null;
    const p = personNear(things.folk().filter(({ figure: f }) => !(f.heed && f.heed.kind === 'check') && !(f.duty && f.duty.busy)), w);
    return p && Math.abs(p.pos.y - w.y) < 0.6 && roomOf(p.pos.x, p.pos.y + 0.1, p.pos.z) === roomOf(w.x, w.y + 0.1, w.z) ? p : null;
  }
  function speak(line) { on.line = line; on.left = READ(line()); draw(); voice.narrate(line()); }
  function draw() {
    const { p, line } = on, card = crewCard(p.id);
    sheet.show('meet', t('ui.crew.kicker'), [h('h2', {}, card.title), h('p', { class: 'speech' }, line()), h('p', { class: 'note' }, t('talk.note'))],
      [sheet.btn(t('talk.more'), more, 'main', 'voice'), sheet.say(() => on ? on.line() : ''), sheet.btn(t('talk.about'), () => { const { id } = p; end(); sheet.about(id); }, '', 'person')], () => draw());
  }
  function open(p) {
    end();
    on = { p, line: () => '', left: 0 };
    checking.delete(p.figure);
    attend(p.figure);
    const d = errandOf(p.id);
    if (d) { goal = d; speak(() => t(`talk.errand.${d.id}.ask`)); } else more();
  }
  /** The next thing this person has to tell. */
  function more() {
    if (!on) return;
    const { figure, id } = on.p, lines = linesOf(figure.role), n = next.get(id) || 0;
    next.set(id, (n + 1) % lines.length);
    speak(() => linesOf(figure.role)[n]);
  }
  function end() {
    if (!on) return;
    release(on.p.figure);
    checking.add(on.p.figure);
    on = null;
    if (sheet.shown() === 'meet') sheet.close();
  }
  return {
    near, open, end,
    get busy() { return Boolean(on); }, get person() { return on ? on.p.id : null; }, get goal() { return goal; },
    /** What was lifted is what somebody waits for: the way leads there. */
    seek(d) { goal = d; },
    /** Somebody has got what was asked for: d of ../hands/loads.js. */
    given(d, p) {
      if (goal === d) goal = null;
      end();
      const { figure } = p;
      on = { p, line: () => '', left: 0, then: d };
      attend(figure);
      speak(() => t(`talk.errand.${d.id}.thanks`));
    },
    /** Where the player is wanted: { at, what } the thing, or who asked for it once it is in the hands. */
    get way() {
      if (!goal || goal.done) return null;
      const who = things.held === goal ? things.waits(goal) : null;
      return who ? { at: [who.pos.x, who.pos.y + 2.1, who.pos.z], person: who.id, thing: goal } : things.held === goal ? null : { at: [goal.at[0], goal.at[1] + 0.75, goal.at[2]], thing: goal };
    },
    /** Every drawn picture, before the walker moves. */
    frame(dt, input) {
      const w = director.walker;
      for (const f of [...checking]) { stepHeed(f, dt); if (!f.heed) checking.delete(f); }
      if (!on) return;
      const { p, then } = on, { figure } = p, T = scene.traffic;
      if (!w || !T || !T.people.includes(figure)) { dismiss(figure); on = null; if (sheet.shown() === 'meet') sheet.close(); return; }
      const x = figure.pos.x + T.origin[0], z = figure.pos.z + T.origin[1], dx = w.x - x, dz = w.z - z;
      if (sheet.shown() !== 'meet' || Math.hypot(dx, dz) > APART) {
        end();
        if (then) check(figure, Math.atan2(then.at[0] - x, then.at[2] - z), LOOK_OVER);
        return;
      }
      on.left -= dt;
      stepHeed(figure, dt, Math.atan2(dx, dz), voice.speaking || on.left > 0);
      if (!director.third && Math.hypot(input.forward, input.right) < 0.3 && !(on.looked > 1.1)) { // face to face, then the eyes are free
        on.looked = (on.looked || 0) + dt;
        w.yaw = turnTo(w.yaw, Math.atan2(dx, dz), dt, 3);
        w.pitch += (-0.03 - w.pitch) * (1 - Math.exp(-dt * 4));
      }
    },
    /** At once, because something else leads the people now. */
    stop() { for (const f of checking) dismiss(f); checking.clear(); if (on) { dismiss(on.p.figure); on = null; } },
    forget() { goal = null; },
    redraw: () => { if (on) draw(); },
  };
}
