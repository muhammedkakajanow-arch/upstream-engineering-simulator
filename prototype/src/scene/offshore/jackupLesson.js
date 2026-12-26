// The positioning exercise in the scene (ROADMAP 1h.3b): shows what src/ops/modules/jackup.js says. The rig
// comes floating, stands up on its legs, slides its cantilever over the wellhead platform and brings the
// well centre over a slot. It reads the state of the lesson and never changes it.
// ILLUSTRATIVE (Class C): ways and places are those of our own scene; no force, weight or weather is
// calculated, and the tugs are not shown.
import * as THREE from 'three';
import { TARGETS, PLACE, WAYS, metersOf } from '../../ops/modules/jackup.js';
import { HULL, LEGS, SEABED, SEA_LEVEL, SEA_POSTS, WELLHEAD, WELLHEAD_DECKS } from './layout.js';
import { MAX_WAVE } from './waves.js';

const BLUE = 0x39b8ff, GREEN = 0x4be08a, FAINT = 0xdbe6ee;
const DECK = WELLHEAD_DECKS[1], EASE = 9; // 1/s: the model steps ten times a second, the picture follows without jerks
/** Cameras over the wells; w, h: m that have to be seen. All of them look from the same side as the drawing of the rig. */
const CAMERAS = {
  reach: { pos: [-24, 24, 50], target: [6, 5, 0], w: 40, h: 40 },
  floor: { pos: [-38, 20, 25], target: [2, 4, 0], w: 26, h: 30 },
  slot: { pos: [-12, -1, -10], target: [0, -2, -2], w: 7.5, h: 5 }, // below the cantilever, above the weather deck
};
const VIEW_OF = { cantilever: 'reach', floor: 'floor', slot: 'slot', string: 'slot' };
const WIDE = { back: [-46, 30, 96], w: 108, h: 92 }; // camera of everything else; it goes along with the rig
const OUT = 900; // m: where posts stand that do not stand in the water

/** Middle of the wide picture for a rig that is still `away` metres away. */
export const middle = (away) => [30 + away * 0.6, 5, 0];

export function createJackupLesson({ shell, rig, wellhead, sea }) {
  const { director } = shell;
  const paint = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
  const guide = new THREE.Group();
  guide.name = 'rig-guide';
  guide.visible = false;
  const place = new THREE.Mesh(outline(HULL, 0.7), paint(BLUE, 0.6)); // where the hull has to come
  place.position.y = SEA_LEVEL + MAX_WAVE + 0.15;
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8, 1, true).translate(0, -0.5, 0), paint(BLUE, 0.85)); // the well centre
  const goal = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 8, 1, true).translate(0, 0.5, 0), paint(BLUE, 0.45)); // the middle of the chosen slot
  goal.position.y = DECK;
  goal.scale.y = 13;
  const rings = Object.fromEntries(Object.entries(TARGETS).map(([id, t]) => {
    const g = new THREE.Group(), ring = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.62, 40).rotateX(-Math.PI / 2), paint(BLUE, 0.8));
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.62, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x05080a, fog: false })); // the hatch, open
    hole.position.y = -0.03;
    g.add(ring, hole);
    g.position.set(t.x, DECK + 0.16, -t.side);
    guide.add(g);
    return [id, { ring, hole }];
  }));
  guide.add(place, line, goal);
  shell.surface.add(guide);

  let state = null, running = null, riding = false, last = null, now = null, posts = '';
  const anchors = {};

  /** The state in metres, eased; the lesson moves in steps of a tenth of a second. */
  function ease(dt) {
    const want = { ...metersOf(state.moves), set: state.effects.set };
    if (!now) { now = want; return; }
    const k = 1 - Math.exp(-dt * EASE);
    for (const key of Object.keys(want)) { const d = want[key] - now[key]; now[key] = Math.abs(d) < 1e-4 || Math.abs(d) > 12 ? want[key] : now[key] + d * k; } // a jump is a new lesson or a step back
  }
  /** Foam only where steel stands in the water: the legs once the hull is out of it, and the pipe of the finished well. */
  function foam() {
    const stands = now.hull > PLACE.dry, key = [stands ? now.away.toFixed(1) : '-', state.effects.set > 0 ? state.effects.slot : '-'].join();
    if (key === posts) return;
    posts = key;
    const t = TARGETS[state.effects.slot];
    sea().setPosts(SEA_POSTS.rig.map(([x, z, r], i) => (i === 0 ? (state.effects.set > 0 ? [t.x, -t.side, r] : [OUT, OUT, r]) : i <= LEGS.length * 3 ? (stands ? [x + now.away, z, r] : [OUT, OUT, r]) : [x, z, r])));
  }
  function pose(dt, clock) {
    ease(dt);
    const e = state.effects, slot = TARGETS[e.slot], { away, hull, legs, reach, side } = now;
    const free = Math.min(1, Math.max(0, (legs - 3) / 6)), sway = e.load <= 0 ? 0.09 * Math.sin(clock * 0.8) * free : 0; // it floats
    rig.move.pose({ away, hull: hull + sway, legs: legs + sway, reach, side }, slot, now.set);
    rig.move.string.visible = now.set >= 0.999;
    foam();
    // ---- helping lines
    const x = away + PLACE.package - reach, z = -side, over = x < WELLHEAD.maxX - 0.4, from = hull + 6.6, to = over ? DECK + 0.1 : hull + 0.3, good = e.inLine;
    line.position.set(x, from, z);
    line.scale.y = Math.max(0.01, from - to);
    line.visible = now.set < 0.5;
    goal.position.set(slot.x, DECK, -slot.side);
    goal.visible = !good;
    line.material.color.setHex(good ? GREEN : BLUE);
    line.material.opacity = 0.7 + 0.25 * Math.sin(clock * 2.6);
    for (const [id, r] of Object.entries(rings)) {
      const chosen = id === e.slot;
      r.ring.material.color.setHex(chosen ? (good ? GREEN : BLUE) : FAINT);
      r.ring.material.opacity = chosen ? 0.65 + 0.25 * Math.sin(clock * 2.6) : 0.28;
      r.hole.visible = chosen && now.set < 0.02;
    }
    place.visible = now.hull < PLACE.dry + 0.5;
    place.material.color.setHex(away < 0.05 ? GREEN : BLUE);
    place.material.opacity = 0.45 + 0.2 * Math.sin(clock * 2.6);
    const low = hull - 8;
    Object.assign(anchors, {
      hull: [away + 46, hull + 1, 30], legs: [away + LEGS[1][0], hull + 24, LEGS[1][1] + 3], feet: [away + LEGS[1][0], legs + SEABED + 4, LEGS[1][1]], jacks: [away + LEGS[1][0], hull + 6, LEGS[1][1] + 6],
      tanks: [away + 62, hull - 3.5, 23], gap: low > SEA_LEVEL ? [away + 34, (low + SEA_LEVEL) / 2, 32] : [away + 34, SEA_LEVEL, 32],
      cantilever: [x + 7, hull + 3.4, 8.4], floor: [x, hull + 8, z + 8.6], slot: [slot.x, DECK + 0.2, -slot.side], string: [x, Math.max(DECK + 3, hull + 1.4), z],
    });
  }

  return {
    get running() { return running; }, get pose() { return now; },
    set(s) { state = s; },
    start(id) {
      running = id;
      last = now = null;
      posts = '';
      shell.holdTime('day'); // the light maps of the evening belong to the rig at its place
      rig.move.start();
      wellhead.gangway(false);
      guide.visible = true;
      pose(0, 0);
      shell.redrawShadows();
    },
    follow(on) { riding = Boolean(on); last = null; },
    stop() {
      if (!running) return;
      running = null;
      state = now = null;
      riding = false;
      guide.visible = false;
      rig.move.stop();
      wellhead.gangway(true);
      sea().setPosts(SEA_POSTS.rig);
      shell.holdTime(null);
      shell.redrawShadows();
    },
    /** Before the camera of this frame: it goes along with the rig. */
    before() {
      if (!running || !now || !riding) return;
      const at = middle(now.away);
      if (last) director.carry(...at.map((v, i) => v - last[i]));
      last = at;
    },
    update(dt, clock) { if (state) pose(dt, clock); },
    anchor: (part) => anchors[part] || null,
    view(part) {
      if (part && !VIEW_OF[part]) return null;
      if (part) return CAMERAS[VIEW_OF[part]];
      const at = middle(now ? now.away : state ? state.moves.away * WAYS.away : 0);
      return { pos: at.map((v, i) => v + WIDE.back[i]), target: at, w: WIDE.w, h: WIDE.h };
    },
  };
}
/** Flat frame along a polygon [[x, z], ...], t metres wide, outside of it. */
function outline(poly, t) {
  const s = new THREE.Shape(), hole = new THREE.Path(), n = poly.length, cx = poly.reduce((a, p) => a + p[0], 0) / n, cz = poly.reduce((a, p) => a + p[1], 0) / n;
  const put = (path, grow) => poly.forEach(([x, z], i) => { const d = Math.hypot(x - cx, z - cz), k = (d + grow) / d, q = [cx + (x - cx) * k, -(cz + (z - cz) * k)]; if (i) path.lineTo(...q); else path.moveTo(...q); });
  put(s, t + 0.6);
  put(hole, 0.6);
  s.closePath();
  hole.closePath();
  s.holes.push(hole);
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
}
