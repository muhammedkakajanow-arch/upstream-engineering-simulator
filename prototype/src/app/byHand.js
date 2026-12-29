// Working at a machine with one's own hands (ROADMAP 1h.4): the learner stands in front of it, sees what is within
// reach, takes hold, and the part goes along with the hand. What a control does is decided by the lesson in
// src/ops as before; this only brings the hand there and passes the command on. ILLUSTRATIVE (Class C).
import { h, icon } from '../ui/dom.js';
import { t } from '../i18n/i18n.js';
import { answer, begin, busy, createHands, letGo, standFor, stepHands, withinReach } from '../hands/reach.js';
import { gripOf } from '../hands/grip.js';
import { HANDS, actionOf, actionsOf, beginAt, pointOf, wantedOf } from '../hands/points.js';
import { moduleById } from '../ops/index.js';
import { commandName, partName } from '../ops/training.js';
import { floorAt } from '../nav/navGrid.js';
import { HOTSPOTS } from '../learn/equipmentCatalogue.js';
import { turnTo } from '../people/acts.js';

const FAR = 4.2; // m: so far somebody goes by himself to a control that was tapped
const SOUND = { wheel: 'wheel', lever: 'lever', pull: 'lever', flap: 'flap', press: 'button', knob: 'button' };
/** Where one stands in front of a panel to work this control. */
const homeOf = (point, module, n) => (point.stand ? { x: point.stand[0], y: point.stand[1], z: point.stand[2] } : beginAt(module, point.place || n));
const itemTitle = (id) => HOTSPOTS.find((h) => h.id === id).title;
const flat = (a, b) => Math.hypot(a[0] - b.x, a[2] - b.z);
/** The view from behind while the hands work: this far round to the side and down, in radians. */
const BESIDE = 0.9, DOWN = -0.55;
/** A step on the way to a place, as a player would push the stick. */
export function steer(w, to, pace = 0.75) {
  const dx = to[0] - w.x, dz = to[2] - w.z, d = Math.hypot(dx, dz) || 1, k = Math.min(pace, d * 2.2) / d, s = Math.sin(w.yaw), c = Math.cos(w.yaw);
  return { forward: (-dx * s - dz * c) * k, right: (dx * c - dz * s) * k };
}
/** Is there floor all the way, without a step that has to be climbed? */
export function clearWay(grid, w, to) {
  const d = Math.hypot(to[0] - w.x, to[2] - w.z), n = Math.max(1, Math.ceil(d / 0.12));
  let y = w.y;
  for (let i = 1; i <= n; i++) { y = floorAt(grid, w.x + ((to[0] - w.x) * i) / n, w.z + ((to[2] - w.z) * i) / n, y); if (y === null) return false; }
  return Math.abs(y - w.y) < 0.5;
}
/** The way to a place at the same machine as a list of points: straight on, or some steps back, past what sticks out and up to it again; null: neither. from: level direction from the machine to the person. */
export function wayTo(grid, w, to, from) {
  if (clearWay(grid, w, to)) return [to];
  for (const back of [0.3, 0.6, 0.9]) {
    const off = [from[0] * back, 0, from[2] * back], a = [w.x + off[0], w.y, w.z + off[2]], b = to.map((v, i) => v + off[i]), at = (p) => ({ x: p[0], y: p[1], z: p[2] });
    if (clearWay(grid, w, a) && clearWay(grid, at(a), b) && clearWay(grid, at(b), to)) return [a, b, to];
  }
  return null;
}

export function createByHand({ scene, ambience, act, view, wanted, walking, say, touch, travel = (fn) => fn() }) {
  const bar = document.getElementById('handBar'), director = scene.director, H = createHands();
  let on = null; // { module, n }
  let held = null; // the lever that a hand stays on while the other one works or the eyes go elsewhere: { id, side }
  let go = null; // on the way to a control: { id, side, to, t, last, only: to go there and no more }
  let offer = [], goal = null, way = null, pick = null; // pick: the lever or knob in use; its buttons stay where they are, for the next notch
  let last = null; // the hand that worked last
  let behind = false; // the view was from behind when it was last looked after
  let drawn = null, list = [], calm = 0, eyes = null; // eyes: how the view was left when the hands were done, until the player looks somewhere
  const grip = (id) => list.find((g) => g.id === id), full = () => Boolean(scene.ops.carries);
  const label = (point, a) => a.label || commandName(moduleById(on.module), a.cmd);
  /** The words on the button of a control with one way to go. named: two of them side by side do the same to different things. */
  const wordsOf = (point, a, v) => { const x = label(point, a); return point.named ? nameOf(point, v, false) + ': ' + x[0].toLowerCase() + x.slice(1) : x; };
  /** Name of a control, with the state it is in. */
  function nameOf(point, v, state = true) {
    const c = v.controls.find((x) => (point.control ? x.id === point.control : point.named && x.actions.some((a) => a.cmd === point.cmd)));
    return c ? c.name + (state && c.valueText ? ' · ' + c.valueText : '') : commandName(moduleById(on.module), point.cmd);
  }
  /** The control that the next step of a guided lesson asks for; behind a closed flap that is the flap. */
  function goalOf(v) {
    const hint = wanted(), goal = hint && HANDS[on.module].points.find((p) => wantedOf(actionsOf(p, v.controls), hint));
    return goal ? (goal.behind && !v.machine[goal.behind] ? goal.opener : goal.id) : null;
  }

  function start(module, n) {
    on = { module, n };
    go = last = null;
    drawn = held = pick = eyes = null;
    letGo(H);
    list = scene.hands.list(module, n);
    const w = director.mode === 'walk' ? director.walker : null, at = beginAt(module, n);
    if (!w || Math.abs(w.y - at.y) > 0.3 || Math.hypot(w.x - at.x, w.z - at.z) > 1.6) director.enterWalk(at);
    if (HANDS[module].square) atPanel(at);
    walking();
    document.body.classList.add('by-hand');
  }
  /** To another place of the lesson, most of them too far off or behind too many rails to walk there for every step. */
  function hop(n) {
    if (!on || busy(H) || full()) return;
    const { module } = on;
    if (HANDS[module].walks) { use(HANDS[module].points.find((p) => (p.place || 0) === n).id, true); return; } // only some steps
    travel(() => {
      if (!on || on.module !== module) return;
      on.n = n;
      go = drawn = held = pick = eyes = null;
      const at = beginAt(module, n);
      director.enterWalk(at);
      atPanel(at);
      walking();
    });
  }
  const lower = () => { const { narrow = 0.17 } = HANDS[on.module]; return narrow; }; // above the buttons of a narrow screen
  /** The first look at a panel: straight at it, above the buttons of a narrow screen, or from behind over the shoulder. */
  function atPanel({ yaw, pitch }) {
    const w = director.walker;
    behind = director.third;
    if (w) Object.assign(w, behind ? { yaw: yaw - BESIDE, pitch: DOWN } : { yaw, pitch: pitch - (innerWidth < innerHeight * 0.8 ? lower() : 0) });
  }
  function stop() {
    if (!on) return;
    if (H.job) scene.hands.press(on.module, on.n, H.job.id, 0);
    Object.assign(H, createHands());
    on = go = held = null;
    offer = [];
    goal = way = null;
    bar.hidden = true;
    bar.replaceChildren();
    scene.hands.pose(null);
    document.body.classList.remove('by-hand');
  }

  /** Somebody wants to work a control: go there if need be, reach out. what: one of its actions, or none for the obvious one.
   *  Returns false when it cannot be done from here. */
  function use(id, only = false, what = null) {
    if (!on || go || busy(H) || full()) return false;
    const point = pointOf(on.module, id), g = grip(id), w = director.walker, v = view();
    if (!g || !w || !v) return false;
    if (!v.can.act && !only) { act(actionOf(point, v.controls) ? actionOf(point, v.controls).cmd : point.cmd); return false; } // the lesson says why not
    const all = actionsOf(point, v.controls), todo = what || wantedOf(all, wanted()) || (all.length > 1 ? all.find((a) => a.arg === 0) : all[0]);
    if (!all.length && !only) { say(t('ui.hands.notNow')); return false; }
    if (held && held.id === id && todo && !only) { // the hand is there already
      const r = act(todo.cmd, todo.arg), ok = Boolean(r && r.ok);
      ambience.hand(ok ? SOUND[point.how] : 'clunk');
      return ok;
    }
    pick = all.length > 1 || (v.controls.find((c) => c.id === point.control) || {}).kind === 'lever' ? id : null;
    if (!todo) only = true; // several ways to go: first go there and choose
    if (point.behind && !v.machine[point.behind] && !only) { say(t('ui.hands.covered')); ambience.hand('clunk'); return false; }
    const from = g.part.from, one = point.how !== 'wheel', side = one ? point.side : null, d = flat(g.at, w);
    // where the feet are is good enough, or a place an arm's length in front of the control
    const ahead = (w.x - g.at[0]) * from[0] + (w.z - g.at[2]) * from[2], beside = Math.abs((w.x - g.at[0]) * from[2] - (w.z - g.at[2]) * from[0]);
    let to = null, legs = null;
    const best = point.far || 0.5, def = HANDS[on.module], home = def.square ? homeOf(point, on.module, on.n) : null;
    if (home) {
      if (Math.hypot(w.x - home.x, w.z - home.z) > 0.12) to = [home.x, home.y, home.z];
      if (def.apart && !def.walks && (point.place || 0) !== nearest()) { hop(point.place || 0); return true; }
      if (to && (flat(to, w) > FAR || !(legs = wayTo(scene.nav, w, to, from)))) { say(t('ui.hands.closer')); return false; }
    } else if (!(d < best + 0.16 && ahead > best - 0.1 && beside < 0.3)) {
      to = [0, 0.06, -0.06, 0.12].map((more) => standFor(g.at, from, side, best + more)).find((p) => floorAt(scene.nav, p[0], p[2], w.y) !== null);
      if (!to || flat(to, w) > FAR || !clearWay(scene.nav, w, to)) { say(t('ui.hands.closer')); return false; }
    }
    if (held && (to || held.side === point.side || !one)) held = null;
    last = point.side;
    go = { id, side: point.side === undefined ? 1 : point.side, to: legs ? legs.shift() : to, legs, t: 0, last: Infinity, stuck: 0, only, todo };
    return true;
  }
  /** Number of the machine of this lesson that one stands at, or on the way to. */
  function nearest() {
    const w = director.walker, far = HANDS[on.module].machines.map((_, n) => { const b = beginAt(on.module, n); return Math.hypot(w.x - b.x, w.z - b.z); });
    return far.indexOf(Math.min(...far));
  }
  /** The place one works from now, or the one of a control: where, which way, how far down the eyes look. */
  const place = (point = null) => beginAt(on.module, !HANDS[on.module].apart ? on.n : point ? point.place || 0 : nearest());
  /** The other places to go to: the next one to either side along the row; from its end the next two. */
  function beside() {
    const { machines } = HANDS[on.module], row = machines.map((m, n) => ({ n, x: beginAt(on.module, n).x, name: m.name ? t(`ops.${on.module}.names.${m.name}`) : m.part ? partName(moduleById(on.module), m.part) : itemTitle(m.item) })).sort((a, b) => a.x - b.x);
    const at = row.findIndex((r) => r.n === nearest());
    return row.slice(Math.max(0, Math.min(at - 1, row.length - 3))).slice(0, 3).filter((r) => r.n !== nearest());
  }
  const facing = (g, w) => Math.atan2(-(g.at[0] - w.x), -(g.at[2] - w.z));

  function drawBar() {
    const v = view(), w = director.walker, idle = !go && !busy(H) && !full();
    if (idle && v && v.can.act) {
      offer = withinReach(list.map((g) => ({ id: g.id, at: g.at, weight: pointOf(on.module, g.id).weight })), w, { pitch: w.pitch, keep: offer[0] && offer[0].id }).filter((p) => {
        const point = pointOf(on.module, p.id), all = actionsOf(point, v.controls);
        return all.length && !all[0].idle && (!point.behind || v.machine[point.behind]) && (!point.only || v.machine[point.only]); // a tap on the control itself can still be tried
      });
    } else if (idle) offer = [];
    // the control that the lesson waits for comes first; out of reach, the button leads there
    goal = idle && v && v.can.act ? goalOf(v) : null;
    const first = (id) => { const i = offer.findIndex((p) => p.id === id); if (i > 0) offer.unshift(...offer.splice(i, 1)); return i; };
    if (pick) first(pick);
    const there = first(goal);
    way = goal && there < 0 ? goal : null;
    const hint = goal ? wanted() : null, now = idle ? offer.map((p) => { // nothing to choose while the hands are at work
      const point = pointOf(on.module, p.id), all = actionsOf(point, v.controls), best = p.id === goal ? wantedOf(all, hint) : null;
      return all.length > 1 ? { id: p.id, text: nameOf(point, v), words: Boolean(all[0].words), ways: all.map((a) => ({ sign: a.sign, way: a.words ? a.arg : a.sign, text: label(point, a), cmd: a.cmd, arg: a.arg, main: a === best })) } : all.length ? { id: p.id, text: wordsOf(point, all[0], v) } : null;
    }).filter(Boolean) : [];
    if (way) now.unshift({ id: way, way: true, text: t('ui.hands.goTo', { name: nameOf(pointOf(on.module, way), v, false) }) });
    now.splice((touch ? 3 : 4) - (HANDS[on.module].machines.length > 2 && HANDS[on.module].apart ? 1 : 0)); // two ways to go need room as well
    if (HANDS[on.module].square) { // the same buttons keep the same places
      const order = HANDS[on.module].points.map((p) => p.id), rank = (x) => (x.id === goal ? -2 : x.id === pick ? -1 : order.indexOf(x.id));
      now.sort((a, b) => rank(a) - rank(b));
    }
    if (HANDS[on.module].apart && idle && w && !(way && (pointOf(on.module, way).place || 0) !== nearest())) {
      for (const { n, name } of beside()) now.push({ id: 'place' + n, hop: n, text: t('ui.hands.goTo', { name }) }); // the way back and forth is always there
    }
    const waits = Boolean(v) && v.mode === 'guided' && !goal; // the step only asks for patience: no button stands out
    const key = JSON.stringify([now, waits]);
    if (key === drawn) return;
    drawn = key;
    bar.hidden = now.length === 0;
    bar.replaceChildren(...now.map((x, i, all) => (x.ways ? row(x, all.find((y) => y.ways)) : h('button', { type: 'button', class: 'act' + (i || waits ? '' : ' main'), data: { hand: x.id }, onclick: () => (x.hop === undefined ? use(x.id, Boolean(x.way)) : hop(x.hop)) }, i ? null : icon(x.way || x.hop !== undefined ? 'walk' : 'hand'), h('span', {}, x.text), i || touch ? null : h('kbd', {}, 'E')))));
  }
  /** A lever or a knob: its name with the place it is in, and a button for every way it can go. */
  const row = (x, first) => h('div', { class: 'way-row' + (x.id === goal ? ' main' : '') + (x.words ? ' words' : ''), role: 'group', 'aria-label': x.text, data: { row: x.id } }, h('span', {}, x.text),
    h('div', {}, x.ways.map((w, i) => h('button', { type: 'button', class: 'act' + (w.main ? ' main' : ''), 'aria-label': w.text, title: w.text, data: { hand: x.id, way: w.way }, onclick: () => use(x.id, false, w) }, w.sign, touch || x !== first ? null : h('kbd', {}, String(i + 1))))));

  /** Every drawn picture, before the walker moves. input: what the player asks of the feet; it is changed here. */
  function frame(dt, input) {
    if (!on || !director.walker) return;
    const w = director.walker, def = HANDS[on.module];
    list = scene.hands.list(on.module, on.n);
    if (def.square && behind !== director.third) atPanel(place());
    if (held && Math.hypot(input.forward, input.right) > 0.3) held = null;
    if (go) {
      const g = grip(go.id), wants = Math.hypot(input.forward, input.right) > 0.3;
      go.t += dt;
      if (wants) go = null; // the player goes somewhere else
      else {
        if (go.legs && go.legs.length && flat(go.to, w) < 0.12) Object.assign(go, { to: go.legs.shift(), t: 0, last: Infinity, stuck: 0 });
        const far = go.to ? flat(go.to, w) : 0;
        go.stuck = far < go.last - 0.002 ? 0 : go.stuck + dt;
        go.last = Math.min(go.last, far);
        if (far > 0.05 && go.stuck < 0.6 && go.t < 5) Object.assign(input, steer(w, go.to), { run: false });
        else if (go.only) {
          Object.assign(input, { forward: 0, right: 0, run: false });
          go.there = (go.there || 0) + dt;
          if (go.there > (HANDS[on.module].square ? 0.3 : 0.9) || (!director.third && Math.abs(Math.atan2(Math.sin(facing(g, w) - w.yaw), Math.cos(facing(g, w) - w.yaw))) < 0.08)) go = null;
        } else {
          const point = pointOf(on.module, go.id), a = go.todo;
          Object.assign(input, { forward: 0, right: 0, run: false });
          if (!a || flat(g.at, w) > 0.95) { say(t('ui.hands.closer')); go = null; } else { begin(H, { id: go.id, part: g.part, side: go.side, from: g.part.from, cmd: a.cmd, arg: a.arg, how: point.how }); go = null; }
        }
        if (go || busy(H)) turnView(w, g, dt);
      }
    }
    if (busy(H)) {
      const job = H.job, g = grip(job.id);
      Object.assign(input, { forward: 0, right: 0, run: false });
      if (H.phase === 'reach' || H.phase === 'close' || def.square) turnView(w, g, dt);
      const out = stepHands(H, dt, { value: g.value });
      if (out.event === 'contact') {
        const r = act(job.cmd, job.arg), ok = Boolean(r && r.ok);
        answer(H, ok);
        ambience.hand(ok || job.how === 'press' ? SOUND[job.how] : 'clunk');
      }
      if (job.how === 'press') scene.hands.press(on.module, on.n, job.id, out.pressed);
      if (H.phase === 'back' && H.ok && pointOf(on.module, job.id).keep) { held = { id: job.id, side: job.side }; Object.assign(H, createHands()); }
      scene.hands.pose({ pose: 'work', hands: withHeld(held && held.id === job.id ? [null, null] : out.hands), look: out.look, yaw: bodyYaw(def, g, w), moves: true });
      calm = 0.4;
      eyes = def.square ? { t: 1.2, job, pitch: w.pitch } : null;
    } else if (held) scene.hands.pose({ pose: 'work', hands: withHeld([null, null]), look: null, yaw: bodyYaw(def, grip(held.id), w), moves: true });
    else { calm -= dt; scene.hands.pose(calm > 0 ? { pose: 'idle', moves: true } : { pose: 'idle' }); }
    if (eyes && !busy(H)) { // the body rises again, and the view with it
      if (go || (eyes.t -= dt) < 0 || w.pitch !== eyes.pitch) eyes = null;
      else { turnView(w, grip(eyes.job.id), dt, eyes.job.side); eyes.pitch = w.pitch; }
    }
  }
  const bodyYaw = (def, g, w) => (def.square ? place(g.point).yaw : facing(g, w)) + Math.PI;
  /** The hand on the lever goes along with it, whatever the other one does. */
  function withHeld(hands) {
    if (!held) return hands;
    const g = grip(held.id), q = gripOf(g.part, g.value, { from: g.part.from, side: held.side });
    return hands.map((x, i) => x || q[i]);
  }
  /** The eyes follow the hands. The camera behind the player goes to the side of the working hand and looks down on it. */
  function turnView(w, g, dt, hand = go ? go.side : H.job && H.job.side) {
    if (full()) return; // both hands carry something: the lesson leads the eyes
    const third = director.third, side = hand === 0 ? -1 : 1, narrow = innerWidth < innerHeight * 0.8, { square, bend = 1.1, turn: most = 0.6 } = HANDS[on.module], ahead = place(g.point), turn = facing(g, w), level = g.point.pitch === undefined ? ahead.pitch : g.point.pitch;
    const to = square ? ahead.yaw + Math.atan2(Math.sin(turn - ahead.yaw), Math.cos(turn - ahead.yaw)) * (narrow ? most : 0.25) : turn;
    w.yaw = turnTo(w.yaw, to + (third ? BESIDE * side : 0), dt, 2.6);
    if (third) { w.pitch += (DOWN - w.pitch) * (1 - Math.exp(-dt * 5)); return; }
    // bending over a panel brings the eyes nearer to it: they look down more, so that it stays in the middle
    w.pitch += ((square ? Math.max(-1.35, level - (narrow ? lower() : 0) - Math.hypot(director.leaning[0], director.leaning[2]) * bend) : Math.atan2(g.at[1] - w.eyeY, Math.max(0.3, flat(g.at, w))) * 0.8) - w.pitch) * (1 - Math.exp(-dt * 5));
  }

  return {
    start, stop, use, frame, drawBar,
    best() { return way ? use(way, true) : offer.length ? use(offer[0].id) : false; },
    /** Digits work the lever or the knob that is offered first. */
    key(code) { const n = /^Digit([1-3])$/.exec(code), row = n && bar.querySelector('.way-row'), b = row && row.querySelectorAll('button')[n[1] - 1]; if (b) b.click(); return Boolean(b); },
    /** Names beside the controls: [[id, { at, text, focus }]]. */
    labels() {
      const v = view(), aim = goalOf(v), few = HANDS[on.module].square; // a panel full of controls: only what is offered and what the step is about
      return HANDS[on.module].points.filter((p) => (few ? p.id === aim || (offer[0] && p.id === offer[0].id) : !p.behind || v.machine[p.behind])).map((p) => { const g = grip(p.id), a = actionOf(p, v.controls); return g && a && [p.id, { at: g.at, text: nameOf(p, v), focus: p.id === aim }]; }).filter(Boolean);
    },
    /** The place at the machine where the player stands now. */
    /** On a narrow screen a drawing belongs to the right now, for the left hand is at work or was the last. */
    get left() { return Boolean(on && HANDS[on.module].aside && last === 0 && !director.third && innerWidth < innerHeight * 0.8); },
    get spot() { return on ? HANDS[on.module].machines[HANDS[on.module].apart ? nearest() : on.n] : null; },
    get on() { return Boolean(on); }, get busy() { return Boolean(go) || busy(H) || full(); }, get state() { return { on, held: held && held.id, go: go && go.id, phase: H.phase, id: H.job && H.job.id, offer: offer.map((p) => p.id), goal }; },
  };
}
