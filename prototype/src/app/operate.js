// Sitting at the controls of a machine in the onshore field (ROADMAP 1k): the field pickup, the mobile crane, the
// slickline unit, the coiled tubing unit and the workover rig. One way for all five (../ops/operate.js): walk up to
// the door, climb in, the view is the operator's own from the seat or the platform, the panel shows only the controls
// and instruments of that machine, get out and walk on. The states of the machines move the real models
// (../scene/fieldOps.js, ../scene/intervention.js). Touch first: big buttons, held ones work while the finger stays.
//
// ILLUSTRATIVE (Class C): a training model of such controls (see ../ops/units/), not an operating procedure.
import { h } from '../ui/dom.js';
import { t } from '../i18n/i18n.js';
import { createOperator, enter, leave, pause, press, release, readout, restartSteps, seated, stepOperator, emergency } from '../ops/operate.js';
import { dispatch } from '../ops/machine.js';
import { pickupUnit, craneUnit, slicklineUnit, ctuUnit, workoverUnit } from '../ops/units/index.js';
import { CRANE_LOADS } from '../ops/units/crane.js';
import { CONTAINER_AT, CRANE_AT, LIGHT_TOWER_AT, LOADS_AT, PICKUP_START, SET_DOWN, SLICKLINE_BOTTOM, STATIONS, STATION_ORDER, toWorld, walkerYaw } from '../scene/fieldOpsLayout.js';
import { openGround, nearestFloor } from '../nav/navGrid.js';
import { WELLS } from '../scene/productionLayout.js';
import { CT_CAB_LIFT } from '../scene/intervention.js';
import { overlap } from '../nav/bodies.js';

const T = (k, p) => t('fieldops.' + k, p);
/** Points of the outline of the pickup, in its frame: front and rear corners, the sides. */
const PICKUP_EDGE = [[3.0, 0.95], [3.0, -0.95], [3.05, 0], [-3.1, 0.95], [-3.1, -0.95], [-3.15, 0], [1.5, 0.98], [1.5, -0.98], [-1.5, 0.98], [-1.5, -0.98], [0, 0.98], [0, -0.98]];
const KEY_LABEL = (code) => (code ? code.replace(/^Key|^Digit/, '').replace('Space', '␣') : '');

/** Top of what stands on the yard at (x, z), for the crane (the loads themselves are in its model). */
function yardTop(x, z) {
  let top = 0;
  const box = (cx, cz, hx, hz, y) => { if (Math.abs(x - cx) <= hx && Math.abs(z - cz) <= hz) top = Math.max(top, y); };
  box(CONTAINER_AT[0], CONTAINER_AT[1], 3.05, 1.22, 2.6);
  box(SET_DOWN[0], SET_DOWN[1], 1.5, 1.1, 0.16);
  box(LIGHT_TOWER_AT[0], LIGHT_TOWER_AT[1], 1.1, 0.65, 1.1);
  box(-140.2, 97.25, 0.35, 6.5, 0.8); // the barrier blocks along the west edge
  return top;
}

export function createOperate({ scene, director, toast = () => {}, fade = (f) => f(), onChange = () => {} }) {
  const world = () => (scene && scene.fieldOps && scene.fieldOps.site) || null;
  const iv = () => (scene && scene.intervention && scene.intervention.site) || null;
  const ops = {};
  let me = null; // the station one sits at: { id, op }
  let scenarioWas = null;
  let panel = null;
  let shown = ''; // what the panel was built for
  let full = false; // all control groups, or the main ones (phone in portrait)

  function blocked(s) {
    const g = scene.nav, bodies = scene.traffic && scene.traffic.bodies, c = Math.cos(s.yaw), n = Math.sin(s.yaw);
    for (const [lx, lz] of PICKUP_EDGE) {
      const x = s.x + lx * c + lz * n, z = s.z - lx * n + lz * c;
      if (g && x >= g.minX && z >= g.minZ && x < g.minX + g.nx * g.cell && z < g.minZ + g.nz * g.cell) { if (!openGround(g, x, z)) return true; continue; }
      if (g && g.solidAt && g.solidAt(x, z)) return true; // fences, walls and equipment of the field (1l)
      if (bodies) for (const b of bodies) if (b.id !== 'player' && !String(b.id).startsWith('fo_pickup') && b.y < 1.2 && overlap(b, x, z, 0.05)) return true;
    }
    return false;
  }
  function build() {
    ops.pickup = createOperator(pickupUnit, { x: PICKUP_START[0], z: PICKUP_START[1], yaw: PICKUP_START[2] }, {
      before: (s) => ({ x: s.x, z: s.z, yaw: s.yaw }),
      after: (m, was) => { if ((m.s.x !== was.x || m.s.z !== was.z) && blocked(m.s)) dispatch(m, 'bump', was); },
    });
    const loads = CRANE_LOADS.map((l) => ({ ...l, x: LOADS_AT[l.id][0], y: 0, z: LOADS_AT[l.id][1], yaw: LOADS_AT[l.id][2] }));
    ops.crane = createOperator(craneUnit({ base: { x: CRANE_AT[0], z: CRANE_AT[1], yaw: CRANE_AT[2] }, loads, groundAt: yardTop }));
    ops.workover = createOperator(workoverUnit);
    freshWellUnits();
  }
  /** A new rig-up: the slickline toolstring and the coiled tubing start at the surface of the well of the job. */
  function freshWellUnits() {
    const sc = iv() ? iv().scenario : null;
    scenarioWas = sc;
    if (!me || me.id !== 'slickline') ops.slickline = createOperator(slicklineUnit, { bottom: SLICKLINE_BOTTOM[sc] || 900 });
    if (!me || me.id !== 'ctu') ops.ctu = createOperator(ctuUnit);
    if (iv()) { iv().operate('sl', null); iv().operate('ct', null); }
  }
  const atWell = (id) => { const sc = iv() && iv().scenario; return id === 'slickline' ? /^sl-/.test(sc || '') : id === 'ctu' ? sc === 'ct-p3' : true; };

  // ------------------------------------------------------------ where one can climb in
  function stationOf(id) {
    const w = world(), d = STATIONS[id];
    if (!w) return null;
    const other = !w.models[d.model] && iv() ? iv().models[d.model] && iv().models[d.model].scene : null;
    const s = w.station(id, other);
    if (s && id === 'ctu' && atWell('ctu')) s.eye[1] += CT_CAB_LIFT; // the cab is raised at a well
    return s;
  }
  /** The station whose door is in front of the walker, or null. */
  function near(walker) {
    if (!walker || walker.ride || !world()) return null;
    let best = null;
    for (const id of STATION_ORDER) {
      if (id === 'workover' && world().info.workover !== 'well') continue;
      const s = stationOf(id);
      if (!s) continue;
      const d = Math.hypot(walker.x - s.door[0], walker.z - s.door[2]);
      if (d < s.reach && Math.abs(walker.y - s.door[1]) < 1.2 && (!best || d < best.d)) best = { id, d };
    }
    return best;
  }

  // ------------------------------------------------------------ in the seat
  /** Where the operator of a unit looks while working, in the world, or null to look along the station. */
  const WORK = { ctu: ['ct_injector', 1.2], slickline: ['sl_pce', 1.5] };
  function aimOf(id) {
    if (id === 'workover') { const w = world(), wh = WELLS.esp; return w && w.info.workover === 'well' ? [wh[0], wh[1] + 3.2, wh[2]] : null; }
    const k = WORK[id], m = k && iv() && iv().models[k[0]];
    if (!m || !atWell(id)) return null;
    const p = m.scene.getWorldPosition(new m.scene.position.constructor());
    return [p.x, p.y + k[1], p.z];
  }
  function seatRide(id) {
    const op = ops[id];
    let base = null;
    return {
      seat: true, arm: 0, rungs: 0, station: id,
      step() {
        const s = stationOf(id), w = director.walker;
        if (!s || !w) return;
        const at = aimOf(id);
        let yaw = walkerYaw(s.yaw, s.look), pitch = s.pitch;
        if (at) { // face the work: the injector, the lubricator, the well
          const dx = at[0] - s.eye[0], dz = at[2] - s.eye[2], far = Math.hypot(dx, dz);
          if (far > 0.5) { yaw = Math.atan2(-dx, -dz); pitch = Math.max(-0.5, Math.min(0.7, Math.atan2(at[1] - s.eye[1], far))) + s.pitch; }
        }
        if (base === null) { w.yaw = yaw; w.pitch = pitch; }
        else { let rel = w.yaw - base; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); w.yaw = yaw + Math.max(-2.4, Math.min(2.4, rel)); }
        base = yaw;
        // climbing in: from the door up to the seat in ENTER_S; climbing out the other way
        const k = op.state === 'entering' ? Math.min(1, op.t / 0.9) : op.state === 'exiting' ? 1 - Math.min(1, op.t / 0.7) : 1;
        const e = k * k * (3 - 2 * k), from = [s.door[0], s.door[1] + 1.68, s.door[2]];
        const x = from[0] + (s.eye[0] - from[0]) * e, y = from[1] + (s.eye[1] - from[1]) * e, z = from[2] + (s.eye[2] - from[2]) * e;
        w.x = x; w.z = z; w.eyeY = y; w.y = y - 1.68; w.vx = w.vz = 0; w.moving = false;
      },
    };
  }
  function sitDown(id) {
    const w = director && director.walker;
    if (!w || w.ride || me || !ops[id] || !enter(ops[id])) return false;
    me = { id, op: ops[id] };
    w.ride = seatRide(id);
    document.body.classList.add('at-controls');
    shown = '';
    draw();
    onChange(id);
    if (!atWell(id)) toast(T('hud.rigUp'));
    else toast(T('hud.look'));
    return true;
  }
  function getUp(now = false) {
    if (!me) return false;
    const { id, op } = me;
    leave(op);
    const out = () => {
      const w = director.walker, s = stationOf(id);
      if (w && s) {
        const g = scene.nav, spot = (g && nearestFloor(g, s.door[0], s.door[2], s.door[1], 3, 1.2)) || s.door;
        w.x = spot[0]; w.y = spot[1]; w.z = spot[2]; w.eyeY = spot[1] + 1.68;
      }
      if (w) w.ride = null;
      op.state = 'idle';
      me = null;
      document.body.classList.remove('at-controls');
      if (panel) panel.hidden = true;
      onChange(null);
    };
    if (now) out(); else setTimeout(out, 720);
    return true;
  }

  // ------------------------------------------------------------ the panel
  function ensurePanel() {
    if (panel) return panel;
    panel = h('div', { id: 'opHud', class: 'op-hud', role: 'region', hidden: true });
    document.body.append(panel);
    return panel;
  }
  function control(id, c) {
    const label = T(`controls.${id}.${c.id}`), key = KEY_LABEL(c.key);
    const b = h('button', { type: 'button', class: 'op-btn' + (c.danger ? ' danger' : '') + (c.kind === 'hold' ? ' hold' : ''), data: { control: c.id } },
      h('span', { class: 'op-label' }, label), key ? h('kbd', {}, key) : null);
    if (c.kind === 'hold') {
      const up = (e) => { if (me) release(me.op, c.id); b.classList.remove('down'); if (e && b.hasPointerCapture && e.pointerId !== undefined && b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!me) return; b.setPointerCapture(e.pointerId); b.classList.add('down'); said(press(me.op, c.id)); });
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('lostpointercapture', () => { if (me && me.op.held.has(c.id)) release(me.op, c.id); b.classList.remove('down'); });
    } else b.addEventListener('click', () => { if (me) said(press(me.op, c.id)); });
    return b;
  }
  function said(r) { if (r && !r.ok && r.key) toast(T('hud.refused', { why: T('reject.' + r.key) })); }
  function build_panel() {
    const { id, op } = me, unit = op.unit;
    const groups = [];
    for (const c of unit.controls) { let g = groups.find((x) => x.id === c.group); if (!g) groups.push((g = { id: c.group, list: [] })); g.list.push(c); }
    const p = ensurePanel();
    p.dataset.unit = id;
    p.replaceChildren(...[
      h('div', { class: 'op-top' },
        h('div', { class: 'op-title' }, h('b', {}, T('names.' + id)), h('span', { class: 'op-state', data: { ref: 'state' } })),
        h('button', { type: 'button', class: 'op-exit', onclick: () => getUp() }, h('span', {}, T('hud.exit')), h('kbd', {}, 'Esc'))),
      h('div', { class: 'op-gauges', data: { ref: 'gauges' } }, unit.gauges.map((g) => h('div', { class: 'op-gauge', data: { gauge: g.id } }, h('small', {}, T(`gauges.${id}.${g.id}`)), h('b', {}), h('i', {})))),
      h('div', { class: 'op-warn', data: { ref: 'warn' }, role: 'status', 'aria-live': 'polite' }),
      id === 'slickline' || id === 'ctu' ? h('div', { class: 'op-well', data: { ref: 'well' } }, h('i', {}), h('span', {})) : null,
      h('div', { class: 'op-step', data: { ref: 'step' } }),
      h('div', { class: 'op-rig', data: { ref: 'rig' }, hidden: true }),
      h('div', { class: 'op-controls' + (full ? ' full' : ''), data: { ref: 'controls' } },
        groups.map((g) => h('div', { class: 'op-group', data: { group: g.id } }, h('small', {}, T('groups.' + g.id)), h('div', { class: 'op-row' }, g.list.map((c) => control(id, c)))))),
      h('p', { class: 'op-note' }, T('hud.note')),
    ].filter(Boolean));
    p.hidden = false;
    shown = id;
  }
  const ref = (k) => panel && panel.querySelector(`[data-ref="${k}"]`);
  const num = (v) => (typeof v === 'number' ? (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString() : String(v));
  function draw() {
    if (!me) return;
    if (shown !== me.id) build_panel();
    const { id, op } = me, r = readout(op);
    ref('state').textContent = T('state.' + r.state);
    ref('state').dataset.state = r.state;
    panel.classList.toggle('estop', r.state === 'estop');
    for (const g of r.gauges) {
      const el = panel.querySelector(`[data-gauge="${g.id}"]`);
      if (!el) continue;
      el.children[1].textContent = num(g.value);
      el.children[2].textContent = g.unit ? T('units.' + g.unit) : '';
      el.classList.toggle('warn', g.warn);
      if (g.max && typeof g.value === 'number') el.style.setProperty('--fill', String(Math.max(0, Math.min(1, Math.abs(g.value) / g.max))));
    }
    const warn = r.warnings.map((k) => T('warnings.' + k)).join(' ');
    if (ref('warn').textContent !== warn) ref('warn').textContent = warn;
    for (const b of panel.querySelectorAll('[data-control]')) {
      const c = b.dataset.control;
      b.classList.toggle('on', Boolean(r.on[c]));
      b.classList.toggle('down', r.held.includes(c));
      b.setAttribute('aria-pressed', String(Boolean(r.on[c] || r.held.includes(c))));
    }
    const step = ref('step');
    const text = r.step ? T('hud.step', { n: r.stepAt + 1, total: r.steps }) + ' — ' + T(`steps.${id}.${r.step}`) : T('hud.done');
    if (step.firstChild?.textContent !== text) step.replaceChildren(...[h('span', {}, text), r.step ? null : h('button', { type: 'button', class: 'link', onclick: () => { restartSteps(op); draw(); } }, T('hud.restart'))].filter(Boolean));
    // the well in section: how far the toolstring or the nozzle is down
    const well = ref('well');
    if (well) {
      const v = r.view, f = Math.max(0, Math.min(1, v.depth / (v.bottom || 1200)));
      well.style.setProperty('--depth', String(f));
      well.lastChild.textContent = `${T('hud.well')}: ${num(v.depth)} ${T('units.m')} · ${T(id === 'ctu' ? 'hud.bha' : 'hud.tool')}`;
    }
    const rig = ref('rig'), off = !atWell(id);
    rig.hidden = !off;
    panel.querySelector('[data-ref="controls"]').classList.toggle('off', off);
    if (off && !rig.childElementCount) rig.append(h('p', {}, T('hud.rigUp')), ...(id === 'ctu' ? [['ct-p3', 'hud.rigUpCt']] : [['sl-p2', 'hud.rigUpSl'], ['sl-p3', 'hud.rigUpSl3']]).map(([k, label]) => h('button', { type: 'button', class: 'act main', onclick: () => rigUp(k) }, h('span', {}, T(label)))));
    if (!off && rig.childElementCount) rig.replaceChildren();
  }
  /** The unit one sits in is taken to a well: the same as choosing the job on the card of the service pad. */
  function rigUp(key) {
    const site = iv();
    if (!site) return;
    const id = me && me.id;
    fade(() => {
      site.setScenario(key);
      freshWellUnits();
      if (id) { ops[id] = createOperator(id === 'ctu' ? ctuUnit : slicklineUnit, id === 'ctu' ? {} : { bottom: SLICKLINE_BOTTOM[key] || 900 }); ops[id].state = 'ready'; me.op = ops[id]; director.walker.ride = seatRide(id); shown = ''; }
      if (scene.intervention.redraw) scene.intervention.redraw();
    });
  }

  // ------------------------------------------------------------ keys
  const keyOf = (code) => me && me.op.unit.controls.find((c) => c.key === code);
  function keydown(e) {
    if (!me || e.ctrlKey || e.metaKey || e.altKey || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
    if (e.key === 'Escape') { getUp(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    const c = keyOf(e.code);
    if (!c) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (atWell(me.id) || c.id === me.op.unit.estop) said(press(me.op, c.id));
  }
  function keyup(e) {
    const c = keyOf(e.code);
    if (!c) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    release(me.op, c.id);
  }
  window.addEventListener('keydown', keydown, true);
  window.addEventListener('keyup', keyup, true);
  window.addEventListener('blur', () => { if (me) for (const id of [...me.op.held]) release(me.op, id); });

  // ------------------------------------------------------------ every frame
  let bodiesAt = 0;
  function frame(dt) {
    const w = world();
    if (!w) return;
    if (!ops.pickup) build();
    const site = iv();
    if (site && site.scenario !== scenarioWas) { freshWellUnits(); w.setWorkover(site.scenario !== 'sl-p2'); }
    for (const id of STATION_ORDER) stepOperator(ops[id], dt);
    const v = (id) => readout(ops[id]).view;
    w.apply('pickup', v('pickup'), dt);
    w.apply('crane', v('crane'), dt);
    w.apply('workover', v('workover'), dt);
    if (site) {
      if (ops.slickline.m.n > 0 && atWell('slickline')) site.operate('sl', v('slickline'));
      if (ops.ctu.m.n > 0 && atWell('ctu')) site.operate('ct', v('ctu'));
    }
    bodiesAt -= dt;
    if (bodiesAt <= 0 && scene.traffic && scene.traffic.bodies) {
      bodiesAt = 0.1;
      for (const b of w.outlines()) scene.traffic.bodies.put(b.id, b);
      for (const name of ['sl_unit', 'ct_unit', 'ct_pump', 'ct_fluids']) {
        const m = site && site.models[name];
        if (!m || !m.scene.visible) continue;
        const box = boxOf(m.scene);
        scene.traffic.bodies.put('iv_' + name, { kind: 'vehicle', x: (box[0] + box[2]) / 2, y: 0, z: (box[1] + box[3]) / 2, h: 3, hx: (box[2] - box[0]) / 2, hz: (box[3] - box[1]) / 2, yaw: 0 });
      }
    }
    if (me) { if (me.op.state === 'paused' && !document.querySelector('.sheet:not([hidden])')) pause(me.op, false); draw(); }
  }
  const boxCache = new WeakMap();
  function boxOf(obj) {
    const k = obj.position.x + ',' + obj.position.z + ',' + obj.rotation.y;
    const c = boxCache.get(obj);
    if (c && c.k === k) return c.b;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    obj.updateMatrixWorld(true);
    obj.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
      if (bb.max.y < 0.3) return; // what lies on the ground does not stop anyone
      x0 = Math.min(x0, bb.min.x); z0 = Math.min(z0, bb.min.z); x1 = Math.max(x1, bb.max.x); z1 = Math.max(z1, bb.max.z);
    });
    const b = [x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2];
    boxCache.set(obj, { k, b });
    return b;
  }

  return {
    near, frame,
    enter: (id) => fade(() => sitDown(id)),
    leave: getUp,
    get seated() { return me ? me.id : null; },
    /** Everything at rest, nobody in a cab (a new lesson, another environment). */
    reset() { getUp(true); for (const k of Object.keys(ops)) delete ops[k]; if (iv()) { iv().operate('sl', null); iv().operate('ct', null); } },
    /** An outside emergency stop: a second person on the site hits the button of a machine. */
    emergency(id) { if (ops[id]) emergency(ops[id]); },
    /** For the checks (tools/, the browser): the operators and their readouts. */
    get ops() { return ops; },
    readout: (id) => (ops[id] ? readout(ops[id]) : null),
    press: (id, c) => (ops[id] ? press(ops[id], c) : null),
    release: (id, c) => (ops[id] ? release(ops[id], c) : null),
    showAll(on) { full = Boolean(on); shown = ''; },
    seatedIn: (id) => Boolean(me && me.id === id && seated(me.op)),
    toWorld,
  };
}
