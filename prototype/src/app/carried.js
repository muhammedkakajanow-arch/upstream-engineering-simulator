// Working with things one takes and carries (ROADMAP 1h.4): the control unit of the crane on its strap and a radio, out
// of a cabinet and back into it. The levers stay where they are put, so one can walk and look while the crane moves.
// What a lever does is decided by the lesson in src/ops as before; a radio call is the same command as the button on
// the screen, said to the people at the load. ILLUSTRATIVE (Class C): no product, no reach of a signal, no standard phrases.
import { h, icon } from '../ui/dom.js';
import { t } from '../i18n/i18n.js';
import { CARRY, atCabinet, beginJob, createKit, kitHands, stepKit, thingFor } from '../hands/carry.js';
import { turnTo } from '../people/acts.js';
import { clearWay, steer } from './byHand.js';

const FAR = 9; // m: so far somebody goes back to the cabinet by himself
const BESIDE = 0.9, DOWN = -0.5; // the view from behind while things are taken, as in ./byHand.js
const LOOK_AT_UNIT = -1.02; // a glance at the unit after it was taken
/** The view goes along with the hook when it leaves the middle of the picture by more than this (rad); not for a while (s) after the player looked around. */
const FOLLOW = { yaw: 0.08, pitch: 0.08, wait: 4 };
const over = (v, free) => Math.sign(v) * Math.max(0, Math.abs(v) - free);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const say2 = (key, p) => t('ui.hands.' + key, p);
/** Keys on a computer, in the order of the levers. */
const KEYS = { Digit1: ['slew', -1], Digit2: ['slew', 1], Digit3: ['boom', -1], Digit4: ['boom', 1], Digit5: ['hoist', -1], Digit6: ['hoist', 1] };
const KEY_OF = Object.fromEntries(Object.entries(KEYS).map(([k, [id, arg]]) => [id + arg, k.slice(-1)]));

export function createCarried({ scene, ambience, act, view, wanted, walking, say, speak, touch }) {
  const bar = document.getElementById('handBar'), director = scene.director;
  let on = null, def = null, kit = createKit(), go = null; // go: on the way to the cabinet, and what to do there
  let lever = 'hoist', radioOpen = false, drawn = null, parts = [], glance = 0, aside = false, told = false, warned = false, eyes = null, clear = { yaw: 0, pitch: 0 }, offer = { goal: null };
  const spot = () => ({ ...def.begin });
  const control = (v, cmd) => v.controls.find((c) => c.enabled !== false && c.actions.some((a) => a.cmd === cmd));
  const near = () => atCabinet(on.module, director.walker);

  function start(module) {
    on = { module, n: 0 };
    def = CARRY[module];
    kit = createKit();
    go = null;
    drawn = null;
    radioOpen = told = warned = aside = false;
    glance = 0;
    eyes = null;
    const w = director.mode === 'walk' ? director.walker : null;
    if (!w || Math.abs(w.y - def.begin.y) > 0.3 || flat(w, def.begin) > def.near) director.enterWalk({ ...spot(), faceItem: true });
    walking();
    document.body.classList.add('by-hand', 'carrying');
  }
  function stop() {
    if (!on) return;
    on = go = null;
    kit = createKit();
    bar.hidden = true;
    bar.replaceChildren();
    bar.classList.remove('remote');
    if (scene.hands && scene.hands.carries) scene.hands.pose(null);
    document.body.classList.remove('by-hand', 'carrying');
  }

  // ------------------------------------------------------------ what one can do
  /** Goes to the cabinet if need be, then does the job there. */
  function there(job) {
    const w = director.walker, to = def.begin;
    if (go || kit.job) return false;
    if (flat(w, to) > 0.4 && (flat(w, to) > FAR || !clearWay(scene.nav, w, [to.x, to.y, to.z]))) { say(say2('closer')); return false; }
    go = { job, to, t: 0, last: Infinity, stuck: 0 };
    aside = false;
    return true;
  }
  const take = (thing) => there({ kind: 'take', thing });
  function giveBack() {
    const m = view().machine;
    if (m.at === 'hook') { say(say2('hangs')); ambience.hand('clunk'); return false; }
    if (!m.still) act('halt');
    return there({ kind: 'back' });
  }
  /** A lever goes to the side that was asked for; the side where it already is brings it back to the middle. */
  function push(id, arg) {
    if (!kit.unit) return false;
    if (overhead()) { warn(); return false; }
    const now = view().machine[def.levers[id]], r = act(id, now === arg ? 0 : arg), ok = Boolean(r && r.ok);
    lever = id === 'slew' ? lever : id;
    ambience.hand(ok ? 'lever' : 'clunk');
    return ok;
  }
  /** Stop and speed: a finger goes there. While the hand is somewhere else the stop still counts at once. */
  function press(id, cmd) {
    if (!kit.unit) return false;
    if (beginJob(kit, { kind: 'press', id, cmd })) return true;
    if (cmd === 'halt') { act('halt'); ambience.hand('button'); }
    return cmd === 'halt';
  }
  function call(cmd, arg) {
    if (!beginJob(kit, { kind: 'speak', cmd, arg })) return false;
    radioOpen = !kit.unit;
    return true;
  }
  const overhead = () => { const T = scene.traffic, w = director.walker; return Boolean(T && w && T.bodies.above(w.x, w.y, w.z)); };
  const warn = () => { say(say2('under')); ambience.hand('clunk'); };
  function use(id) {
    if (!on || !view()) return false;
    if (id === 'unit' || id === 'radio') return (id === 'unit' ? !kit.unit : kit.radio === 'home') ? take(id) : false;
    return false;
  }

  // ------------------------------------------------------------ the unit on the screen: the same levers, big enough for a finger
  const button = (data, cls, onclick, children) => h('button', { type: 'button', class: 'act' + (cls ? ' ' + cls : ''), data, onclick }, ...children);
  const digit = (id, arg) => (touch ? null : h('kbd', {}, KEY_OF[id + arg]));
  function build(shape) {
    parts = [];
    const live = (el, update) => { parts.push({ el, update }); return el; };
    const row = (id, name, ...els) => h('div', { class: 'rm-row', data: { row: id } }, h('span', {}, name), ...els);
    const out = [];
    const first = shape.first.map((x) => button({ hand: x.id }, x.main ? 'main' : '', () => (x.id === 'back' ? giveBack() : take(x.id)), [x.id === 'back' ? null : icon('hand'), h('span', {}, x.text)]));
    if (shape.panel && first.length > 1) out.push(h('div', { class: 'rm-row two' }, ...first)); else out.push(...first);
    if (shape.panel === 'unit') {
      for (const id of Object.keys(def.levers)) {
        const c = control(view(), id);
        if (!c) continue;
        out.push(row(id, c.name, ...c.actions.filter((a) => a.arg).map((a) => live(button({ lever: id, arg: a.arg }, '', () => push(id, a.arg), [h('span', {}, a.label), digit(id, a.arg)]), (v, hint, el) => {
          const now = v.machine[def.levers[id]] || 0;
          el.setAttribute('aria-pressed', String(now === a.arg));
          el.classList.toggle('hint', Boolean(hint && hint.cmd === id && (hint.arg === a.arg || (hint.arg === 0 && now === a.arg))));
        }))));
      }
      const c = shape.speed && control(view(), 'goFast') || shape.speed && control(view(), 'goSlow');
      if (c) out.push(row('speed', c.name, ...[['goSlow', 'off'], ['goFast', 'on']].map(([cmd, k]) => live(button({ press: cmd }, '', () => press('speed', cmd), [h('span', {}, t('ops.' + on.module + '.states.speed.' + k))]), (v, hint, el) => {
        el.setAttribute('aria-pressed', String(Boolean(v.machine.fast) === (cmd === 'goFast')));
        el.classList.toggle('hint', Boolean(hint && hint.cmd === cmd));
      }))));
      out.push(h('div', { class: 'rm-row two' }, button({ press: 'halt' }, 'stop', () => press('stop', 'halt'), [h('span', {}, say2('stop')), touch ? null : h('kbd', {}, t('ui.hands.space'))]),
        shape.radio ? live(button({ open: 'radio' }, '', () => { radioOpen = true; drawn = null; }, [icon('voice'), h('span', {}, say2('radio'))]), (v, hint, el) => el.classList.toggle('hint', Boolean(hint && thingFor(on.module, hint.cmd) === 'radio'))) : null));
    } else if (shape.panel === 'radio') {
      out.push(h('p', { class: 'rm-t' }, say2('call')));
      for (const c of shape.calls) out.push(live(button({ call: c.cmd, ...(c.arg === undefined ? {} : { arg: c.arg }) }, '', () => call(c.cmd, c.arg), [h('span', {}, c.text)]), (v, hint, el) => el.classList.toggle('hint', Boolean(hint && hint.cmd === c.cmd && (hint.arg === undefined || hint.arg === c.arg)))));
      if (shape.levers) out.push(live(button({ open: 'unit' }, '', () => { radioOpen = false; drawn = null; }, [icon('prev'), h('span', {}, say2('toLevers'))]), (v, hint, el) => el.classList.toggle('hint', Boolean(hint && thingFor(on.module, hint.cmd) === 'unit'))));
    }
    bar.classList.toggle('remote', Boolean(shape.panel));
    bar.classList.toggle('calls', shape.panel === 'radio');
    bar.replaceChildren(...out);
    bar.hidden = out.length === 0;
    document.body.style.setProperty('--bar-h', bar.offsetHeight + 'px'); // what is said stands above it
  }
  /** What can be said now: { cmd, arg, text }. */
  function calls(v) {
    const out = [];
    for (const c of v.controls) for (const a of c.actions) if (c.enabled !== false && def.radio.includes(a.cmd) && !a.active) out.push({ cmd: a.cmd, arg: a.arg, text: a.cmd === 'choose' ? say2('choose', { name: a.label }) : a.label });
    return out;
  }
  function drawBar() {
    const v = view();
    if (!v || !on) return;
    const free = !go && !kit.job, can = v.can.act, hint = can ? wanted() : null, goal = hint && hint.cmd ? thingFor(on.module, hint.cmd) : null;
    const has = { unit: kit.unit, radio: kit.radio !== 'home' }, close = near();
    // what the lesson needs comes first; without a lesson that asks, the unit
    const missing = ['unit', 'radio'].filter((k) => !has[k] && (k !== 'radio' || v.controls.some((c) => c.actions.some((a) => def.radio.includes(a.cmd))))), first = goal && !has[goal] ? goal : null;
    offer = { goal: first };
    const top = !free || !can ? [] : first ? [first] : close ? missing : has.unit || has.radio ? [] : ['unit'];
    const shape = {
      first: top.map((id) => ({ id, main: id === first || !(has.unit || has.radio), text: (close ? '' : say2('goTo', { name: say2('cabinet') }) + ' · ') + say2(id === 'unit' ? 'takeUnit' : 'takeRadio') })),
      panel: !can ? null : has.radio && (radioOpen || !has.unit) ? 'radio' : has.unit ? 'unit' : null,
      radio: has.radio, speed: Boolean(control(v, 'goFast') || control(v, 'goSlow')), levers: has.unit,
    };
    shape.calls = shape.panel === 'radio' ? calls(v) : [];
    if (free && can && close && (has.unit || has.radio) && !first) shape.first.push({ id: 'back', text: say2('putBack') });
    if (shape.panel) shape.first = shape.first.slice(0, 1).concat(shape.first.filter((x, i) => i && x.id === 'back')); // room for the levers
    const key = JSON.stringify([shape, v.controls.map((c) => c.id + c.name)]);
    if (key !== drawn) { drawn = key; build(shape); }
    for (const p of parts) p.update(v, hint, p.el);
    look();
  }

  // ------------------------------------------------------------ every picture
  function frame(dt, input) {
    if (!on || !director.walker || !scene.hands || !scene.hands.carries) return;
    const w = director.walker, C = scene.hands, v = view();
    if (kit.unit) input.run = false;
    if (go) {
      go.t += dt;
      const far = flat(w, go.to);
      if (Math.hypot(input.forward, input.right) > 0.3) go = null; // the player goes somewhere else
      else {
        go.stuck = far < go.last - 0.002 ? 0 : go.stuck + dt;
        go.last = Math.min(go.last, far);
        if (far > 0.05 && go.stuck < 0.6 && go.t < 9) Object.assign(input, steer(w, [go.to.x, 0, go.to.z]), { run: false });
        else {
          Object.assign(input, { forward: 0, right: 0, run: false });
          if (!go.job) glance = 1.2;
          else if (far > 0.6) say(say2('closer'));
          else beginJob(kit, go.job);
          go = null;
        }
      }
    }
    const atWork = kit.job && (kit.job.kind === 'take' || kit.job.kind === 'back'), out = stepKit(kit, dt);
    if ((go && go.job) || atWork) turnView(w, out.hands === 'radio' ? 'radio' : 'unit', dt);
    if (atWork) Object.assign(input, { forward: 0, right: 0, run: false });
    for (const e of out.events) {
      if (e === 'took' || e === 'put') ambience.hand('flap');
      if (e === 'took' && out.job.thing === 'unit') { glance = 1; radioOpen = false; }
      if (e === 'sent' && out.job.kind === 'press') { const r = act(out.job.cmd); ambience.hand(r && r.ok ? 'button' : 'clunk'); }
      if (e === 'sent' && out.job.kind === 'speak') {
        const text = say2('phrases.' + out.job.cmd, out.job.arg ? { name: t('ops.' + on.module + '.states.load.' + out.job.arg) } : undefined);
        ambience.hand('radio');
        say(say2('said', { text }));
        speak(text);
        act(out.job.cmd, out.job.arg);
      }
      if (e === 'done' && out.job.kind === 'take' && kit.unit) aside = true;
      if (e === 'done' && kit.unit && !told) { told = true; say(say2('latched')); }
    }
    // nobody works a crane from below its load
    const below = kit.unit && overhead();
    if (below && !warned) { warn(); if (v && v.can.act && !v.machine.still) act('halt'); }
    warned = below;
    if (Math.hypot(input.forward, input.right) > 0.3 && !go) { glance = 0; aside = false; } // the player walks by himself
    const up = go ? !go.job : !aside;
    if ((glance > 0 || up && go) && !kit.job && !(go && go.job)) { // first at the unit, then beside the cabinet and at the hook
      const hook = up && toHook(w);
      glance -= dt;
      if (hook) w.yaw = turnTo(w.yaw, hook[0], dt, 2.2);
      w.pitch += ((hook ? hook[1] : director.third ? DOWN : LOOK_AT_UNIT) - w.pitch) * (1 - Math.exp(-dt * 4));
    }
    follow(w, dt, kit.unit && !go && !kit.job && !aside && glance <= 0 && v && !v.machine.still && Math.hypot(input.forward, input.right) < 0.05);
    if (aside && glance <= 0 && !go && !kit.job) { aside = false; if (flat(w, def.outlook) > 0.4 && clearWay(scene.nav, w, [def.outlook.x, def.outlook.y, def.outlook.z])) go = { job: null, to: def.outlook, t: 0, last: Infinity, stuck: 0 }; else glance = 1.2; }
    const m = v ? v.machine : {}, levers = { slew: m.slewLever || 0, boom: m.boomLever || 0, hoist: m.hoistLever || 0, fast: Boolean(m.fast), stop: out.hands === 'stop' };
    const q = kitHands(kit, out.hands, { levers, lever, grips: (id) => { const g = C.grips(id); return g && g.hands; } });
    const g = atWork ? C.grips(out.hands === 'radio' ? 'radio' : 'unit') : null;
    C.pose({ pose: atWork ? 'work' : 'idle', ...q, look: g ? g.at : null, yaw: atWork ? def.begin.yaw + Math.PI : undefined, moves: Boolean(kit.job), unit: kit.unit, radio: kit.radio, levers });
  }
  /** Where to look so that the hook, or what hangs on it, stands in the free part of the picture: [yaw, pitch]. */
  function toHook(w) {
    const v = view(), q = scene.ops.anchor(on.module, v && v.machine.slung ? 'load' : 'hook');
    return q && [Math.atan2(-(q[0] - w.x), -(q[2] - w.z)) + clear.yaw, Math.max(-1, Math.atan2(q[1] - w.eyeY, Math.hypot(q[0] - w.x, q[2] - w.z)) + clear.pitch)];
  }
  /** The free part lies between the lines of the lesson and the panel, beside or above it; as angles from the middle of the picture. */
  function look() {
    const box = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.getBoundingClientRect() : null; }, W = window.innerWidth, H = window.innerHeight;
    const panel = box('handBar'), hud = box('taskHud'), dock = box('dock'), k = Math.tan((director.controls.object.fov * Math.PI) / 360) / (H / 2);
    if (!panel || !panel.width) return;
    const wide = panel.left > W * 0.45, x = wide ? panel.left / 2 : W / 2, y = ((hud ? hud.bottom : 0) + (wide ? (dock && dock.height ? dock.top : H) : panel.top)) / 2;
    clear.yaw = Math.atan((x - W / 2) * k);
    clear.pitch = Math.atan((y - H / 2) * k);
  }
  /** Who works the levers looks at the hook. Both thumbs are busy on a phone, so the view follows by itself. */
  function follow(w, dt, now) {
    if (!eyes) eyes = { yaw: w.yaw, pitch: w.pitch, wait: 0 };
    eyes.wait = Math.abs(w.yaw - eyes.yaw) + Math.abs(w.pitch - eyes.pitch) > 1e-4 && now ? FOLLOW.wait : Math.max(0, eyes.wait - dt);
    const to = now && !eyes.wait && toHook(w), k = 1 - Math.exp(-dt * 1.2);
    if (to) {
      w.yaw += over(Math.atan2(Math.sin(to[0] - w.yaw), Math.cos(to[0] - w.yaw)), FOLLOW.yaw) * k;
      w.pitch += over(to[1] - w.pitch, FOLLOW.pitch) * k;
    }
    eyes.yaw = w.yaw;
    eyes.pitch = w.pitch;
  }
  /** The eyes go to what is taken; the camera behind the player looks from the side. */
  function turnView(w, thing, dt) {
    const third = director.third, g = scene.hands.grips(thing);
    w.yaw = turnTo(w.yaw, def.begin.yaw + (third ? BESIDE : 0), dt, 2.6);
    const want = third || !g ? DOWN : Math.atan2(g.at[1] - w.eyeY, Math.max(0.3, Math.hypot(g.at[0] - w.x, g.at[2] - w.z))) * 0.8;
    w.pitch += (want - w.pitch) * (1 - Math.exp(-dt * 5));
  }

  return {
    start, stop, use, frame, drawBar,
    /** The first button of the bar. */
    best() { const b = bar.querySelector('button.main, button[data-hand]:not([data-hand=back])'); if (b) b.click(); return Boolean(b); },
    key(code) {
      if (KEYS[code]) { if (kit.unit) push(...KEYS[code]); return kit.unit; }
      if (code === 'Space' && kit.unit) { press('stop', 'halt'); return true; }
      if (code === 'KeyR' && kit.unit && kit.radio !== 'home') { radioOpen = !radioOpen; drawn = null; return true; }
      return false;
    },
    /** Names in the picture: the things in the cabinet, and what the step is about. */
    labels() {
      const v = view(), out = [], C = scene.hands;
      if (!C || !C.carries || !v) return out;
      for (const id of ['unit', 'radio']) if ((id === 'unit' ? !kit.unit : kit.radio === 'home') && !kit.job) { const g = C.grips(id); if (g && flat(director.walker, def.begin) < 6) out.push([id, { at: g.at, text: say2(id === 'unit' ? 'unit' : 'radio'), focus: offer.goal === id }]); }
      const at = v.focus && scene.ops.anchor(v.module, v.focus);
      if (at) out.push(['part:' + v.focus, { at, text: t('ops.' + v.module + '.parts.' + v.focus + '.name'), focus: offer.goal === null }]);
      return out;
    },
    get on() { return Boolean(on); }, get busy() { return Boolean(go || kit.job); }, get state() { return { on, go: go && (go.job ? go.job.kind : 'aside'), kit: { unit: kit.unit, radio: kit.radio, job: kit.job && kit.job.kind }, goal: offer.goal, radioOpen, near: Boolean(on && director.walker && near()) }; },
  };
}
