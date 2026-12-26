// The things one can lift and carry, in the scene (ROADMAP 1h.5): a toolbox, a bucket of thread compound, a box of spare
// parts. Shapes made in code; where they are and who holds them is worked out by ../hands/loads.js. What stands on the
// floor is something solid. ILLUSTRATIVE (Class C): no make, no weight.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bothHands, carryHands, createCarrying, sendHome, spotFor, stepCarrying, thingBody } from '../hands/loads.js';

const SEEN = 45, MOVE = 0.35; // m: so far away they are drawn; s: the handle of the bucket falls over
const tint = (g, hex) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g.index ? g.toNonIndexed() : g;
};
const box = (x, y, z, at, hex) => tint(new THREE.BoxGeometry(x, y, z).translate(...at), hex);
const rod = (axis, r, l, at, hex, n = 10) => { const g = new THREE.CylinderGeometry(r, r, l, n); if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2); return tint(g.translate(...at), hex); };
/** A box whose edges catch the light. */
function soft(x, y, z, at, hex, e = 0.008) {
  const s = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => new THREE.Vector2(i * (x / 2 - e), j * (y / 2 - e))));
  return tint(new THREE.ExtrudeGeometry(s, { depth: z - 2 * e, bevelEnabled: true, bevelSegments: 1, bevelSize: e, bevelThickness: e }).translate(at[0], at[1], at[2] - z / 2 + e), hex);
}
const RED = 0x9c2a1e, STEEL = 0xaab1b5, DARK = 0x202427, BLACK = 0x15181a, BLUE = 0x24527f, WHITE = 0xe4e4dc, GREASE = 0x6b5436, WOOD = 0xb08a55;

/** { still, swing: moves about its pin at `pin`, open and shut angle } in the frame of the thing. */
const SHAPES = {
  toolbox: () => ({
    still: [
      soft(0.5, 0.15, 0.21, [0, 0.085, 0], RED), soft(0.505, 0.035, 0.216, [0, 0.172, 0], 0x7c2118, 0.006), soft(0.47, 0.03, 0.17, [0, 0.2, 0], RED, 0.01), box(0.46, 0.01, 0.17, [0, 0.005, 0], DARK),
      ...[-0.16, 0.16].flatMap((x) => [box(0.032, 0.06, 0.008, [x, 0.158, 0.111], STEEL), box(0.02, 0.018, 0.014, [x, 0.176, 0.113], DARK)]),
      ...[-0.09, 0.09].map((x) => box(0.014, 0.05, 0.02, [x, 0.235, 0], STEEL)), rod('x', 0.011, 0.2, [0, 0.262, 0], STEEL), rod('x', 0.0145, 0.13, [0, 0.262, 0], BLACK),
      box(0.12, 0.045, 0.002, [0, 0.09, 0.1062], WHITE), box(0.09, 0.006, 0.003, [0, 0.098, 0.1062], DARK), box(0.07, 0.006, 0.003, [0, 0.084, 0.1062], DARK),
    ],
  }),
  tools: () => ({ // open, the lid leans back
    still: [
      box(0.5, 0.01, 0.21, [0, 0.01, 0], DARK), ...[-1, 1].flatMap((s) => [soft(0.5, 0.15, 0.012, [0, 0.08, s * 0.1], RED, 0.004), soft(0.012, 0.15, 0.2, [s * 0.244, 0.08, 0], RED, 0.004)]), box(0.47, 0.004, 0.18, [0, 0.105, 0], 0x33383b),
      box(0.5, 0.012, 0.21, [0, 0.105, 0], RED).rotateX(-1.95 + Math.PI).translate(0, 0.16, 0.20), rod('x', 0.0125, 0.13, [0, 0.19, 0.285], BLACK), ...[-0.16, 0.16].map((x) => box(0.032, 0.05, 0.008, [x, 0.13, -0.11], STEEL)),
      ...[-0.17, -0.09, -0.02, 0.06, 0.13, 0.19].map((x, i) => box(0.018, 0.012, 0.13 + 0.012 * (i % 3), [x, 0.114, 0.006 * (i % 2)], i % 3 === 1 ? 0x7c8388 : STEEL)), box(0.03, 0.022, 0.1, [0.19, 0.122, -0.01], 0xc28a1c), box(0.028, 0.02, 0.09, [-0.17, 0.122, -0.02], BLACK),
    ],
  }),
  bucket: () => ({
    still: [
      tint(new THREE.CylinderGeometry(0.148, 0.128, 0.29, 20, 1, true).translate(0, 0.147, 0), BLACK), tint(new THREE.CylinderGeometry(0.139, 0.12, 0.28, 20, 1, true).scale(-1, 1, 1).translate(0, 0.152, 0), 0x2a2e31), tint(new THREE.CircleGeometry(0.129, 20).rotateX(Math.PI / 2).translate(0, 0.004, 0), BLACK),
      tint(new THREE.TorusGeometry(0.147, 0.008, 5, 20).rotateX(Math.PI / 2).translate(0, 0.291, 0), BLACK), tint(new THREE.TorusGeometry(0.146, 0.005, 4, 20).rotateX(Math.PI / 2).translate(0, 0.24, 0), BLACK),
      tint(new THREE.SphereGeometry(0.15, 14, 5, 0, Math.PI * 2, 0, 0.95).scale(1, 0.22, 1).translate(0, 0.2, 0), GREASE), // thread compound
      tint(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8).rotateZ(0.5).translate(0.07, 0.3, 0.03), WOOD), box(0.05, 0.05, 0.03, [0.02, 0.225, 0.03], DARK), // brush
      ...[-1, 1].map((s) => rod('x', 0.012, 0.02, [s * 0.152, 0.255, 0], STEEL)), tint(new THREE.CylinderGeometry(0.1445, 0.1395, 0.1, 20, 1, true, -0.8, 1.6).translate(0, 0.14, 0.0012), WHITE),
    ],
    pin: [0, 0.255, 0], shut: 1.42,
    swing: [tint(new THREE.TorusGeometry(0.155, 0.0035, 5, 18, Math.PI).scale(1, 1.13, 1), STEEL), rod('x', 0.012, 0.1, [0, 0.175, 0], WOOD)],
  }),
  parts: () => ({
    still: [
      ...[-1, 1].flatMap((s) => [soft(0.48, 0.2, 0.014, [0, 0.11, s * 0.163], BLUE, 0.004), soft(0.014, 0.12, 0.33, [s * 0.233, 0.07, 0], BLUE, 0.004), box(0.014, 0.024, 0.33, [s * 0.233, 0.198, 0], BLUE), box(0.014, 0.07, 0.09, [s * 0.233, 0.165, 0.12], BLUE), box(0.014, 0.07, 0.09, [s * 0.233, 0.165, -0.12], BLUE), box(0.5, 0.016, 0.02, [0, 0.205, s * 0.166], 0x2e6496)]),
      box(0.46, 0.012, 0.32, [0, 0.016, 0], 0x1d4166),
      soft(0.14, 0.11, 0.12, [-0.14, 0.08, 0.06], WHITE, 0.004), soft(0.12, 0.09, 0.14, [0.02, 0.07, 0.05], 0xb9a37c, 0.004), rod('y', 0.045, 0.15, [0.15, 0.1, 0.07], STEEL, 14), rod('y', 0.047, 0.02, [0.15, 0.17, 0.07], RED, 14),
      tint(new THREE.TorusGeometry(0.055, 0.016, 6, 16).rotateX(Math.PI / 2).translate(-0.12, 0.05, -0.08), DARK), tint(new THREE.TorusGeometry(0.055, 0.016, 6, 16).rotateX(Math.PI / 2).translate(-0.12, 0.08, -0.08), DARK), soft(0.2, 0.06, 0.12, [0.08, 0.055, -0.08], 0x8c9498, 0.004), box(0.07, 0.03, 0.004, [-0.14, 0.095, 0.1215], RED),
    ],
  }),
};

/**
 * list: thingsOf() of ../hands/loads.js, in the world; others: crewThings() of ../people/company.js, which the crew moves and nobody is offered; parent: group of the world; fx: light effects of the world.
 * at(): { place, grid, traffic } where the player is now; bodiesOf(place): ../nav/bodies.js of a place, null while it is not there.
 */
export function createLoads({ list, others = [], parent, at, bodiesOf, shadows = true, fx = () => {} }) {
  const group = new THREE.Group(), carrying = createCarrying(), kinds = {}, material = new THREE.MeshStandardMaterial({ name: 'Load', vertexColors: true, roughness: 0.52, metalness: 0.12 });
  group.name = 'loads';
  material.userData.noGrowth = true;
  fx(material);
  const mesh = (g, on) => { const m = new THREE.Mesh(g, material); m.castShadow = shadows; m.receiveShadow = true; on.add(m); return m; };
  const views = [...list, ...others].map((d) => {
    if (!kinds[d.kind]) { const s = SHAPES[d.kind](); kinds[d.kind] = { ...s, still: mergeGeometries(s.still), swing: s.swing ? mergeGeometries(s.swing) : null }; }
    const s = kinds[d.kind], base = new THREE.Group(), parts = [mesh(s.still, base)];
    let bail = null;
    if (s.swing) { bail = mesh(s.swing, base); bail.position.set(...s.pin); parts.push(bail); }
    base.name = d.id;
    group.add(base);
    return { d, base, parts, bail, shut: s.shut || 0, fall: 1, was: '' };
  });
  parent.add(group);
  let events = [], shown = true, was = null, mine = false, facing = null; // was: where the player stood last; mine: the hands of the player do what is said here
  const personOf = (w) => ({ x: w.x, y: w.eyeY - 1.68, z: w.z, yaw: (facing === null ? w.yaw : facing) + Math.PI, size: 1 });
  const free = (x, y, z, r, h) => { const T = at().traffic; return !T || !T.bodies.hit(x, y, z, r, h, 'player'); };

  return {
    group, list, others, carrying,
    get held() { return carrying.held; }, get busy() { return Boolean(carrying.job); },
    /** An installation moves or the camera is under water: nothing of it is there. */
    set shown(on) { shown = on; }, get shown() { return shown; },
    /** While one looks on from the side: where the player stands turned to, as walker.yaw; null: where the view goes. */
    set facing(yaw) { facing = yaw; }, get facing() { return facing; },
    /** A level place in front of the player for what is carried, or null. */
    spot: (w) => (carrying.held ? spotFor(carrying.held, w, at().grid, free) : null),
    /** 'took' | 'put' | 'done' since the last question. */
    heard() { const e = events; events = []; return e; },
    /** Something else needs the hands now: what is carried stands on the floor. */
    lay() { if (was && (carrying.held || carrying.job)) lay(was); },
    /** Before the figures are drawn: moves what is lifted or carried and tells the hands of the player (../nav/walker.js). */
    before(dt, walker) {
      if (!walker) {
        if (was && (carrying.held || carrying.job)) lay(was);
        was = facing = null;
        return;
      }
      was = { x: walker.x, y: walker.y, z: walker.z, yaw: walker.yaw };
      const thing = carrying.job && carrying.job.d, out = stepCarrying(carrying, dt, personOf(walker), walker.stride), { held, job } = carrying;
      if (out) {
        if (out.event) events.push(out.event);
        if (out.event === 'put') stands(thing);
        walker.act = { pose: out.k > 0.5 ? 'lift' : held && bothHands(held) ? 'loadBoth' : 'load', hands: out.hands, bend: out.bend, look: thing.at, moves: true, ...(facing === null ? null : { yaw: facing + Math.PI }) };
        mine = true;
      } else if (mine) { walker.act = null; mine = false; }
      walker.carry = held && !job ? { pose: bothHands(held) ? 'loadBoth' : 'load', local: carryHands(held, walker.stride), ...(facing === null ? null : { yaw: facing + Math.PI }) } : null;
      walker.load = Boolean(held);
    },
    /** After the figures were drawn. figure: the player's own one { x, y, z, yaw, size } or null; from: where its frame stands. */
    after(dt, { eye, walker = null, figure = null, from = [0, 0, 0] }) {
      if (walker && carrying.held && !carrying.job) stepCarrying(carrying, 0, figure ? { ...figure, x: figure.x + from[0], y: figure.y + from[1], z: figure.z + from[2] } : personOf(walker), walker.stride);
      for (const q of views) {
        const { d, base } = q, up = d.up || carrying.held === d || (carrying.job && carrying.job.d === d && carrying.job.kind === 'take' && carrying.t > 0.45), bodies = bodiesOf(d.place), here = shown && Boolean(bodies);
        base.visible = here && Math.hypot(eye.x - d.at[0], eye.y - d.at[1], eye.z - d.at[2]) < SEEN;
        if (bodies) { if (d.up || carrying.held === d || !here) bodies.drop('load-' + d.id); else bodies.put('load-' + d.id, thingBody(d)); }
        if (q.bail) { q.fall = Math.max(0, Math.min(1, q.fall + (up ? -dt : dt) / MOVE)); q.bail.rotation.x = q.shut * q.fall * q.fall; }
        base.position.set(...d.at);
        base.rotation.y = d.yaw;
        const now = [...d.at, d.yaw, q.fall].map((v) => v.toFixed(3)).join();
        if (now !== q.was) { q.was = now; for (const m of q.parts) m.userData.motion = (m.userData.motion || 0) + 1; } // ./shadowCache.js
      }
    },
    /** For checks: how high above the floor and how big a thing is drawn. */
    size: (d) => new THREE.Box3().setFromObject(views.find((q) => q.d === d).base).getSize(new THREE.Vector3()).toArray(),
  };
  /** It belongs to the place where it stands now: somebody may have carried it over the bridge. */
  function stands(d, place = at().place) { if (d.place === place) return; const old = bodiesOf(d.place); if (old) old.drop('load-' + d.id); d.place = place; }
  /** The player is on foot no longer, in the middle of it: it stands on the floor there, or where it came from. */
  function lay(w) {
    const d = carrying.held, spot = d && spotFor(d, w, at().grid, free);
    if (spot) { Object.assign(d, spot); stands(d); } else if (d) { sendHome(carrying, d); stands(d, d.homePlace); }
    Object.assign(carrying, { held: null, job: null });
    mine = false;
  }
}
